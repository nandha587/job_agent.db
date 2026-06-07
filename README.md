# AI Job Application Agent SaaS

A production-ready AI-powered Job Application Agent SaaS designed to automate job discovery, analyze descriptions, predict hiring matches, tailor resumes, and manage application tracking with queue controls.

## Features

1. **Candidate Profile & Fragment Knowledge Base:** Organize achievements, skills, and projects into searchable, tagging-ready database units.
2. **5-Dimension Matching Engine:** Computes profile-to-job matching scores (40% Skills, 20% Experience, 15% Education, 15% Resume Strength, 10% Location).
3. **ATS Resume Tailoring:** Matches job keywords and dynamically compiles tailored resumes.
4. **Early Applicant Prioritization:** Priority scores boost newly found jobs from career sites.
5. **Deduplication:** Prevents duplicate applications using SHA-256 fingerprints.
6. **Automation Queue & Daily Limits Controller:** Ensures daily limits (50 applications max, 3 applications per company max) and monitors Playwright browser automation progress.
7. **Interview Prep & Recruiter Outreach:** Custom study plans and outreach messages automatically generated.

## Setup & Running

### Prerequisites
- Python 3.9+
- Node.js 18+

### Backend Setup
1. Navigate to `backend/`:
   ```bash
   cd backend
   ```
2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```
3. Run the backend:
   ```bash
   python run.py
   ```
The API documentation will be available at [http://localhost:8000/docs](http://localhost:8000/docs).

### Frontend Setup
1. Navigate to `frontend/`:
   ```bash
   cd frontend
   ```
2. Install Node dependencies:
   ```bash
   npm install
   ```
3. Start the dev server:
   ```bash
   npm run dev
   ```
Open [http://localhost:5173](http://localhost:5173) in your browser to view the application dashboard.
