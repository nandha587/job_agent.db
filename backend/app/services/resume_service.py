import json
import os
from sqlalchemy.orm import Session
from app.models.schemas import ResumeFragment, Resume, Job, Profile

def generate_tailored_resume(db: Session, user_id: int, job_id: int) -> dict:
    """
    Selects relevant fragments based on job keywords/skills and compiles a tailored resume.
    """
    # 1. Fetch Job
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        return {"error": "Job not found"}

    # 2. Fetch Profile
    profile = db.query(Profile).filter(Profile.user_id == user_id).first()
    if not profile:
        return {"error": "Profile not found"}

    # 3. Get all resume fragments for the user
    fragments = db.query(ResumeFragment).filter(ResumeFragment.user_id == user_id).all()
    
    # 4. Find required skills in job
    job_skills_raw = job.required_skills or ""
    job_skills = [s.strip().lower() for s in job_skills_raw.split(",") if s.strip()]
    job_title = job.title.lower()

    tailored_fragments = []
    
    # Score and select fragments
    for frag in fragments:
        frag_score = 0
        frag_content_lower = frag.content.lower()
        frag_keywords_lower = (frag.keywords or "").lower()

        # Score matching keywords/skills
        for skill in job_skills:
            if skill in frag_content_lower:
                frag_score += 10
            if skill in frag_keywords_lower:
                frag_score += 5

        # Check for title similarities
        if job_title in frag_content_lower or job_title in frag_keywords_lower:
            frag_score += 15

        tailored_fragments.append({
            "id": frag.id,
            "category": frag.category,
            "content": frag.content,
            "score": frag_score,
            "keywords": frag.keywords
        })

    # Group by category and sort by score
    grouped_fragments = {
        "Skills": [],
        "Projects": [],
        "Education": [],
        "Experience": [],
        "Achievements": []
    }

    for item in tailored_fragments:
        cat = item["category"]
        if cat in grouped_fragments:
            grouped_fragments[cat].append(item)

    # Sort each category by score descending
    for cat in grouped_fragments:
        grouped_fragments[cat].sort(key=lambda x: x["score"], reverse=True)

    # Perform keyword injection / ATS optimization on top scoring items
    # In a full system, this utilizes an LLM. Here, we implement a rule-based enhancer:
    enhanced_sections = {}
    for cat, items in grouped_fragments.items():
        enhanced_items = []
        for i, item in enumerate(items):
            content = item["content"]
            # To optimize for ATS, check if we have any high-relevance job skills not present, 
            # and inject them subtly if it's the skills/projects category and we are in the top 3 items.
            if cat in ["Skills", "Projects", "Experience"] and i < 3:
                missing_skills = [s for s in job_skills if s not in content.lower()]
                if missing_skills:
                    # Inject key skills at the end of the fragment
                    added_skills = ", ".join([s.capitalize() for s in missing_skills[:2]])
                    if cat == "Skills":
                        content = f"{content}, {added_skills}"
                    elif cat == "Projects":
                        content = f"{content} (Utilized technologies: {added_skills}.)"
            
            enhanced_items.append({
                "fragment_id": item["id"],
                "content": content,
                "original_content": item["content"]
            })
        enhanced_sections[cat] = enhanced_items

    # 5. Build Resume JSON
    resume_payload = {
        "candidate": {
            "name": profile.full_name,
            "email": profile.email,
            "phone": profile.phone,
            "bio": profile.bio
        },
        "job_details": {
            "title": job.title,
            "company": job.company_name,
            "location": job.location
        },
        "sections": enhanced_sections
    }

    # 6. Save tailored version to DB
    tailored_resume = Resume(
        user_id=user_id,
        name=f"Tailored Resume - {job.company_name} - {job.title}",
        content_json=json.dumps(resume_payload),
        file_path=f"resumes/tailored_{user_id}_{job_id}.json",
        is_master=False,
        tailored_job_id=job_id
    )
    db.add(tailored_resume)
    db.commit()
    db.refresh(tailored_resume)

    return {
        "resume_id": tailored_resume.id,
        "name": tailored_resume.name,
        "content": resume_payload,
        "file_path": tailored_resume.file_path
    }

def generate_mock_resume_file(resume_id: int, format: str = "pdf") -> str:
    """
    Generates a mock path for the downloaded resume PDF/DOCX file
    """
    if format not in ["pdf", "docx"]:
        raise ValueError("Invalid format: Must be either 'pdf' or 'docx'.")
        
    os.makedirs("resumes", exist_ok=True)
    filename = f"resumes/resume_{resume_id}.{format}"
    with open(filename, "w") as f:
        f.write(f"--- Tailored Resume ID: {resume_id} ---\nFormat: {format.upper()}\nGenerated on behalf of the Job Application Agent.")
    return filename
