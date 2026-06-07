import React, { useState, useEffect } from 'react';
import { 
  Briefcase, User as UserIcon, Play, CheckCircle2, 
  Terminal, Search, ChevronRight, BarChart3, Settings, ShieldAlert, 
  Sparkles, Plus, Trash2, Compass, LogIn, UserPlus,
  RefreshCw, BookOpen, Mail, Link as LinkIcon
} from 'lucide-react';

interface Fragment {
  id: number;
  category: string;
  content: string;
  keywords: string;
}

interface Recruiter {
  name: string;
  linkedin: string;
  email: string;
  message: string;
}

interface Application {
  id: number;
  job_title: string;
  company: string;
  location: string;
  status: string;
  applied_at: string | null;
  logs: { step: string; status: string; message: string; time: string }[];
  recruiters: Recruiter[];
}

interface Job {
  id: number;
  title: string;
  company: string;
  location: string;
  salary: string;
  skills: string;
  experience: string;
  posting_date: string;
  priority: number;
  source: string;
  url: string;
  match: {
    overallMatch: number;
    skillMatch: number;
    experienceMatch: number;
    educationMatch: number;
    atsScore: number;
    locationMatch: number;
    why: string[];
  };
  prediction: {
    interviewProbability: number;
    selectionProbability: number;
    applicationConfidence: string;
  };
  application_status: string | null;
  application_id: number | null;
}

