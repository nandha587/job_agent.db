from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
import json
from datetime import datetime
from typing import List

from app.core.database import get_db
from app.core.security import verify_password, get_password_hash, create_access_token
from app.models.schemas import User, Profile, ResumeFragment, Job, Application, ApplicationLog, Resume, CoverLetter, MatchScore, Prediction, RecruiterContact
from app.services.match_engine import calculate_match_score
from app.services.job_discovery import discover_new_jobs
from app.services.resume_service import generate_tailored_resume, generate_mock_resume_file
from app.services.automation_engine import check_daily_limits, run_application_automation_simulator
from app.services.core_services import run_hiring_prediction, generate_cover_letter_content, discover_recruiters_and_contacts, generate_interview_prep

router = APIRouter()
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/token")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)) -> User:
    try:
        from jose import jwt
        from app.core.config import settings
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        user_id = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token credentials")
    except Exception:
        raise HTTPException(status_code=401, detail="Invalid token credentials")
    
    user = db.query(User).filter(User.id == int(user_id)).first()
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    return user

# --- AUTH ---
@router.post("/auth/register")
def register(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    existing = db.query(User).filter(User.email == form_data.username).first()
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    hashed = get_password_hash(form_data.password)
    user = User(email=form_data.username, hashed_password=hashed)
    db.add(user)
    db.commit()
    db.refresh(user)

    # Initialize empty profile
    profile = Profile(
        user_id=user.id, 
        full_name=form_data.username.split("@")[0], 
        email=form_data.username,
        experience_type="fresher",
        experience_years=0,
        current_location="New York, NY"
    )
    db.add(profile)
    db.commit()

    # Create dummy master resume fragments to start with
    initial_fragments = [
        ("Skills", "React, TypeScript, Tailwind CSS, JavaScript, HTML5, CSS3", "react, typescript, frontend"),
        ("Skills", "Python, FastAPI, SQLAlchemy, PostgreSQL, Docker, Git, REST APIs", "python, fastapi, backend"),
        ("Experience", "Software Engineer at TechCorp. Designed and built microservices in Python, improving throughput by 30%. Led UI migration to Next.js.", "python, nextjs, systems"),
        ("Projects", "AI Mock Interview Prep Portal. Built using FastAPI and React. Implemented semantic question matches.", "fastapi, react, ai"),
        ("Education", "Bachelor of Science in Computer Science from State University, 2024", "bs, computer science")
    ]
    for cat, content, kws in initial_fragments:
        frag = ResumeFragment(user_id=user.id, category=cat, content=content, keywords=kws)
        db.add(frag)
    db.commit()

    return {"msg": "Registration successful"}

@router.post("/auth/token")
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == form_data.username).first()
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Incorrect email or password")
    
    token = create_access_token(subject=user.id)
    return {"access_token": token, "token_type": "bearer"}

