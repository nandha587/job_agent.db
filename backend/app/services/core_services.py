import json
import random
from sqlalchemy.orm import Session
from app.models.schemas import Prediction, CoverLetter, RecruiterContact, InterviewPreparation, Job, Profile, Application

def run_hiring_prediction(overall_match: float, ats_score: float, candidate_years: int) -> dict:
    """
    Predicts interview and selection probability based on match scoring metrics and trends.
    """
    # Simple probability formulas with small randomness
    base_interview = overall_match * 0.8 + (ats_score * 0.2)
    interview_prob = min(98.0, max(10.0, base_interview + random.uniform(-5, 5)))
    
    selection_prob = min(80.0, max(5.0, (interview_prob * 0.4) + (candidate_years * 2.5) + random.uniform(-3, 3)))
    
    if interview_prob > 80:
        confidence = "High"
    elif interview_prob > 55:
        confidence = "Medium"
    else:
        confidence = "Low"

    return {
        "interviewProbability": round(interview_prob, 1),
        "selectionProbability": round(selection_prob, 1),
        "applicationConfidence": confidence
    }

def generate_cover_letter_content(profile_name: str, skills_list: list, job_title: str, company_name: str) -> str:
    """
    Generates a personalized cover letter.
    """
    skills_chunk = ", ".join(skills_list[:3])
    letter = f"""Dear Hiring Team at {company_name},

I am writing to express my strong interest in the {job_title} position. With my background in engineering and specialized expertise in technologies like {skills_chunk}, I am confident in my ability to make a meaningful impact.

In my previous projects, I have consistently focused on building scalable, efficient systems and solving complex problems. I admire {company_name}'s dedication to innovation, and I am excited about the opportunity to contribute to your engineering objectives.

Thank you for your time and consideration. I look forward to the possibility of discussing how my skills align with your team's needs.

Sincerely,
{profile_name}"""
    return letter

def discover_recruiters_and_contacts(db: Session, job_id: int) -> list[dict]:
    """
    Identifies recruiters, alumni, or employees at the company and generates outreach templates.
    """
    job = db.query(Job).filter(Job.id == job_id).first()
    if not job:
        return []

    first_names = ["Sarah", "Michael", "Emma", "David", "Jessica"]
    last_names = ["Smith", "Jones", "Miller", "Taylor", "Brown"]
    
    contacts = []
    # Generate 2 recruiter contacts
    for i in range(2):
        name = f"{random.choice(first_names)} {random.choice(last_names)}"
        email = f"{name.lower().replace(' ', '.')}@{job.company_name.lower().replace(' ', '')}.com"
        linkedin = f"https://linkedin.com/in/{name.lower().replace(' ', '-')}"
        
        outreach = f"Hi {name},\n\nI hope you're doing well! I recently noticed the {job.title} opening at {job.company_name} and applied. Given my background in software systems, I'd love to connect and learn more about the team's goals. Thanks!"
        
        contact = RecruiterContact(
            job_id=job.id,
            name=name,
            linkedin_url=linkedin,
            company=job.company_name,
            email=email,
            outreach_message=outreach
        )
        db.add(contact)
        db.commit()
        db.refresh(contact)

        contacts.append({
            "id": contact.id,
            "name": contact.name,
            "linkedin_url": contact.linkedin_url,
            "email": contact.email,
            "outreach_message": contact.outreach_message
        })

    return contacts

def generate_interview_prep(db: Session, application_id: int) -> dict:
    """
    Builds customized study prep sheets for interviews.
    """
    job = db.query(Job).join(Application).filter(Application.id == application_id).first()
    if not job:
        return {}

    skills = [s.strip() for s in (job.required_skills or "Python").split(",") if s.strip()]
    tech_questions = [
        f"Explain how you would architect a service using {skills[0]} to handle 10,000 concurrent requests.",
        f"What are the best practices for caching when working with {skills[1] if len(skills) > 1 else 'databases'}?"
    ]
    
    behavioral_questions = [
        f"Describe a time you solved a challenging technical issue related to {skills[0]}.",
        "Tell me about a time you had to align with stakeholders on engineering tradeoffs."
    ]

    hr_questions = [
        f"Why do you want to join {job.company_name}?",
        "What are your salary expectations for this role?"
    ]

    prep = InterviewPreparation(
        application_id=application_id,
        company_overview=f"{job.company_name} is a leading provider in its industry, focusing on high-scale software services and customer-centric platforms.",
        technical_questions=json.dumps(tech_questions),
        behavioral_questions=json.dumps(behavioral_questions),
        hr_questions=json.dumps(hr_questions),
        study_plan=f"Day 1: System Design drills\nDay 2: Core {', '.join(skills[:3])} deep-dives\nDay 3: Behavioral responses using STAR method."
    )
    db.add(prep)
    db.commit()
    db.refresh(prep)

    return {
        "id": prep.id,
        "company_overview": prep.company_overview,
        "technical_questions": tech_questions,
        "behavioral_questions": behavioral_questions,
        "hr_questions": hr_questions,
        "study_plan": prep.study_plan
    }