export default function App() {
  // Auth state
  const [token, setToken] = useState<string | null>(localStorage.getItem('agent_token'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isRegister, setIsRegister] = useState(false);
  const [authError, setAuthError] = useState('');

  // Active view
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Dashboard & Queue data
  const [jobs, setJobs] = useState<Job[]>([]);
  const [applications, setApplications] = useState<Application[]>([]);
  const [analytics, setAnalytics] = useState({
    totalApplications: 0,
    appliedCount: 0,
    queueCount: 0,
    interviewsCount: 0,
    offersCount: 0,
    conversionRate: 0.0,
    offerRate: 0.0
  });

  // Profile data
  const [profile, setProfile] = useState({
    full_name: 'Alex Developer',
    email: 'alex@example.com',
    phone: '+1 (555) 019-2834',
    bio: 'Software engineer with 4+ years of building web services using Python, React, and AWS.',
    current_location: 'New York, NY',
    preferred_locations: 'Remote, San Francisco, New York',
    salary_expectations: '$120k - $150k',
    preferred_job_titles: 'Software Engineer, Full Stack Developer',
    remote_preference: 'remote',
    experience_type: 'fresher',
    experience_years: 0
  });

  // Resume Fragments
  const [fragments, setFragments] = useState<Fragment[]>([]);
  const [newFragCategory, setNewFragCategory] = useState('Skills');
  const [newFragContent, setNewFragContent] = useState('');
  const [newFragKeywords, setNewFragKeywords] = useState('');

  // UI States
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [discoveryLoading, setDiscoveryLoading] = useState(false);
  const [applyingId, setApplyingId] = useState<number | null>(null);
  const [selectedAppLogs, setSelectedAppLogs] = useState<Application | null>(null);
  const [selectedAppPrep, setSelectedAppPrep] = useState<any>(null);
  const [liveLogs, setLiveLogs] = useState<string[]>([]);
  const [searchTerm, setSearchTerm] = useState('');

  // API base URL
  const API_BASE = 'http://localhost:8000/api';

  useEffect(() => {
    if (token) {
      fetchProfile();
      fetchFragments();
      fetchJobs();
      fetchApplications();
      fetchAnalytics();
    }
  }, [token]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    const endpoint = isRegister ? '/auth/register' : '/auth/token';
    const body = new URLSearchParams();
    body.append('username', email);
    body.append('password', password);

    try {
      const res = await fetch(`${API_BASE}${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: body
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || 'Authentication failed');
      }

      if (isRegister) {
        setIsRegister(false);
        setPassword('');
        alert('Registration successful! Please login.');
      } else {
        localStorage.setItem('agent_token', data.access_token);
        setToken(data.access_token);
      }
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('agent_token');
    setToken(null);
  };

  // --- API FETCHERS ---
  const fetchProfile = async () => {
    try {
      const res = await fetch(`${API_BASE}/profile`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setProfile(data);
      }
    } catch (e) {}
  };

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch(`${API_BASE}/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profile)
      });
      if (res.ok) {
        alert('Profile saved successfully!');
      }
    } catch (e) {}
  };

  const fetchFragments = async () => {
    try {
      const res = await fetch(`${API_BASE}/resume/fragments`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setFragments(data);
      }
    } catch (e) {}
  };

  const addFragment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFragContent) return;
    try {
      const res = await fetch(`${API_BASE}/resume/fragments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          category: newFragCategory,
          content: newFragContent,
          keywords: newFragKeywords
        })
      });
      if (res.ok) {
        setNewFragContent('');
        setNewFragKeywords('');
        fetchFragments();
      }
    } catch (e) {}
  };

  const deleteFragment = async (id: number) => {
    try {
      const res = await fetch(`${API_BASE}/resume/fragments/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        fetchFragments();
      }
    } catch (e) {}
  };

  const fetchJobs = async () => {
    try {
      const res = await fetch(`${API_BASE}/jobs`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setJobs(data);
      }
    } catch (e) {}
  };

  const triggerDiscovery = async () => {
    setDiscoveryLoading(true);
    try {
      const res = await fetch(`${API_BASE}/jobs/discover`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        await fetchJobs();
      }
    } catch (e) {}
    setDiscoveryLoading(false);
  };

  const fetchApplications = async () => {
    try {
      const res = await fetch(`${API_BASE}/applications`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setApplications(data);
      }
    } catch (e) {}
  };

  const fetchAnalytics = async () => {
    try {
      const res = await fetch(`${API_BASE}/analytics/dashboard`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAnalytics(data);
      }
    } catch (e) {}
  };

  const addToQueue = async (jobId: number) => {
    try {
      const res = await fetch(`${API_BASE}/queue/add/${jobId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        alert('Job added to queue! Dynamic resume & cover letter tailored.');
        fetchJobs();
        fetchApplications();
        fetchAnalytics();
      }
    } catch (e) {}
  };

  const triggerApply = async (appId: number) => {
    setApplyingId(appId);
    setLiveLogs(['Initializing headful browser instance...']);
    
    // Simulate live progress logs
    const mockLogs = [
      'Authenticating portals securely...',
      'Navigating Greenhouse application page...',
      'Autofilling candidate profiles & metadata...',
      'Injecting tailored resume keywords...',
      'Uploading custom resume PDF...',
      'CAPTCHA test detected. Solving...',
      'CAPTCHA solved. Submitting form...',
      'Form submitted successfully. Screenshot saved.'
    ];

    let currentLogIndex = 0;
    const interval = setInterval(() => {
      if (currentLogIndex < mockLogs.length) {
        setLiveLogs(prev => [...prev, mockLogs[currentLogIndex]]);
        currentLogIndex++;
      } else {
        clearInterval(interval);
      }
    }, 1200);

    try {
      const res = await fetch(`${API_BASE}/queue/apply/${appId}`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${token}` }
      });
      clearInterval(interval);
      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.detail || 'Application error occurred');
      }
      setLiveLogs(prev => [...prev, 'Application submitted successfully!']);
      fetchJobs();
      fetchApplications();
      fetchAnalytics();
    } catch (err: any) {
      setLiveLogs(prev => [...prev, `[ERROR] ${err.message}`]);
    }
    setApplyingId(null);
  };

  const inspectInterviewPrep = async (appId: number) => {
    try {
      const res = await fetch(`${API_BASE}/applications/${appId}/prep`, {
        headers: { 'Authorization': `Bearer ${token}` }
      });
      if (res.ok) {
        const data = await res.json();
        setSelectedAppPrep(data);
      } else {
        alert('Interview prep info is only available once the application status is successfully Applied.');
      }
    } catch (e) {}
  };

  // Filtering discovered jobs
  const filteredJobs = jobs.filter(j => 
    j.title.toLowerCase().includes(searchTerm.toLowerCase()) || 
    j.company.toLowerCase().includes(searchTerm.toLowerCase()) || 
    j.skills.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // --- RENDERS ---
  if (!token) {
    return (
      <div className="min-h-screen bg-darkbg text-zinc-100 flex items-center justify-center p-4">
        {/* Decorative ambient background glows */}
        <div className="absolute top-1/4 left-1/4 w-80 h-80 bg-green-500/10 rounded-full blur-3xl glow-animation"></div>
        <div className="absolute bottom-1/4 right-1/4 w-96 h-96 bg-purple-500/10 rounded-full blur-3xl glow-animation"></div>

        <div className="w-full max-w-md backdrop-blur-md bg-zinc-900/60 border border-zinc-800 p-8 rounded-2xl shadow-2xl relative z-10">
          <div className="flex flex-col items-center mb-8">
            <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-2xl mb-4 text-green-500">
              <Sparkles className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-white">AI Recruiting Agent</h1>
            <p className="text-sm text-zinc-400 mt-1">Automatic ATS optimization & queue submissions</p>
          </div>

          <form onSubmit={handleAuth} className="space-y-4">
            {authError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2 text-red-500 text-sm">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>{authError}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">Email Address</label>
              <input 
                type="email" 
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="alex@developer.com"
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:ring-1 focus:ring-green-500 rounded-xl px-4 py-3 text-sm text-white transitionOutline"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">Password</label>
              <input 
                type="password" 
                required
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-zinc-950 border border-zinc-800 focus:border-green-500 focus:ring-1 focus:ring-green-500 rounded-xl px-4 py-3 text-sm text-white transitionOutline"
              />
            </div>

            <button 
              type="submit" 
              className="w-full bg-green-600 hover:bg-green-500 text-white font-semibold rounded-xl py-3 text-sm shadow-lg shadow-green-900/20 transition-all flex items-center justify-center gap-2"
            >
              {isRegister ? <UserPlus className="w-4 h-4" /> : <LogIn className="w-4 h-4" />}
              <span>{isRegister ? 'Create Account' : 'Sign In'}</span>
            </button>
          </form>

          <div className="mt-6 text-center">
            <button 
              onClick={() => { setIsRegister(!isRegister); setAuthError(''); }}
              className="text-xs font-medium text-green-500 hover:text-green-400 transition"
            >
              {isRegister ? 'Already have an account? Sign In' : "Don't have an account? Register"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-darkbg text-zinc-100 flex font-sans">
      {/* Sidebar Navigation */}
      <aside className="w-64 border-r border-zinc-800 flex flex-col justify-between p-6 shrink-0 bg-zinc-950/50">
        <div>
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 bg-green-500/10 border border-green-500/20 rounded-xl text-green-500">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight leading-none">Job Agent SaaS</h2>
              <span className="text-[10px] text-zinc-500">Autopilot Recruitment</span>
            </div>
          </div>

          <nav className="space-y-1">
            <button 
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${activeTab === 'dashboard' ? 'bg-green-500/10 text-green-500 border-l-2 border-green-500' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button 
              onClick={() => setActiveTab('profile')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${activeTab === 'profile' ? 'bg-green-500/10 text-green-500 border-l-2 border-green-500' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}`}
            >
              <UserIcon className="w-4 h-4" />
              <span>Profile Knowledge Base</span>
            </button>

            <button 
              onClick={() => setActiveTab('jobs')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${activeTab === 'jobs' ? 'bg-green-500/10 text-green-500 border-l-2 border-green-500' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}`}
            >
              <Compass className="w-4 h-4" />
              <span>Job Discovery Engine</span>
            </button>

            <button 
              onClick={() => setActiveTab('queue')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${activeTab === 'queue' ? 'bg-green-500/10 text-green-500 border-l-2 border-green-500' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}`}
            >
              <Briefcase className="w-4 h-4" />
              <span>Application Queue</span>
            </button>

            <button 
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-semibold transition ${activeTab === 'settings' ? 'bg-green-500/10 text-green-500 border-l-2 border-green-500' : 'text-zinc-400 hover:bg-zinc-900 hover:text-zinc-200'}`}
            >
              <Settings className="w-4 h-4" />
              <span>Agent Settings</span>
            </button>
          </nav>
        </div>

        <div className="pt-6 border-t border-zinc-800">
          <div className="flex items-center gap-3 mb-4">
            <div className="w-8 h-8 rounded-full bg-zinc-850 flex items-center justify-center text-xs font-bold text-green-500 uppercase">
              {profile.full_name[0]}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate leading-none mb-1">{profile.full_name}</p>
              <span className="text-[10px] text-zinc-500 truncate block">{profile.email}</span>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-zinc-200 font-semibold rounded-xl py-2 text-[10px] border border-zinc-800 transition"
          >
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Panel */}
      <main className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        <header className="px-8 py-5 border-b border-zinc-800 flex items-center justify-between bg-zinc-950/20 sticky top-0 backdrop-blur-md z-20">
          <div>
            <h1 className="text-lg font-bold text-white uppercase tracking-wider">
              {activeTab === 'dashboard' && 'Analytics Control'}
              {activeTab === 'profile' && 'Resume Knowledge Base'}
              {activeTab === 'jobs' && 'Discovered Opportunities'}
              {activeTab === 'queue' && 'Application Submissions'}
              {activeTab === 'settings' && 'Premium SaaS Configs'}
            </h1>
            <p className="text-xs text-zinc-500">Autonomous job matching engine running continuously</p>
          </div>
          {activeTab === 'jobs' && (
            <button 
              onClick={triggerDiscovery}
              disabled={discoveryLoading}
              className="bg-green-600 hover:bg-green-500 text-white font-semibold text-xs px-4 py-2 rounded-xl shadow transition disabled:opacity-50 flex items-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${discoveryLoading ? 'animate-spin' : ''}`} />
              <span>Scan Career Sites</span>
            </button>
          )}
        </header>

        <div className="p-8 max-w-6xl w-full mx-auto">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-8">
              {/* Stat Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-5 rounded-2xl">
                  <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Queue Size</span>
                  <p className="text-3xl font-extrabold text-white mt-1">{analytics.queueCount}</p>
                  <span className="text-[10px] text-zinc-400 mt-2 block">Jobs pending dynamic matches</span>
                </div>

                <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-5 rounded-2xl">
                  <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Applications Sent</span>
                  <p className="text-3xl font-extrabold text-green-500 mt-1">{analytics.appliedCount}</p>
                  <span className="text-[10px] text-zinc-400 mt-2 block">Max limit: 50 per day</span>
                </div>

                <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-5 rounded-2xl">
                  <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Interviews Scheduled</span>
                  <p className="text-3xl font-extrabold text-purple-500 mt-1">{analytics.interviewsCount}</p>
                  <span className="text-[10px] text-zinc-400 mt-2 block">Conversion Rate: {analytics.conversionRate}%</span>
                </div>

                <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-5 rounded-2xl">
                  <span className="text-[10px] uppercase font-bold text-zinc-500 tracking-wider">Offers Received</span>
                  <p className="text-3xl font-extrabold text-blue-500 mt-1">{analytics.offersCount}</p>
                  <span className="text-[10px] text-zinc-400 mt-2 block">Success rate: {analytics.offerRate}%</span>
                </div>
              </div>

              {/* Automation Console log drawer mockup */}
              <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-5 h-5 text-green-500" />
                    <h3 className="text-sm font-bold text-white">Live Application Automation Tracker</h3>
                  </div>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold bg-green-500/10 text-green-500 border border-green-500/20">Operational</span>
                </div>

                <div className="bg-zinc-950 border border-zinc-850 p-4 rounded-xl font-mono text-[11px] text-zinc-400 h-64 overflow-y-auto space-y-2">
                  <p className="text-zinc-600">[2026-06-07T18:24:06Z] Initialize scheduler: Daily application limits verified.</p>
                  <p className="text-zinc-600">[2026-06-07T18:24:09Z] Continuous discovery monitoring: Scraped Greenhouse career portals.</p>
                  <p className="text-green-500">[2026-06-07T18:24:37Z] Job discovery complete: Found 4 opportunities matching candidate criteria.</p>
                  <p className="text-zinc-500">[2026-06-07T18:24:53Z] Auto-builder: Compiled master resume fragments; computed keyword matches.</p>
                  {liveLogs.map((log, i) => (
                    <p key={i} className={log.startsWith('[ERROR]') ? 'text-red-500' : 'text-zinc-300 animate-pulse'}>
                      [{new Date().toISOString()}] {log}
                    </p>
                  ))}
                  {liveLogs.length === 0 && (
                    <p className="text-zinc-600 italic">No active queue submissions running right now. Go to the Application Queue to execute actions.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: PROFILE & FRAGMENTS */}
          {activeTab === 'profile' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Profile Config */}
              <div className="lg:col-span-1 space-y-6">
                <form onSubmit={updateProfile} className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl space-y-4">
                  <h3 className="text-sm font-bold text-white mb-4">Master Candidate Details</h3>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Full Name</label>
                    <input 
                      type="text" 
                      value={profile.full_name}
                      onChange={e => setProfile({...profile, full_name: e.target.value})}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Email</label>
                    <input 
                      type="email" 
                      value={profile.email}
                      onChange={e => setProfile({...profile, email: e.target.value})}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Current Location</label>
                    <input 
                      type="text" 
                      value={profile.current_location}
                      onChange={e => setProfile({...profile, current_location: e.target.value})}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Preferred Locations</label>
                    <input 
                      type="text" 
                      value={profile.preferred_locations}
                      onChange={e => setProfile({...profile, preferred_locations: e.target.value})}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Experience Level</label>
                      <select 
                        value={profile.experience_type}
                        onChange={e => setProfile({...profile, experience_type: e.target.value})}
                        className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        <option value="fresher">Fresher</option>
                        <option value="experienced">Experienced</option>
                      </select>
                    </div>

                    {profile.experience_type === 'experienced' && (
                      <div>
                        <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Years of Exp</label>
                        <input 
                          type="number" 
                          value={profile.experience_years}
                          onChange={e => setProfile({...profile, experience_years: parseInt(e.target.value) || 0})}
                          className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Preferred Job Titles</label>
                    <input 
                      type="text" 
                      value={profile.preferred_job_titles}
                      onChange={e => setProfile({...profile, preferred_job_titles: e.target.value})}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Remote Preferences</label>
                    <select 
                      value={profile.remote_preference}
                      onChange={e => setProfile({...profile, remote_preference: e.target.value})}
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white"
                    >
                      <option value="remote">Remote Only</option>
                      <option value="hybrid">Hybrid</option>
                      <option value="onsite">Onsite Only</option>
                      <option value="any">Flexible / Any</option>
                    </select>
                  </div>

                  <button 
                    type="submit" 
                    className="w-full bg-green-600 hover:bg-green-500 text-white font-semibold rounded-xl py-2.5 text-xs transition"
                  >
                    Save Changes
                  </button>
                </form>
              </div>

              {/* Master Resume fragments */}
              <div className="lg:col-span-2 space-y-6">
                <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl">
                  <h3 className="text-sm font-bold text-white mb-4">Master Resume Knowledge Base</h3>
                  
                  {/* Add Fragment Form */}
                  <form onSubmit={addFragment} className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-6 bg-zinc-950 p-4 rounded-xl border border-zinc-850">
                    <div className="md:col-span-1">
                      <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Category</label>
                      <select 
                        value={newFragCategory}
                        onChange={e => setNewFragCategory(e.target.value)}
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      >
                        <option value="Skills">Skills</option>
                        <option value="Experience">Experience</option>
                        <option value="Projects">Projects</option>
                        <option value="Education">Education</option>
                        <option value="Achievements">Achievements</option>
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Keywords Tags</label>
                      <input 
                        type="text" 
                        value={newFragKeywords}
                        onChange={e => setNewFragKeywords(e.target.value)}
                        placeholder="react, python, systems (comma separated)"
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Content Block</label>
                      <textarea 
                        value={newFragContent}
                        onChange={e => setNewFragContent(e.target.value)}
                        rows={2}
                        placeholder="Bullet point achievement or detailed skills summary..."
                        className="w-full bg-zinc-900 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                      />
                    </div>

                    <button 
                      type="submit" 
                      className="md:col-span-3 bg-green-600 hover:bg-green-500 text-white font-semibold rounded-xl py-2 text-xs transition flex items-center justify-center gap-2"
                    >
                      <Plus className="w-4 h-4" />
                      <span>Add Fragment</span>
                    </button>
                  </form>

                  {/* List Fragments */}
                  <div className="space-y-3 max-h-96 overflow-y-auto pr-1">
                    {fragments.map(frag => (
                      <div key={frag.id} className="p-4 bg-zinc-950 border border-zinc-850 rounded-xl flex items-start justify-between gap-4">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-2">
                            <span className="text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 border border-purple-500/25">
                              {frag.category}
                            </span>
                            {frag.keywords && (
                              <span className="text-[9px] text-zinc-500 italic">
                                Tags: {frag.keywords}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-zinc-300 leading-relaxed">{frag.content}</p>
                        </div>
                        <button 
                          onClick={() => deleteFragment(frag.id)}
                          className="p-1 bg-red-500/10 hover:bg-red-500/20 border border-red-500/10 hover:border-red-500/20 text-red-500 rounded-lg transition"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    {fragments.length === 0 && (
                      <p className="text-xs text-zinc-500 italic text-center py-6">No fragments added to the resume knowledge base. Add some above to start tailoring.</p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: DISCOVERY & BOARD */}
          {activeTab === 'jobs' && (
            <div className="space-y-6">
              {/* Search bar */}
              <div className="flex items-center gap-3 bg-zinc-900/40 border border-zinc-800 px-4 py-2.5 rounded-xl max-w-md">
                <Search className="w-4 h-4 text-zinc-500" />
                <input 
                  type="text" 
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Filter by title, company, skills..."
                  className="bg-transparent border-none focus:outline-none text-xs text-zinc-200 placeholder-zinc-500 w-full"
                />
              </div>

              {/* Split Board View */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
                <div className="lg:col-span-2 space-y-4">
                  {filteredJobs.map(job => (
                    <div 
                      key={job.id} 
                      onClick={() => setSelectedJob(job)}
                      className={`p-5 rounded-2xl cursor-pointer transition flex items-center justify-between border ${selectedJob?.id === job.id ? 'bg-zinc-900 border-green-500/50' : 'bg-zinc-900/40 border-zinc-800 hover:border-zinc-700'}`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm font-bold text-white">{job.title}</h4>
                          <span className={`text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded ${job.priority >= 80 ? 'bg-red-500/10 text-red-400 border border-red-500/25' : 'bg-green-500/10 text-green-400 border border-green-500/25'}`}>
                            Priority {job.priority}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-400">{job.company} • {job.location}</p>
                        
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {job.skills.split(',').map((s, idx) => (
                            <span key={idx} className="text-[9px] bg-zinc-950 border border-zinc-850 px-2 py-0.5 rounded text-zinc-400">
                              {s.trim()}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-4">
                        <div className="text-right">
                          <span className="text-[10px] text-zinc-500 uppercase font-bold tracking-wider">Match Score</span>
                          <p className="text-lg font-black text-green-400 leading-none mt-1">{job.match.overallMatch}%</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-zinc-600" />
                      </div>
                    </div>
                  ))}
                  {filteredJobs.length === 0 && (
                    <p className="text-xs text-zinc-500 italic text-center py-12">No jobs discovered matching keywords. Try updating your profile preferred job titles and scan career sites again.</p>
                  )}
                </div>

                {/* Inspect Match Drawer */}
                <div className="lg:col-span-1">
                  {selectedJob ? (
                    <div className="backdrop-blur-md bg-zinc-900/60 border border-zinc-800 p-6 rounded-2xl space-y-6 sticky top-24">
                      <div>
                        <h3 className="text-sm font-bold text-white">{selectedJob.title}</h3>
                        <p className="text-xs text-zinc-400 mt-1">{selectedJob.company} • {selectedJob.location}</p>
                      </div>

                      {/* Gauges */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">5-Factor Match Breakdown</h4>
                        
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-zinc-400">Skills Alignment (40%)</span>
                            <span className="font-bold text-white">{selectedJob.match.skillMatch}%</span>
                          </div>
                          <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-850">
                            <div className="bg-green-500 h-full" style={{ width: `${selectedJob.match.skillMatch}%` }}></div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-zinc-400">Tenure/Experience (20%)</span>
                            <span className="font-bold text-white">{selectedJob.match.experienceMatch}%</span>
                          </div>
                          <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-850">
                            <div className="bg-blue-500 h-full" style={{ width: `${selectedJob.match.experienceMatch}%` }}></div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-zinc-400">Education Degree (15%)</span>
                            <span className="font-bold text-white">{selectedJob.match.educationMatch}%</span>
                          </div>
                          <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-850">
                            <div className="bg-purple-500 h-full" style={{ width: `${selectedJob.match.educationMatch}%` }}></div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-zinc-400">ATS Keyword Strength (15%)</span>
                            <span className="font-bold text-white">{selectedJob.match.atsScore}%</span>
                          </div>
                          <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-850">
                            <div className="bg-purple-600 h-full" style={{ width: `${selectedJob.match.atsScore}%` }}></div>
                          </div>
                        </div>

                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px]">
                            <span className="text-zinc-400">Location Settings (10%)</span>
                            <span className="font-bold text-white">{selectedJob.match.locationMatch}%</span>
                          </div>
                          <div className="w-full bg-zinc-950 h-1.5 rounded-full overflow-hidden border border-zinc-850">
                            <div className="bg-green-600 h-full" style={{ width: `${selectedJob.match.locationMatch}%` }}></div>
                          </div>
                        </div>
                      </div>

                      {/* Prediction Engine */}
                      <div className="p-4 bg-zinc-950 border border-zinc-850 rounded-xl space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-500">Shortlist Prediction</span>
                          <span className={`text-[10px] px-2 py-0.5 rounded font-bold ${selectedJob.prediction.applicationConfidence === 'High' ? 'bg-green-500/10 text-green-500 border border-green-500/25' : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/25'}`}>
                            {selectedJob.prediction.applicationConfidence} Confidence
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-center">
                          <div className="p-2.5 bg-zinc-900 border border-zinc-850 rounded-lg">
                            <p className="text-lg font-black text-white leading-none">{selectedJob.prediction.interviewProbability}%</p>
                            <span className="text-[9px] text-zinc-500 mt-1 block">Interview Chance</span>
                          </div>
                          <div className="p-2.5 bg-zinc-900 border border-zinc-850 rounded-lg">
                            <p className="text-lg font-black text-white leading-none">{selectedJob.prediction.selectionProbability}%</p>
                            <span className="text-[9px] text-zinc-500 mt-1 block">Selection Chance</span>
                          </div>
                        </div>
                      </div>

                      {/* Alignment Explanations */}
                      <div className="space-y-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Matching Insights</h4>
                        <ul className="space-y-1.5">
                          {selectedJob.match.why.map((reason, idx) => (
                            <li key={idx} className="text-[11px] text-zinc-400 flex items-start gap-2">
                              <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                              <span>{reason}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      {/* Action buttons */}
                      {selectedJob.application_status ? (
                        <div className="p-3 bg-green-500/10 border border-green-500/20 rounded-xl text-center text-xs font-bold text-green-500 uppercase tracking-wider">
                          Status: {selectedJob.application_status}
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-3">
                          <button 
                            onClick={() => addToQueue(selectedJob.id)}
                            className="bg-green-600 hover:bg-green-500 text-white font-semibold text-xs py-3 rounded-xl shadow transition"
                          >
                            Add to Queue
                          </button>
                          <a 
                            href={selectedJob.url} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="bg-zinc-800 hover:bg-zinc-750 text-zinc-300 font-semibold text-xs py-3 rounded-xl border border-zinc-700 text-center transition block"
                          >
                            Apply Manually
                          </a>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl text-center text-xs text-zinc-500 py-16">
                      Select a job from the board to view the 5-factor matching weights and shortlist predictions.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: QUEUE */}
          {activeTab === 'queue' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Queue Items */}
              <div className="lg:col-span-2 space-y-4">
                <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl">
                  <h3 className="text-sm font-bold text-white mb-4">Application Queue</h3>
                  
                  <div className="space-y-4">
                    {applications.map(app => (
                      <div key={app.id} className="p-4 bg-zinc-950 border border-zinc-850 rounded-xl flex items-center justify-between gap-4">
                        <div className="space-y-1 min-w-0">
                          <h4 className="text-xs font-bold text-white truncate">{app.job_title}</h4>
                          <p className="text-[10px] text-zinc-500 truncate">{app.company} • {app.location}</p>
                          
                          {/* Progress badges */}
                          <div className="flex gap-2 pt-1">
                            <span className={`text-[9px] uppercase font-bold tracking-wider px-2 py-0.5 rounded ${app.status === 'Applied' ? 'bg-green-500/10 text-green-400 border border-green-500/25' : 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/25'}`}>
                              {app.status}
                            </span>
                            {app.applied_at && (
                              <span className="text-[9px] text-zinc-500">
                                Applied: {new Date(app.applied_at).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button 
                            onClick={() => setSelectedAppLogs(app)}
                            className="bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-zinc-200 border border-zinc-800 text-[10px] px-3 py-1.5 rounded-lg transition"
                          >
                            Trace Logs
                          </button>
                          
                          {app.status === 'Queue' && (
                            <button 
                              onClick={() => triggerApply(app.id)}
                              disabled={applyingId !== null}
                              className="bg-green-600 hover:bg-green-500 text-white font-semibold text-[10px] px-3 py-1.5 rounded-lg transition flex items-center gap-1 disabled:opacity-50"
                            >
                              <Play className="w-3 h-3" />
                              <span>Apply</span>
                            </button>
                          )}

                          {app.status === 'Applied' && (
                            <button 
                              onClick={() => inspectInterviewPrep(app.id)}
                              className="bg-purple-600 hover:bg-purple-500 text-white font-semibold text-[10px] px-3 py-1.5 rounded-lg transition flex items-center gap-1"
                            >
                              <BookOpen className="w-3 h-3" />
                              <span>Interview Prep</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                    {applications.length === 0 && (
                      <p className="text-xs text-zinc-500 italic text-center py-6">No applications in the submission queue. Discover jobs and add them to the queue to automate form filling.</p>
                    )}
                  </div>
                </div>
              </div>

              {/* Side Panels (Logs/Interview Prep) */}
              <div className="lg:col-span-1 space-y-6">
                {/* Trace Logs Panel */}
                {selectedAppLogs && (
                  <div className="backdrop-blur-md bg-zinc-900/60 border border-zinc-800 p-6 rounded-2xl space-y-4">
                    <div className="flex justify-between items-center">
                      <h3 className="text-xs font-bold text-white">Automation Logs: {selectedAppLogs.company}</h3>
                      <button onClick={() => setSelectedAppLogs(null)} className="text-[10px] text-zinc-500 hover:text-zinc-300">Close</button>
                    </div>

                    <div className="bg-zinc-950 border border-zinc-850 p-4 rounded-xl font-mono text-[10px] text-zinc-400 space-y-2 max-h-60 overflow-y-auto">
                      {selectedAppLogs.logs.map((log, idx) => (
                        <p key={idx}>
                          <span className="text-zinc-600">[{new Date(log.time).toLocaleTimeString()}]</span> <span className={log.status === 'Success' ? 'text-green-500' : 'text-yellow-500'}>{log.step}:</span> {log.message}
                        </p>
                      ))}
                      {selectedAppLogs.logs.length === 0 && (
                        <p className="text-zinc-500 italic">No execution logs found. Trigger the Apply workflow to run Playwright automation simulation.</p>
                      )}
                    </div>

                    {/* Recruiter outreach templates */}
                    {selectedAppLogs.recruiters && selectedAppLogs.recruiters.length > 0 && (
                      <div className="space-y-3 pt-3 border-t border-zinc-800">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500">Recruiter Contacts & Outreach</h4>
                        {selectedAppLogs.recruiters.map((rec, idx) => (
                          <div key={idx} className="p-3 bg-zinc-950 border border-zinc-850 rounded-xl space-y-2">
                            <div className="flex justify-between items-center text-[10px]">
                              <span className="font-bold text-white">{rec.name}</span>
                              <div className="flex gap-2">
                                <a href={rec.linkedin} target="_blank" rel="noreferrer" className="text-green-500 hover:text-green-400">
                                  <LinkIcon className="w-3 h-3" />
                                </a>
                                <a href={`mailto:${rec.email}`} className="text-green-500 hover:text-green-400">
                                  <Mail className="w-3 h-3" />
                                </a>
                              </div>
                            </div>
                            <textarea 
                              readOnly 
                              value={rec.message} 
                              rows={3} 
                              className="w-full bg-zinc-900 border border-zinc-850 rounded-lg p-2 text-[9px] text-zinc-400 font-mono focus:outline-none"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Interview Prep Panel */}
                {selectedAppPrep && (
                  <div className="backdrop-blur-md bg-zinc-900/60 border border-zinc-800 p-6 rounded-2xl space-y-5">
                    <div className="flex justify-between items-center">
                      <h3 className="text-xs font-bold text-white">Interview Prep Trainer</h3>
                      <button onClick={() => setSelectedAppPrep(null)} className="text-[10px] text-zinc-500 hover:text-zinc-300">Close</button>
                    </div>

                    <div className="space-y-4 max-h-96 overflow-y-auto pr-1">
                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-500 block mb-1">Company Overview</span>
                        <p className="text-xs text-zinc-400 leading-relaxed bg-zinc-950 border border-zinc-850 p-3 rounded-xl">{selectedAppPrep.company_overview}</p>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-500 block mb-1">Technical Preparation Questions</span>
                        <div className="space-y-2">
                          {selectedAppPrep.technical_questions.map((q: string, idx: number) => (
                            <div key={idx} className="p-3 bg-zinc-950 border border-zinc-850 rounded-xl">
                              <p className="text-xs font-semibold text-white">{q}</p>
                              <span className="text-[9px] text-green-500 mt-1 block font-medium">Core technical aligner</span>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-500 block mb-1">Behavioral Prep</span>
                        <div className="space-y-2">
                          {selectedAppPrep.behavioral_questions.map((q: string, idx: number) => (
                            <div key={idx} className="p-3 bg-zinc-950 border border-zinc-850 rounded-xl">
                              <p className="text-xs font-semibold text-white">{q}</p>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] uppercase font-bold tracking-wider text-zinc-500 block mb-1">Weekly Study Plan</span>
                        <pre className="p-3 bg-zinc-950 border border-zinc-850 rounded-xl text-[10px] text-zinc-400 font-mono whitespace-pre-wrap leading-relaxed">{selectedAppPrep.study_plan}</pre>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: SETTINGS */}
          {activeTab === 'settings' && (
            <div className="max-w-2xl space-y-6">
              <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl space-y-4">
                <h3 className="text-sm font-bold text-white mb-2">Agent Settings</h3>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Max Applications Per Day</label>
                    <input 
                      type="number" 
                      defaultValue={50} 
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white" 
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Max Per Company Per Day</label>
                    <input 
                      type="number" 
                      defaultValue={3} 
                      className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white" 
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-semibold text-zinc-400 mb-1">Gemini API Key</label>
                  <input 
                    type="password" 
                    placeholder="••••••••••••••••" 
                    className="w-full bg-zinc-950 border border-zinc-850 rounded-xl px-3 py-2 text-xs text-white" 
                  />
                  <span className="text-[9px] text-zinc-500 mt-1 block">Used for deep semantic parsing and automated tailoring logic.</span>
                </div>
              </div>

              {/* Future SaaS Premium Plans mockup */}
              <div className="backdrop-blur-md bg-zinc-900/40 border border-zinc-800 p-6 rounded-2xl space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-purple-500" />
                  <span>Premium SaaS Upgrades</span>
                </h3>
                <p className="text-xs text-zinc-400">Upgrade to unlock advanced AI recruiting options.</p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 bg-zinc-950 border border-zinc-850 rounded-xl space-y-2">
                    <h4 className="text-xs font-bold text-white">LinkedIn Profile Optimizer</h4>
                    <p className="text-[10px] text-zinc-500">Scan and align your LinkedIn headlines, bio, and achievements with recruiters search queries.</p>
                    <span className="text-[9px] text-purple-400 font-bold block">Phase 4 Roadmap</span>
                  </div>

                  <div className="p-4 bg-zinc-950 border border-zinc-850 rounded-xl space-y-2">
                    <h4 className="text-xs font-bold text-white">Alumni Referral Finder</h4>
                    <p className="text-[10px] text-zinc-500">Auto-discover alumni at target companies and generate personalized referral request drafts.</p>
                    <span className="text-[9px] text-purple-400 font-bold block">Phase 4 Roadmap</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
