import json
import re
from app.core.config import settings

def calculate_match_score(profile_data: dict, job_data: dict) -> dict:
    """
    Computes weighted score:
    - 40% Skills
    - 20% Experience
    - 15% Education
    - 15% Resume Strength (ATS Keyword Matching)
    - 10% Location
    """
    # 1. Skills Match (40%)
    profile_skills = [s.lower() for s in profile_data.get("skills", [])]
    job_skills_raw = job_data.get("required_skills", "")
    if isinstance(job_skills_raw, list):
        job_skills = [s.lower() for s in job_skills_raw]
    else:
        job_skills = [s.strip().lower() for s in job_skills_raw.split(",") if s.strip()]

    matched_skills = []
    partial_matched_skills = []
    unmatched_skills = []

    for s in job_skills:
        if s in profile_skills:
            matched_skills.append(s)
        else:
            # Check for partial keyword substring match
            found = False
            for ps in profile_skills:
                if s in ps or ps in s:
                    partial_matched_skills.append(s)
                    found = True
                    break
            if not found:
                unmatched_skills.append(s)

    skill_score = 0.0
    if job_skills:
        skill_score = (len(matched_skills) * 100.0 + len(partial_matched_skills) * 50.0) / len(job_skills)
        skill_score = min(100.0, skill_score)
    else:
        skill_score = 100.0  # No skill requirements listed

    # 2. Experience Match (20%)
    # Simple experience parsing: match numbers in text
    def extract_years(text: str) -> int:
        if not text:
            return 0
        matches = re.findall(r'(\d+)\s*(?:\+|-\d+)?\s*years?', text.lower())
        if matches:
            return int(matches[0])
        return 0

    candidate_exp_years = 0
    # Sum up years of experience from projects or profile bio
    # In a real app we parse experience dates, here we parse bio & text
    candidate_exp_years = extract_years(profile_data.get("bio", ""))
    if candidate_exp_years == 0:
        # Check standard default candidate experience from projects
        candidate_exp_years = len(profile_data.get("projects", [])) * 2 + 1  # dynamic mock estimation

    required_exp_years = extract_years(job_data.get("experience", ""))
    
    if candidate_exp_years >= required_exp_years:
        exp_score = 100.0
    elif candidate_exp_years > 0:
        exp_score = (candidate_exp_years / max(1, required_exp_years)) * 100.0
    else:
        exp_score = 50.0

    # 3. Education Match (15%)
    # Match degrees: Bachelor, Master, PhD, BS, MS
    candidate_degrees = [d.get("degree", "").lower() for d in profile_data.get("education", [])]
    job_desc = (job_data.get("description", "") + " " + job_data.get("title", "")).lower()

    edu_score = 100.0
    if "phd" in job_desc or "doctorate" in job_desc:
        edu_score = 100.0 if any("phd" in d or "doctor" in d for d in candidate_degrees) else 50.0
    elif "master" in job_desc or "ms" in job_desc:
        edu_score = 100.0 if any("master" in d or "ms" in d or "phd" in d for d in candidate_degrees) else 70.0
    elif "bachelor" in job_desc or "bs" in job_desc or "degree" in job_desc:
        edu_score = 100.0 if any("bachelor" in d or "bs" in d or "master" in d or "ms" in d or "phd" in d for d in candidate_degrees) else 80.0

    # 4. Resume Strength / ATS Match (15%)
    # Keyword density and keyword alignment of resume fragments with job description keywords
    fragments = profile_data.get("fragments", [])
    fragment_text = " ".join([f.get("content", "") for f in fragments]).lower()
    
    ats_matches = []
    ats_misses = []
    
    # Check job title keywords and skills keywords in the fragments
    keywords_to_check = job_skills + [job_data.get("title", "").lower()]
    keywords_to_check = [kw for kw in keywords_to_check if kw]
    
    for kw in keywords_to_check:
        if kw in fragment_text:
            ats_matches.append(kw)
        else:
            ats_misses.append(kw)
            
    if keywords_to_check:
        ats_score = (len(ats_matches) / len(keywords_to_check)) * 100.0
    else:
        ats_score = 80.0

    # 5. Location Match (10%)
    job_loc = job_data.get("location", "").lower()
    candidate_pref_locs = [l.strip().lower() for l in profile_data.get("preferred_locations", "").split(",") if l.strip()]
    remote_pref = profile_data.get("remote_preference", "any").lower()

    loc_score = 100.0
    # Location logic:
    # If job is remote and candidate prefers remote/any -> 100%
    # If job matches location list -> 100%
    # If job is hybrid and candidate prefers hybrid/any -> 90%
    # If job is onsite and candidate prefers remote -> 20%
    if "remote" in job_loc:
        if remote_pref in ["remote", "any"]:
            loc_score = 100.0
        else:
            loc_score = 80.0
    elif "hybrid" in job_loc:
        if remote_pref in ["hybrid", "any"]:
            loc_score = 100.0
        else:
            loc_score = 70.0
    else:
        # Onsite
        matched_city = any(city in job_loc for city in candidate_pref_locs)
        if matched_city:
            loc_score = 100.0
        elif remote_pref == "remote":
            loc_score = 20.0
        else:
            loc_score = 60.0  # general matching chance

    # Calculate Overall Weighted Score
    overall_score = (
        (skill_score * 0.40) +
        (exp_score * 0.20) +
        (edu_score * 0.15) +
        (ats_score * 0.15) +
        (loc_score * 0.10)
    )
    overall_score = round(overall_score, 1)

    # Compile explanations "why"
    why_reasons = []
    for s in matched_skills[:4]:
        why_reasons.append(f"Skill '{s.capitalize()}' matched exactly.")
    for s in partial_matched_skills[:2]:
        why_reasons.append(f"Skill '{s.capitalize()}' partially matched your skills list.")
    if required_exp_years > 0:
        if candidate_exp_years >= required_exp_years:
            why_reasons.append(f"Your {candidate_exp_years} years of experience satisfies the required {required_exp_years} years.")
        else:
            why_reasons.append(f"Job requires {required_exp_years} years of experience, you have {candidate_exp_years} years.")
    if len(ats_matches) > 0:
        why_reasons.append(f"ATS keyword scanner matched {len(ats_matches)} key terms in your master fragments.")
    if "remote" in job_loc and remote_pref in ["remote", "any"]:
        why_reasons.append("Remote job matches your remote preference.")

    return {
        "overallMatch": overall_score,
        "skillMatch": round(skill_score, 1),
        "experienceMatch": round(exp_score, 1),
        "educationMatch": round(edu_score, 1),
        "atsScore": round(ats_score, 1),
        "locationMatch": round(loc_score, 1),
        "why": why_reasons
    }
