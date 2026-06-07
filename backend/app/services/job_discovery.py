import hashlib
from datetime import datetime, timedelta
import random
from sqlalchemy.orm import Session
from app.models.schemas import Job, Company

def generate_job_fingerprint(title: str, company: str, location: str) -> str:
    """
    Creates a unique fingerprint for a job using SHA-256.
    """
    input_str = f"{title.strip().lower()}|{company.strip().lower()}|{location.strip().lower()}"
    return hashlib.sha256(input_str.encode('utf-8')).hexdigest()

def score_job_priority(posting_date: datetime) -> float:
    """
    Assigns priority scores:
    - Posted within 1 hour: 100
    - Posted today (< 24 hours): 85
    - Posted within 48 hours: 60
    - Older: 30
    """
    now = datetime.utcnow()
    diff = now - posting_date
    hours = diff.total_seconds() / 3600.0

    if hours <= 1.0:
        return 100.0
    elif hours <= 24.0:
        return 85.0
    elif hours <= 48.0:
        return 60.0
    else:
        return 30.0

def check_is_scam(job_title: str, company_name: str, description: str) -> bool:
    """
    Heuristics for scam detection:
    - High-paying generic entry roles
    - Cryptocurrency/Telegram mention in suspicious contexts
    - Pay-to-apply warnings
    """
    title_lower = job_title.lower()
    company_lower = company_name.lower()
    desc_lower = (description or "").lower()

    scam_keywords = ["telegram chat", "whatsapp group", "pay fee", "deposit money", "gift card review"]
    for kw in scam_keywords:
        if kw in desc_lower:
            return True

    # Generic high salary warning
    if "make $5000/week typing" in desc_lower or "no experience $100/hr" in desc_lower:
        return True

    return False

def discover_new_jobs(db: Session, keywords: list[str]) -> list[dict]:
    """
    Simulates high-fidelity crawling of Greenhouse, Lever, Workday, Ashby, and LinkedIn.
    Uses SHA-256 deduplication.
    """
    mock_companies = [
        {"name": "Google", "industry": "Tech", "size": "100,000+", "hiring_trends": "Growing"},
        {"name": "Stripe", "industry": "Fintech", "size": "5,000-10,000", "hiring_trends": "Growing"},
        {"name": "Vercel", "industry": "Dev Tools", "size": "500-1,000", "hiring_trends": "Growing"},
        {"name": "HashiCorp", "industry": "Cloud", "size": "2,000-5,000", "hiring_trends": "Stable"},
        {"name": "Figma", "industry": "Design Tools", "size": "1,000-2,000", "hiring_trends": "Stable"}
    ]
    
    mock_locations = ["Remote, US", "San Francisco, CA", "New York, NY", "Hybrid - San Francisco", "Austin, TX"]
    mock_skills_pool = {
        "Software Engineer": ["Python", "React", "TypeScript", "FastAPI", "SQLAlchemy", "PostgreSQL", "Docker"],
        "React Developer": ["React", "TypeScript", "Tailwind CSS", "Next.js", "Redux", "Jest"],
        "Data Analyst": ["Python", "SQL", "Pandas", "Tableau", "Excel", "Data Visualization"],
        "Full Stack Developer": ["Node.js", "React", "TypeScript", "Express", "MongoDB", "Tailwind CSS", "AWS"],
        "Backend Engineer": ["Go", "Java", "Spring Boot", "Docker", "Kubernetes", "Redis", "gRPC"]
    }

    discovered = []

    # Get or create companies
    companies_cache = {}
    for mc in mock_companies:
        company = db.query(Company).filter(Company.name == mc["name"]).first()
        if not company:
            company = Company(
                name=mc["name"],
                industry=mc["industry"],
                size=mc["size"],
                hiring_trends=mc["hiring_trends"]
            )
            db.add(company)
            db.commit()
            db.refresh(company)
        companies_cache[mc["name"]] = company

    # Generate 5 realistic jobs matching keywords
    sources = ["Greenhouse", "Lever", "Workday", "Ashby", "SmartRecruiters", "LinkedIn"]
    now = datetime.utcnow()

    for kw in keywords:
        for _ in range(2):
            comp_info = random.choice(mock_companies)
            comp_db = companies_cache[comp_info["name"]]
            
            # Formulate Title
            title = f"Senior {kw}" if random.random() > 0.5 else f"{kw} Engineer"
            loc = random.choice(mock_locations)
            
            # Check duplication fingerprint
            fingerprint = generate_job_fingerprint(title, comp_info["name"], loc)
            
            existing = db.query(Job).filter(Job.job_fingerprint == fingerprint).first()
            if existing:
                continue # Deduplicated!

            # Set Posting Date (simulate fresh postings for Early Applicant check)
            rand_hours = random.choice([0.5, 3.0, 12.0, 36.0, 72.0])
            post_date = now - timedelta(hours=rand_hours)

            # Assign dynamic priority
            priority = score_job_priority(post_date)

            # Skills mapping
            skills = mock_skills_pool.get(kw, ["Python", "SQL", "Git"])
            skills_str = ", ".join(skills)

            source = random.choice(sources)
            
            # Greenhouse, Lever, Workday are searched first to optimize early applicant chances
            if source in ["Greenhouse", "Lever", "Ashby"]:
                priority += 5.0 # Boost company page originations

            new_job = Job(
                company_name=comp_info["name"],
                company_id=comp_db.id,
                title=title,
                location=loc,
                salary=random.choice(["$120,000 - $160,000", "$90,000 - $120,000", "$150,000 - $190,000"]),
                required_skills=skills_str,
                experience=random.choice(["2+ years", "3-5 years", "5+ years"]),
                url=f"https://jobs.{source.lower()}.io/{comp_info['name'].lower()}/{random.randint(1000, 9999)}",
                posting_date=post_date,
                priority_score=priority,
                job_fingerprint=fingerprint,
                is_scam=check_is_scam(title, comp_info["name"], ""),
                source=source
            )

            db.add(new_job)
            db.commit()
            db.refresh(new_job)

            discovered.append({
                "id": new_job.id,
                "title": new_job.title,
                "company": new_job.company_name,
                "location": new_job.location,
                "priority_score": new_job.priority_score,
                "source": new_job.source
            })

    return discovered