# --- PROFILE & FRAGMENTS ---
@router.get("/profile")
def get_profile(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    return {
        "id": profile.id,
        "full_name": profile.full_name,
        "email": profile.email,
        "phone": profile.phone,
        "bio": profile.bio,
        "current_location": profile.current_location or "New York, NY",
        "preferred_locations": profile.preferred_locations or "Remote, New York, San Francisco",
        "salary_expectations": profile.salary_expectations or "$100k - $130k",
        "preferred_job_titles": profile.preferred_job_titles or "Software Engineer, Full Stack Developer",
        "remote_preference": profile.remote_preference or "any",
        "experience_type": profile.experience_type or "fresher",
        "experience_years": profile.experience_years or 0
    }

@router.put("/profile")
def update_profile(data: dict, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    
    # Exclude immutable primary/foreign keys from mass assignment updates
    ignored_keys = {"id", "user_id"}
    for k, v in data.items():
        if k not in ignored_keys and hasattr(profile, k):
            setattr(profile, k, v)
            
    db.commit()
    return {"msg": "Profile updated successfully"}

@router.get("/resume/fragments")
def get_fragments(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    frags = db.query(ResumeFragment).filter(ResumeFragment.user_id == current_user.id).all()
    return frags

@router.post("/resume/fragments")
def create_fragment(data: dict, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    frag = ResumeFragment(
        user_id=current_user.id,
        category=data.get("category", "Skills"),
        content=data.get("content", ""),
        keywords=data.get("keywords", "")
    )
    db.add(frag)
    db.commit()
    db.refresh(frag)
    return frag

@router.delete("/resume/fragments/{fragment_id}")
def delete_fragment(fragment_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    frag = db.query(ResumeFragment).filter(ResumeFragment.id == fragment_id, ResumeFragment.user_id == current_user.id).first()
    if not frag:
        raise HTTPException(status_code=404, detail="Fragment not found")
    db.delete(frag)
    db.commit()
    return {"msg": "Fragment deleted"}

# --- DISCOVERY & MATCHING ---
@router.post("/jobs/discover")
def trigger_job_discovery(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    titles = [t.strip() for t in (profile.preferred_job_titles or "Software Engineer").split(",") if t.strip()]
    discover_new_jobs(db, titles)
    return {"msg": "Discovery scan complete"}

@router.get("/jobs")
def list_jobs(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    jobs = db.query(Job).order_by(Job.priority_score.desc()).all()
    
    # Pre-calculate match details for the profile
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    frags = db.query(ResumeFragment).filter(ResumeFragment.user_id == current_user.id).all()
    
    profile_data = {
        "bio": profile.bio or "",
        "preferred_locations": profile.preferred_locations or "",
        "remote_preference": profile.remote_preference or "any",
        "skills": [f.content for f in frags if f.category == "Skills"],
        "projects": [f.content for f in frags if f.category == "Projects"],
        "education": [{"degree": f.content} for f in frags if f.category == "Education"],
        "fragments": [{"content": f.content, "keywords": f.keywords} for f in frags]
    }

    results = []
    for j in jobs:
        match_data = calculate_match_score(profile_data, {
            "title": j.title,
            "required_skills": j.required_skills,
            "experience": j.experience,
            "location": j.location,
            "description": j.title + " " + (j.required_skills or "")
        })

        pred = run_hiring_prediction(
            match_data["overallMatch"], 
            match_data["atsScore"], 
            len(profile_data["projects"]) * 2 + 1
        )
        
        # Check if already added to queue
        app = db.query(Application).filter(Application.user_id == current_user.id, Application.job_id == j.id).first()
        status_val = app.status if app else None
        app_id = app.id if app else None

        results.append({
            "id": j.id,
            "title": j.title,
            "company": j.company_name,
            "location": j.location,
            "salary": j.salary,
            "skills": j.required_skills,
            "experience": j.experience,
            "posting_date": j.posting_date.isoformat(),
            "priority": round(j.priority_score, 1),
            "source": j.source,
            "match": match_data,
            "prediction": pred,
            "application_status": status_val,
            "application_id": app_id
        })

    return results

# --- QUEUE & APPLICATIONS ---
@router.post("/queue/add/{job_id}")
def add_to_queue(job_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = db.query(Application).filter(
        Application.user_id == current_user.id,
        Application.job_id == job_id
    ).first()
    if existing:
        return {"msg": "Already in queue", "application_id": existing.id}

    # Auto-generate tailored Resume & Cover letter for this job
    tailored = generate_tailored_resume(db, current_user.id, job_id)
    
    # Generate Cover letter
    profile = db.query(Profile).filter(Profile.user_id == current_user.id).first()
    job = db.query(Job).filter(Job.id == job_id).first()
    letter_text = generate_cover_letter_content(
        profile.full_name,
        [s.strip() for s in (job.required_skills or "Python").split(",") if s.strip()],
        job.title,
        job.company_name
    )
    
    cover_letter = CoverLetter(
        user_id=current_user.id,
        job_id=job_id,
        content=letter_text,
        file_path=f"cover_letters/letter_{current_user.id}_{job_id}.txt"
    )
    db.add(cover_letter)
    db.commit()
    db.refresh(cover_letter)

    # Add to Queue
    app = Application(
        user_id=current_user.id,
        job_id=job_id,
        resume_id=tailored["resume_id"],
        cover_letter_id=cover_letter.id,
        status="Queue"
    )
    db.add(app)
    db.commit()
    db.refresh(app)

    # Discover recruiter contacts
    discover_recruiters_and_contacts(db, job_id)

    return {"msg": "Added to queue successfully", "application_id": app.id}

@router.post("/queue/apply/{application_id}")
def process_apply(application_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    app = db.query(Application).filter(Application.id == application_id, Application.user_id == current_user.id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Application not found")

    # Check daily limits
    passed, msg = check_daily_limits(db, current_user.id, app.job_id)
    if not passed:
        app.status = "Paused"
        db.commit()
        raise HTTPException(status_code=400, detail=msg)

    # Run browser automation simulation
    success = run_application_automation_simulator(db, app.id)
    if success:
        # Create interview preparation
        generate_interview_prep(db, app.id)
        return {"msg": "Application submitted successfully"}
    else:
        raise HTTPException(status_code=500, detail="Automation process encountered an error.")

@router.get("/applications")
def list_applications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    apps = db.query(Application).filter(Application.user_id == current_user.id).all()
    results = []
    for a in apps:
        logs = db.query(ApplicationLog).filter(ApplicationLog.application_id == a.id).order_by(ApplicationLog.timestamp.asc()).all()
        log_list = [{"step": l.step, "status": l.status, "message": l.log_message, "time": l.timestamp.isoformat()} for l in logs]
        
        # Get recruiter contacts
        recruiters = db.query(RecruiterContact).filter(RecruiterContact.job_id == a.job_id).all()
        rec_list = [{"name": r.name, "linkedin": r.linkedin_url, "email": r.email, "message": r.outreach_message} for r in recruiters]

        results.append({
            "id": a.id,
            "job_title": a.job.title,
            "company": a.job.company_name,
            "location": a.job.location,
            "status": a.status,
            "applied_at": a.applied_at.isoformat() if a.applied_at else None,
            "logs": log_list,
            "recruiters": rec_list
        })
    return results

@router.get("/applications/{application_id}/prep")
def get_prep(application_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    app = db.query(Application).filter(Application.id == application_id, Application.user_id == current_user.id).first()
    if not app or not app.prep:
        raise HTTPException(status_code=404, detail="Interview preparation details not found.")
    
    prep = app.prep
    return {
        "company_overview": prep.company_overview,
        "technical_questions": json.loads(prep.technical_questions),
        "behavioral_questions": json.loads(prep.behavioral_questions),
        "hr_questions": json.loads(prep.hr_questions),
        "study_plan": prep.study_plan
    }

# --- ANALYTICS ---
@router.get("/analytics/dashboard")
def get_analytics(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    total = db.query(Application).filter(Application.user_id == current_user.id).count()
    applied = db.query(Application).filter(Application.user_id == current_user.id, Application.status == "Applied").count()
    queue = db.query(Application).filter(Application.user_id == current_user.id, Application.status == "Queue").count()
    
    # Mock conversion rates
    interviews = int(applied * 0.18)
    offers = int(interviews * 0.25)
    
    return {
        "totalApplications": total,
        "appliedCount": applied,
        "queueCount": queue,
        "interviewsCount": interviews,
        "offersCount": offers,
        "conversionRate": round((interviews / max(1, applied)) * 100, 1),
        "offerRate": round((offers / max(1, applied)) * 100, 1)
    }
