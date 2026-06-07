from datetime import datetime, timedelta
import random
from sqlalchemy.orm import Session
from app.models.schemas import Application, ApplicationLog, Job, User
from app.core.config import settings

def check_daily_limits(db: Session, user_id: int, job_id: int) -> tuple[bool, str]:
    """
    Validates daily limits before submitting:
    1. Max 50 applications per day.
    2. Max 3 applications per company per day.
    3. Pause processing if consecutive failures >= 10.
    """
    today_start = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    
    # 1. Total Daily Applications limit
    daily_count = db.query(Application).filter(
        Application.user_id == user_id,
        Application.applied_at >= today_start,
        Application.status == "Applied"
    ).count()

    if daily_count >= settings.MAX_APPLICATIONS_PER_DAY:
        return False, f"Daily limit of {settings.MAX_APPLICATIONS_PER_DAY} applications reached."

    # 2. Company Daily Applications limit
    target_job = db.query(Job).filter(Job.id == job_id).first()
    if not target_job:
        return False, "Target job not found."

    company_count = db.query(Application).join(Job).filter(
        Application.user_id == user_id,
        Application.applied_at >= today_start,
        Job.company_name == target_job.company_name,
        Application.status == "Applied"
    ).count()

    if company_count >= settings.MAX_SAME_COMPANY_PER_DAY:
        return False, f"Already submitted {settings.MAX_SAME_COMPANY_PER_DAY} applications to {target_job.company_name} today."

    # 3. Pause Queue on Failures Check
    # Check the last 15 application logs for failure states
    consecutive_failures = 0
    recent_logs = db.query(ApplicationLog).join(Application).filter(
        Application.user_id == user_id
    ).order_by(ApplicationLog.timestamp.asc()).all()
    
    # Work backward
    for log in reversed(recent_logs[-30:]):
        if log.status == "Failure":
            consecutive_failures += 1
        elif log.status == "Success":
            # Break on first success
            break
            
    if consecutive_failures >= settings.MAX_FAILURES_BEFORE_PAUSE:
        return False, f"Queue is paused: {consecutive_failures} consecutive execution failures detected."

    return True, "Limits checked and passed."

def run_application_automation_simulator(db: Session, application_id: int) -> bool:
    """
    Simulates browser automation form filling (Playwright/Selenium style).
    Generates step-by-step logs representing browser interaction.
    """
    app = db.query(Application).filter(Application.id == application_id).first()
    if not app:
        return False

    app.status = "Applying"
    db.commit()

    steps = [
        ("Init", "Launching sandboxed Headless Chrome process..."),
        ("Auth", f"Logging into company portal: {app.job.source}"),
        ("FormFill", "Filling personal details (Name, Email, Phone, Social links)"),
        ("Upload", "Uploading ATS-optimized tailored resume PDF"),
        ("Captcha", "CAPTCHA check triggered. Running solver bypass..."),
        ("Submit", "Submitting form data to target Greenhouse endpoint"),
        ("Verify", "Successfully captured confirmation screen receipt")
    ]

    for step_code, msg in steps:
        # Simulate small network delays
        # We can write application logs
        status = "Success"
        
        # Introduce a 5% chance of warning or captcha fallback prompt
        if step_code == "Captcha" and random.random() < 0.1:
            status = "Warning"
            msg = "CAPTCHA solver took longer than expected. Retrying..."
        
        # Introduce a 3% random selector failure to demonstrate pause states
        if step_code == "Submit" and random.random() < 0.03:
            status = "Failure"
            msg = "Form submission failed: selector timeout on Submit button."
            log = ApplicationLog(application_id=app.id, step=step_code, status=status, log_message=msg)
            db.add(log)
            app.status = "Failed"
            db.commit()
            return False

        log = ApplicationLog(application_id=app.id, step=step_code, status=status, log_message=msg)
        db.add(log)
        db.commit()

    app.status = "Applied"
    app.applied_at = datetime.utcnow()
    db.commit()
    return True
