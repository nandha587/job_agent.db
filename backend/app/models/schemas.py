from sqlalchemy import Column, Integer, String, Text, ForeignKey, Float, DateTime, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    profile = relationship("Profile", back_populates="user", uselist=False)
    resumes = relationship("Resume", back_populates="user")
    cover_letters = relationship("CoverLetter", back_populates="user")
    applications = relationship("Application", back_populates="user")
    fragments = relationship("ResumeFragment", back_populates="user")

class Profile(Base):
    __tablename__ = "profiles"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True)
    full_name = Column(String)
    email = Column(String)
    phone = Column(String)
    bio = Column(Text)
    current_location = Column(String)
    preferred_locations = Column(String)  # Comma-separated list or JSON
    salary_expectations = Column(String)
    preferred_job_titles = Column(String)  # Comma-separated list or JSON
    remote_preference = Column(String)  # "remote", "hybrid", "onsite", "any"
    experience_type = Column(String, default="fresher")  # "fresher" or "experienced"
    experience_years = Column(Integer, default=0)

    user = relationship("User", back_populates="profile")
    skills = relationship("Skill", back_populates="profile", cascade="all, delete-orphan")
    projects = relationship("Project", back_populates="profile", cascade="all, delete-orphan")
    education = relationship("Education", back_populates="profile", cascade="all, delete-orphan")
    certifications = relationship("Certification", back_populates="profile", cascade="all, delete-orphan")

class Skill(Base):
    __tablename__ = "skills"
    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"))
    name = Column(String, nullable=False)
    level = Column(String)  # Beginner, Intermediate, Expert

    profile = relationship("Profile", back_populates="skills")

class Project(Base):
    __tablename__ = "projects"
    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"))
    title = Column(String, nullable=False)
    description = Column(Text)
    technologies = Column(String)  # Comma-separated technologies

    profile = relationship("Profile", back_populates="projects")

class Education(Base):
    __tablename__ = "education"
    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"))
    institution = Column(String, nullable=False)
    degree = Column(String)
    field_of_study = Column(String)
    end_date = Column(String)

    profile = relationship("Profile", back_populates="education")

class Certification(Base):
    __tablename__ = "certifications"
    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"))
    name = Column(String, nullable=False)
    issuer = Column(String)
    issue_date = Column(String)

    profile = relationship("Profile", back_populates="certifications")

class ResumeFragment(Base):
    __tablename__ = "resume_fragments"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    category = Column(String, nullable=False)  # Skills, Projects, Education, Experience, Achievements
    content = Column(Text, nullable=False)
    keywords = Column(String)  # Comma-separated keywords/skills for vector/keyword lookups

    user = relationship("User", back_populates="fragments")

class Company(Base):
    __tablename__ = "companies"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    industry = Column(String)
    size = Column(String)
    rating = Column(Float, default=3.5)
    details = Column(Text)
    hiring_trends = Column(String, default="Stable")  # Growing, Stable, Shrinking

    jobs = relationship("Job", back_populates="company_rel")

class Job(Base):
    __tablename__ = "jobs"
    id = Column(Integer, primary_key=True, index=True)
    company_name = Column(String, nullable=False)
    company_id = Column(Integer, ForeignKey("companies.id"), nullable=True)
    title = Column(String, nullable=False)
    location = Column(String)
    salary = Column(String)
    required_skills = Column(Text)  # Comma-separated or JSON
    experience = Column(String)  # e.g., "3+ years"
    url = Column(String)
    posting_date = Column(DateTime, default=datetime.utcnow)
    priority_score = Column(Float, default=0.0)
    job_fingerprint = Column(String, unique=True, index=True, nullable=False)  # SHA-256(title + company + location)
    is_scam = Column(Boolean, default=False)
    source = Column(String)  # Greenhouse, Lever, Linkedin, Indeed, Workday, etc.

    company_rel = relationship("Company", back_populates="jobs")
    applications = relationship("Application", back_populates="job")
    recruiter_contacts = relationship("RecruiterContact", back_populates="job")

class Application(Base):
    __tablename__ = "applications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    job_id = Column(Integer, ForeignKey("jobs.id"))
    resume_id = Column(Integer, ForeignKey("resumes.id"), nullable=True)
    cover_letter_id = Column(Integer, ForeignKey("cover_letters.id"), nullable=True)
    status = Column(String, default="Queue")  # Discover, Analyze, Score, Queue, Apply, Viewed, Assessment, Interview, Rejected, Offer
    applied_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="applications")
    job = relationship("Job", back_populates="applications")
    resume = relationship("Resume", foreign_keys=[resume_id])
    cover_letter = relationship("CoverLetter", foreign_keys=[cover_letter_id])
    logs = relationship("ApplicationLog", back_populates="application", cascade="all, delete-orphan")
    prep = relationship("InterviewPreparation", back_populates="application", uselist=False, cascade="all, delete-orphan")

class ApplicationLog(Base):
    __tablename__ = "application_logs"
    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id"))
    step = Column(String)  # e.g. Form filling, CAPTCHA detection, Resume Uploading, Submission
    status = Column(String)  # Success, Failure, Warning, Processing
    log_message = Column(Text)
    timestamp = Column(DateTime, default=datetime.utcnow)

    application = relationship("Application", back_populates="logs")

class Resume(Base):
    __tablename__ = "resumes"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    name = Column(String)
    content_json = Column(Text)  # JSON representation of selected fragments & tailored text
    file_path = Column(String)
    is_master = Column(Boolean, default=False)
    tailored_job_id = Column(Integer, ForeignKey("jobs.id"), nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="resumes")

class CoverLetter(Base):
    __tablename__ = "cover_letters"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"))
    job_id = Column(Integer, ForeignKey("jobs.id"))
    content = Column(Text)
    file_path = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="cover_letters")

class MatchScore(Base):
    __tablename__ = "match_scores"
    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"))
    job_id = Column(Integer, ForeignKey("jobs.id"))
    overall_match = Column(Float)
    skill_match = Column(Float)
    experience_match = Column(Float)
    education_match = Column(Float)
    ats_score = Column(Float)
    location_match = Column(Float)
    why = Column(Text)  # JSON representation of matched/partially-matched skills/reasons

class Prediction(Base):
    __tablename__ = "predictions"
    id = Column(Integer, primary_key=True, index=True)
    profile_id = Column(Integer, ForeignKey("profiles.id"))
    job_id = Column(Integer, ForeignKey("jobs.id"))
    interview_probability = Column(Float)
    selection_probability = Column(Float)
    application_confidence = Column(String)  # High, Medium, Low

class InterviewPreparation(Base):
    __tablename__ = "interview_preparations"
    id = Column(Integer, primary_key=True, index=True)
    application_id = Column(Integer, ForeignKey("applications.id"))
    company_overview = Column(Text)
    technical_questions = Column(Text)  # JSON list
    behavioral_questions = Column(Text)  # JSON list
    hr_questions = Column(Text)  # JSON list
    study_plan = Column(Text)

    application = relationship("Application", back_populates="prep")

class RecruiterContact(Base):
    __tablename__ = "recruiter_contacts"
    id = Column(Integer, primary_key=True, index=True)
    job_id = Column(Integer, ForeignKey("jobs.id"))
    name = Column(String)
    linkedin_url = Column(String)
    company = Column(String)
    email = Column(String)
    outreach_message = Column(Text)

    job = relationship("Job", back_populates="recruiter_contacts")
