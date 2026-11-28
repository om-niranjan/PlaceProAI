import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import logo from '../../assets/logo.png'; 
import { 
  PlusCircle, Layout, Briefcase,
  Users, Settings, LogOut,
  User, Loader2, IndianRupee, MapPin, GraduationCap,
  Building, Globe, TrendingUp, Trash2, Edit3
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Firebase & Visualization
import { auth } from '../../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { api, downloadFile } from '../../services/api';

const DEFAULT_APPLICANT_FILTERS = { search: '', status: 'all', eligibility: 'all', sort: 'score' };
const APPLICANTS_PER_PAGE = 10;
const splitList = value => value.split(',').map(item => item.trim()).filter(Boolean);

const RecruiterDashboard = () => {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState('Overview');
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [myJobs, setMyJobs] = useState([]);
  const [editingJobId, setEditingJobId] = useState(null); // Track if we are updating
  const [applicants, setApplicants] = useState([]);
  const [applicantFilters, setApplicantFilters] = useState(DEFAULT_APPLICANT_FILTERS);
  const [applicantFilterDraft, setApplicantFilterDraft] = useState(DEFAULT_APPLICANT_FILTERS);
  const [applicantPage, setApplicantPage] = useState(1);
  const [applicantTotal, setApplicantTotal] = useState(0);
  const [applicantsLoading, setApplicantsLoading] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [profileDraft, setProfileDraft] = useState({ company: '', companyWebsite: '', phone: '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState('');
  const [interviewTimes, setInterviewTimes] = useState({});
  const [rankingWeights, setRankingWeights] = useState({ requiredSkills: 40, preferredSkills: 20, cgpa: 20, experience: 10, evidence: 10 });
  
  const [userProfile, setUserProfile] = useState({ 
    name: "Recruiter", 
    email: "", 
    photo: null, 
    company: '',
    website: '',
    phone: ''
  });

  const [formData, setFormData] = useState({
    title: '', company: '', location: '', package: '', minCgpa: '', requiredSkills: '', preferredSkills: '', branches: '', graduationYears: '', maxBacklogs: '', minExperience: '', certifications: '', description: '', companyWebsite: ''
  });

  const applicantPages = Math.max(1, Math.ceil(applicantTotal / APPLICANTS_PER_PAGE));
  const visibleApplicants = applicants;

  const fetchApplicants = useCallback(async ({ filters = DEFAULT_APPLICANT_FILTERS, page = 1 } = {}) => {
    setApplicantsLoading(true);
    try {
      const params = new URLSearchParams({ page: String(page), limit: String(APPLICANTS_PER_PAGE), sort: filters.sort });
      if (filters.search.trim()) params.set('search', filters.search.trim());
      if (filters.status !== 'all') params.set('status', filters.status);
      if (filters.eligibility !== 'all') params.set('eligibility', filters.eligibility);
      const result = await api(`/recruiter/candidates?${params}`);
      setApplicants(result.candidates.map(candidate => ({ ...candidate, _id: candidate.applicationId })));
      setApplicantTotal(result.total);
      setApplicantPage(result.page);
      setFeedback('');
    }
    catch (error) { setFeedback(error.message); }
    finally { setApplicantsLoading(false); }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setUserProfile(prev => ({
          ...prev,
          name: user.displayName || "Hiring Manager",
          email: user.email,
          photo: user.photoURL
        }));
        try {
          const profile = await api('/me');
          const companyProfile = { company: profile.profile?.company || '', companyWebsite: profile.profile?.companyWebsite || '', phone: profile.profile?.phone || '' };
          setUserProfile(prev => ({ ...prev, name: profile.name || user.displayName || 'Hiring Manager', email: profile.email || user.email, company: companyProfile.company, website: companyProfile.companyWebsite, phone: companyProfile.phone }));
          setProfileDraft(companyProfile);
          await fetchMyJobs();
          await fetchApplicants();
        } catch (error) { setFeedback(error.message); }
        finally { setLoading(false); }
      } else {
        navigate('/login');
      }
    });
    return () => unsubscribe();
  }, [fetchApplicants, navigate]);

  async function fetchMyJobs() {
    const jobs = await api('/jobs/mine');
    setMyJobs(jobs.map(job => ({ ...job, id: job._id, companyName: job.company, package: job.salary || '' })));
  }

  // --- FEATURE: POST OR UPDATE JOB ---
  const handleSubmit = async (e) => {
    e.preventDefault();
    setPosting(true);
    setFeedback('');
    try {
      if (Object.values(rankingWeights).reduce((sum, value) => sum + Number(value), 0) !== 100) throw new Error('Ranking weights must add up to 100%.');
      const payload = {
        title: formData.title.trim(), location: formData.location.trim(), salary: formData.package.trim(),
        minCgpa: formData.minCgpa ? Number(formData.minCgpa) : undefined,
        requiredSkills: formData.requiredSkills.split(',').map(skill => skill.trim()).filter(Boolean),
        preferredSkills: splitList(formData.preferredSkills),
        branches: splitList(formData.branches),
        graduationYears: splitList(formData.graduationYears).map(Number),
        maxBacklogs: formData.maxBacklogs === '' ? undefined : Number(formData.maxBacklogs),
        minExperience: formData.minExperience === '' ? undefined : Number(formData.minExperience),
        certifications: splitList(formData.certifications),
        description: formData.description.trim(), companyWebsite: formData.companyWebsite.trim() || userProfile.website, company: formData.company.trim() || userProfile.company,
        rankingWeights: Object.fromEntries(Object.entries(rankingWeights).map(([key,value]) => [key,Number(value)])),
      };
      if (editingJobId) {
        await api(`/jobs/${editingJobId}`, { method: 'PATCH', body: payload });
        setFeedback('Job updated successfully.');
      } else {
        await api('/jobs', { method: 'POST', body: payload });
        setFeedback('Job published successfully.');
      }
      
      setEditingJobId(null);
      setFormData({ title: '', company: '', location: '', package: '', minCgpa: '', requiredSkills: '', preferredSkills: '', branches: '', graduationYears: '', maxBacklogs: '', minExperience: '', certifications: '', description: '', companyWebsite: '' });
      setRankingWeights({ requiredSkills: 40, preferredSkills: 20, cgpa: 20, experience: 10, evidence: 10 });
      await fetchMyJobs();
      setActiveView('Listings');
    } catch (error) {
      setFeedback(error.message);
    } finally {
      setPosting(false);
    }
  };

  // --- FEATURE: DELETE JOB ---
  const handleDeleteJob = async (jobId) => {
    if (window.confirm("Are you sure you want to delete this job?")) {
      try { await api(`/jobs/${jobId}`, { method: 'DELETE' }); await fetchMyJobs(); }
      catch (error) { setFeedback(error.message); }
    }
  };

  const updateApplicantStatus = async (applicationId, status) => {
    try { await api(`/applications/${applicationId}/status`, { method: 'PATCH', body: { status } }); await fetchApplicants({ filters: applicantFilters, page: applicantPage }); setFeedback(`Application moved to ${status}.`); }
    catch (error) { setFeedback(error.message); }
  };

  const scheduleInterview = async (applicationId) => {
    const scheduledAt = interviewTimes[applicationId];
    if (!scheduledAt) { setFeedback('Choose a date and time before scheduling.'); return; }
    try { await api(`/applications/${applicationId}/interview`, { method: 'POST', body: { scheduledAt: new Date(scheduledAt).toISOString() } }); await fetchApplicants({ filters: applicantFilters, page: applicantPage }); setFeedback('Interview scheduled and student notified.'); }
    catch (error) { setFeedback(error.message); }
  };

  // --- FEATURE: EDIT JOB (SETUP) ---
  const handleEditSetup = (job) => {
    setEditingJobId(job.id);
    setFormData({
      title: job.title,
      company: job.company,
      location: job.location,
      package: job.package,
      minCgpa: job.minCgpa,
      requiredSkills: (job.requiredSkills || []).join(', '),
      preferredSkills: (job.preferredSkills || []).join(', '),
      branches: (job.branches || []).join(', '),
      graduationYears: (job.graduationYears || []).join(', '),
      maxBacklogs: job.maxBacklogs ?? '',
      minExperience: job.minExperience ?? '',
      certifications: (job.certifications || []).join(', '),
      description: job.description,
      companyWebsite: job.companyWebsite || ''
    });
    setRankingWeights(job.rankingWeights || { requiredSkills: 40, preferredSkills: 20, cgpa: 20, experience: 10, evidence: 10 });
    setActiveView('PostJob');
  };

  const handleLogout = async () => {
    const confirmLogout = window.confirm("Are you sure you want to log out of RecruitX?");
    if (confirmLogout) {
      await signOut(auth);
      navigate('/login');
    }
  };

  const saveCompanyProfile = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileFeedback('');
    try {
      const result = await api('/me', { method: 'PATCH', body: { profile: profileDraft } });
      const companyProfile = { company: result.profile?.company || '', companyWebsite: result.profile?.companyWebsite || '', phone: result.profile?.phone || '' };
      setProfileDraft(companyProfile);
      setUserProfile(previous => ({ ...previous, company: companyProfile.company, website: companyProfile.companyWebsite, phone: companyProfile.phone }));
      setProfileFeedback('Company profile saved.');
    } catch (error) {
      setProfileFeedback(error.message);
    } finally {
      setProfileSaving(false);
    }
  };

  if (loading) return <div className="h-screen w-full flex items-center justify-center bg-[#F0EDE5]"><Loader2 className="animate-spin text-[#004643]" size={40} /></div>;

  return (
    <div className="flex flex-col bg-[#F0EDE5] min-h-screen font-sans text-[#004643]">
      
      {/* --- HEADER --- */}
      <nav className="flex justify-between items-center px-8 py-4 bg-[#004643] border-b border-white/10 sticky top-0 z-[100] w-full">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Logo" className="h-10 w-auto" />
          <span className="text-xl font-bold text-[#F0EDE5]">PlacePro <span className="text-[#C87740]">AI</span></span>
        </div>
        <div className="flex items-center gap-4 text-[#F0EDE5]">
          <div className="hidden sm:block text-right">
            <p className="text-xs font-bold">{userProfile.name}</p>
            <p className="text-[10px] text-[#C87740] font-bold uppercase">{userProfile.company}</p>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#C87740] overflow-hidden border-2 border-white/20">
            {userProfile.photo ? <img src={userProfile.photo} className="w-full h-full object-cover" /> : <User size={20} className="m-auto mt-2"/>}
          </div>
        </div>
      </nav>

      <div className="flex flex-1">
        {/* --- SIDEBAR --- */}
        <aside className="w-64 bg-white border-r border-gray-200 hidden lg:flex flex-col p-6">
          <nav className="space-y-2 flex-1">
            <SidebarBtn label="Dashboard" icon={<Layout size={20}/>} active={activeView === 'Overview'} onClick={() => setActiveView('Overview')} />
            <SidebarBtn label={editingJobId ? "Editing Job" : "Post a Job"} icon={<PlusCircle size={20}/>} active={activeView === 'PostJob'} onClick={() => setActiveView('PostJob')} />
            <SidebarBtn label="My Listings" icon={<Briefcase size={20}/>} active={activeView === 'Listings'} onClick={() => setActiveView('Listings')} />
            <SidebarBtn label="Applicants" icon={<Users size={20}/>} active={activeView === 'Applicants'} onClick={() => { setActiveView('Applicants'); fetchApplicants(); }} />
          </nav>
          <div className="pt-6 border-t border-gray-100">
            <SidebarBtn label="Settings" icon={<Settings size={20}/>} active={activeView === 'Settings'} onClick={() => setActiveView('Settings')} />
            <button onClick={handleLogout} className="flex items-center gap-3 px-5 py-3.5 w-full text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all active:scale-95">
              <LogOut size={20}/> <span>Logout</span>
            </button>
          </div>
        </aside>

        {/* --- MAIN CONTENT --- */}
        <main className="flex-1 p-8 overflow-y-auto">
          <AnimatePresence mode="wait">
            
            {/* --- OVERVIEW --- */}
            {activeView === 'Overview' && (
              <motion.div key="overview" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 className="text-2xl font-bold mb-6">Hiring Overview</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                  <StatCard label="Active Roles" val={myJobs.length} icon={Briefcase} color="text-blue-600" />
                  <StatCard label="Applications" val={applicants.length} icon={Users} color="text-orange-600" />
                  <StatCard label="Shortlisted" val={applicants.filter(a => a.status === 'shortlisted').length} icon={TrendingUp} color="text-green-600" />
                </div>
                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
                  <div className="flex justify-between items-center mb-8">
                    <h3 className="text-xl font-bold">Applicant Flow Trend</h3>
                  </div>
                  <div className="h-[250px] w-full flex items-center justify-center text-sm text-gray-400">Application activity will appear here as dated application records accumulate.</div>
                </div>
              </motion.div>
            )}

            {activeView === 'Applicants' && (
              <motion.div key="applicants" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 className="text-2xl font-bold mb-6">Applications for your roles</h2>
                <form onSubmit={event => { event.preventDefault(); setApplicantFilters(applicantFilterDraft); void fetchApplicants({ filters: applicantFilterDraft, page: 1 }); }} className="mb-5 grid gap-3 rounded-2xl bg-white p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-4">
                  <label className="text-xs font-bold text-gray-600">Search candidates<input value={applicantFilterDraft.search} onChange={event => setApplicantFilterDraft(filters => ({ ...filters, search: event.target.value }))} placeholder="Name, email, role, skill" className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                  <label className="text-xs font-bold text-gray-600">Application status<select value={applicantFilterDraft.status} onChange={event => setApplicantFilterDraft(filters => ({ ...filters, status: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 bg-white p-3 text-sm font-normal"><option value="all">All statuses</option>{['applied', 'screening', 'eligible', 'shortlisted', 'interview', 'selected', 'rejected'].map(status => <option key={status} value={status}>{status}</option>)}</select></label>
                  <label className="text-xs font-bold text-gray-600">Eligibility<select value={applicantFilterDraft.eligibility} onChange={event => setApplicantFilterDraft(filters => ({ ...filters, eligibility: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 bg-white p-3 text-sm font-normal"><option value="all">All eligibility results</option><option value="eligible">Eligible</option><option value="not_eligible">Not eligible</option><option value="pending_verification">Pending verification</option></select></label>
                  <label className="text-xs font-bold text-gray-600">Sort by<select value={applicantFilterDraft.sort} onChange={event => setApplicantFilterDraft(filters => ({ ...filters, sort: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 bg-white p-3 text-sm font-normal"><option value="score">Highest match score</option><option value="name">Candidate name</option><option value="newest">Newest application</option></select></label>
                  <button disabled={applicantsLoading} className="rounded-xl bg-[#004643] px-4 py-3 text-sm font-bold text-white disabled:opacity-50 sm:col-span-2 xl:col-span-4">{applicantsLoading ? 'Loading candidates…' : 'Apply filters'}</button>
                </form>
                {applicantsLoading && <p role="status" className="mb-3 text-sm text-gray-500">Loading screened candidates…</p>}
                <div className="grid gap-4">
                  {visibleApplicants.length ? visibleApplicants.map(application => (
                    <article key={application._id} className="bg-white p-6 rounded-3xl border border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div><h3 className="font-bold">{application.rank ? `#${application.rank} · ` : ''}{application.student?.name || 'Student'}</h3><p className="text-sm text-gray-500">{application.student?.email} · {application.job?.title} · {application.status}</p><p className="mt-1 text-xs text-gray-500">Eligibility: {application.eligibility?.status?.replace('_',' ') || 'unknown'}{application.ranking ? ` · Ranking score ${application.ranking.score}/100` : ' · Not ranked (pending eligibility or resume)'}</p>{application.match && <p className="mt-1 text-xs text-gray-500">Matched skills: {application.match.matchedSkills.join(', ') || 'None'} · Missing: {application.match.missingRequiredSkills.join(', ') || 'None'}</p>}</div>
                      <div className="flex flex-wrap items-center gap-2"><button onClick={() => downloadFile(`/applications/${application._id}/resume`).catch(error => setFeedback(error.message))} className="px-3 py-2 rounded-xl bg-[#004643] text-xs font-bold text-white">Resume</button>{['screening', 'shortlisted', 'selected', 'rejected'].map(status => <button key={status} onClick={() => updateApplicantStatus(application._id, status)} className="px-3 py-2 rounded-xl bg-[#004643]/5 text-xs font-bold capitalize hover:bg-[#C87740]/20">{status}</button>)}<input aria-label="Interview date and time" type="datetime-local" value={interviewTimes[application._id] || ''} onChange={event => setInterviewTimes(prev => ({ ...prev, [application._id]: event.target.value }))} className="rounded-xl border border-gray-200 p-2 text-xs"/><button onClick={() => scheduleInterview(application._id)} className="px-3 py-2 rounded-xl bg-[#C87740] text-xs font-bold text-white">Schedule</button></div>
                    </article>
                  )) : <div className="text-center py-16 bg-white rounded-3xl text-gray-400">{applicantTotal === 0 && (applicantFilters.search || applicantFilters.status !== 'all' || applicantFilters.eligibility !== 'all') ? 'No applications match the selected filters.' : 'No applications have been submitted to your jobs yet.'}</div>}
                </div>
                <div className="mt-5 flex items-center justify-between rounded-2xl bg-white p-4"><span className="text-xs text-gray-500">{applicantTotal} matching applications · Page {applicantPage} of {applicantPages}</span><div className="flex gap-2"><button disabled={applicantPage<=1 || applicantsLoading} onClick={() => void fetchApplicants({ page: applicantPage - 1 })} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button><button disabled={applicantPage>=applicantPages || applicantsLoading} onClick={() => void fetchApplicants({ page: applicantPage + 1 })} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button></div></div>
              </motion.div>
            )}

            {/* --- MY LISTINGS (With Edit/Delete) --- */}
            {activeView === 'Listings' && (
              <motion.div key="listings" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="flex justify-between items-center mb-6">
                   <h2 className="text-2xl font-bold">Your Active Postings</h2>
                   <button onClick={() => { setEditingJobId(null); setActiveView('PostJob'); }} className="text-[#C87740] font-bold text-sm">+ Add Another</button>
                </div>
                <div className="grid gap-4">
                  {myJobs.length > 0 ? myJobs.map(job => {
                    const logoUrl = job.companyWebsite ? `https://www.google.com/s2/favicons?domain=${job.companyWebsite}&sz=128` : null;
                    return (
                    <div key={job.id} className="bg-white p-6 rounded-3xl border border-gray-100 flex justify-between items-center shadow-sm">
                      <div className="flex items-center gap-4">
                        <div className="w-12 h-12 bg-[#004643] text-[#F0EDE5] rounded-2xl flex items-center justify-center font-bold overflow-hidden shadow-lg p-2 bg-white">
                          {logoUrl ? <img src={logoUrl} className="w-full h-full object-contain" /> : job.title.charAt(0)}
                        </div>
                        <div>
                          <h4 className="font-bold text-lg">{job.title}</h4>
                          <p className="text-sm text-gray-400">{job.location} • {job.package}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <button onClick={() => handleEditSetup(job)} className="p-2 text-blue-500 hover:bg-blue-50 rounded-xl transition-all"><Edit3 size={18}/></button>
                        <button onClick={() => handleDeleteJob(job.id)} className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all"><Trash2 size={18}/></button>
                      </div>
                    </div>
                  )}) : <div className="text-center py-20 bg-white rounded-3xl border-2 border-dashed border-gray-200 text-gray-400">No jobs posted yet.</div>}
                </div>
              </motion.div>
            )}

            {/* --- SETTINGS --- */}
            {activeView === 'Settings' && (
              <motion.div key="settings" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 className="text-2xl font-bold mb-6">Business Profile</h2>
                <div className="bg-white p-10 rounded-[3rem] border border-gray-100 max-w-4xl shadow-sm">
                   <form onSubmit={saveCompanyProfile} className="grid gap-6 md:grid-cols-2">
                     <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Company name<input required maxLength="160" value={profileDraft.company} onChange={event => setProfileDraft(previous => ({ ...previous, company: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium normal-case text-[#004643]" /></label>
                     <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Company website<input type="url" maxLength="240" placeholder="https://company.example" value={profileDraft.companyWebsite} onChange={event => setProfileDraft(previous => ({ ...previous, companyWebsite: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium normal-case text-[#004643]" /></label>
                     <label className="text-xs font-bold uppercase tracking-wider text-gray-500">Contact phone<input type="tel" maxLength="80" value={profileDraft.phone} onChange={event => setProfileDraft(previous => ({ ...previous, phone: event.target.value }))} className="mt-2 w-full rounded-xl border border-gray-200 px-4 py-3 text-sm font-medium normal-case text-[#004643]" /></label>
                     <div className="flex flex-col items-start justify-end gap-3"><p className="text-xs text-gray-500">Account email: {userProfile.email}</p><button disabled={profileSaving} className="rounded-xl bg-[#004643] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{profileSaving ? 'Saving…' : 'Save company profile'}</button></div>
                     {profileFeedback && <p role="status" className="text-sm text-[#004643] md:col-span-2">{profileFeedback}</p>}
                   </form>
                </div>
              </motion.div>
            )}

            {/* --- POST/EDIT JOB FORM --- */}
            {activeView === 'PostJob' && (
               <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                  <div className="max-w-4xl bg-white p-10 rounded-[3rem] shadow-sm border border-gray-100">
                    <h2 className="text-2xl font-bold mb-10">{editingJobId ? "Edit Job Posting" : "Create Job Posting"}</h2>
                    <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-8">
                      <FormInput label="Job Title" value={formData.title} placeholder="e.g. Frontend Developer" icon={<Briefcase size={16}/>} onChange={(e) => setFormData({...formData, title: e.target.value})} />
                      <FormInput label="Company Name" value={formData.company} placeholder={userProfile.company} icon={<Building size={16}/>} onChange={(e) => setFormData({...formData, company: e.target.value})} />
                      <FormInput label="Location" value={formData.location} placeholder="e.g. Remote / Bangalore" icon={<MapPin size={16}/>} onChange={(e) => setFormData({...formData, location: e.target.value})} />
                      <FormInput label="Annual Package" value={formData.package} placeholder="e.g. 12 LPA" icon={<IndianRupee size={16}/>} onChange={(e) => setFormData({...formData, package: e.target.value})} />
                      <FormInput type="number" min="0" max="10" step="0.01" label="Minimum CGPA" value={formData.minCgpa} placeholder="e.g. 8.0" icon={<GraduationCap size={16}/>} required={false} onChange={(e) => setFormData({...formData, minCgpa: e.target.value})} />
                      <FormInput label="Eligible branches · comma separated" value={formData.branches} placeholder="CSE, IT, ECE" icon={<GraduationCap size={16}/>} required={false} onChange={(e) => setFormData({...formData, branches: e.target.value})} />
                      <FormInput label="Graduation years · comma separated" value={formData.graduationYears} placeholder="2026, 2027" icon={<GraduationCap size={16}/>} required={false} onChange={(e) => setFormData({...formData, graduationYears: e.target.value})} />
                      <FormInput type="number" min="0" max="100" step="1" label="Maximum active backlogs" value={formData.maxBacklogs} placeholder="0" icon={<GraduationCap size={16}/>} required={false} onChange={(e) => setFormData({...formData, maxBacklogs: e.target.value})} />
                      <FormInput type="number" min="0" max="80" step="0.5" label="Minimum relevant experience · years" value={formData.minExperience} placeholder="1" icon={<Briefcase size={16}/>} required={false} onChange={(e) => setFormData({...formData, minExperience: e.target.value})} />
                      <FormInput label="Company Website" value={formData.companyWebsite} placeholder="e.g. apple.com" icon={<Globe size={16}/>} onChange={(e) => setFormData({...formData, companyWebsite: e.target.value})} />
                      <div className="md:col-span-2">
                        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Required Skills</label>
                        <input type="text" value={formData.requiredSkills} className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-[#C87740]" placeholder="React, Firebase..." onChange={(e) => setFormData({...formData, requiredSkills: e.target.value})} />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Preferred Skills</label>
                        <input type="text" value={formData.preferredSkills} className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-[#C87740]" placeholder="Docker, AWS..." onChange={(e) => setFormData({...formData, preferredSkills: e.target.value})} />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Required Certifications</label>
                        <input type="text" value={formData.certifications} className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-[#C87740]" placeholder="AWS Cloud Practitioner..." onChange={(e) => setFormData({...formData, certifications: e.target.value})} />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Job Description</label>
                        <textarea rows="4" value={formData.description} className="w-full bg-gray-50 border border-gray-100 rounded-2xl p-4 outline-none focus:ring-2 focus:ring-[#C87740]" placeholder="Details..." onChange={(e) => setFormData({...formData, description: e.target.value})} />
                      </div>
                      <fieldset className="md:col-span-2 rounded-2xl border border-gray-100 p-5"><legend className="px-2 text-xs font-bold uppercase tracking-wider text-gray-500">Candidate ranking weights · total must equal 100%</legend><div className="grid grid-cols-2 gap-3 sm:grid-cols-5">{Object.entries(rankingWeights).map(([key,value])=><label key={key} className="text-[10px] font-bold capitalize text-gray-500">{key.replace(/([A-Z])/g,' $1')}<input type="number" min="0" max="100" value={value} onChange={event=>setRankingWeights({...rankingWeights,[key]:Number(event.target.value)})} className="mt-1 w-full rounded-xl border border-gray-200 p-2 text-sm text-[#004643]"/></label>)}</div><p className={`mt-3 text-xs font-bold ${Object.values(rankingWeights).reduce((sum,value)=>sum+Number(value),0)===100?'text-emerald-700':'text-amber-700'}`}>Current total: {Object.values(rankingWeights).reduce((sum,value)=>sum+Number(value),0)}%</p></fieldset>
                      <button disabled={posting} type="submit" className="md:col-span-2 bg-[#C87740] text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg">
                        {posting ? <Loader2 className="animate-spin" size={20}/> : (editingJobId ? "Update Job" : "Publish Requirement")}
                      </button>
                    </form>
                    {feedback && <p role="status" className="mt-5 text-sm text-[#004643]">{feedback}</p>}
                  </div>
               </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

// --- HELPERS ---
const SidebarBtn = ({ icon, label, active, onClick }) => (
  <button onClick={onClick} className={`flex items-center gap-3 px-5 py-3.5 w-full rounded-2xl font-bold text-sm transition-all ${active ? 'bg-[#004643] text-white shadow-md shadow-[#004643]/20' : 'text-gray-400 hover:bg-gray-50'}`}>
    {icon} {label}
  </button>
);

const FormInput = ({ label, placeholder, icon, onChange, value, val, disabled, required = true, type = 'text', min, max, step }) => (
  <div>
    <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">{label}</label>
    <div className="relative">
      <div className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-300">{icon}</div>
      <input type={type} min={min} max={max} step={step} disabled={disabled} required={!disabled && required} onChange={onChange} value={value ?? val ?? ""} placeholder={placeholder} className="w-full bg-gray-50 border border-gray-100 rounded-2xl py-3.5 pl-12 pr-4 outline-none focus:ring-2 focus:ring-[#C87740] font-medium text-sm disabled:opacity-60" />
    </div>
  </div>
);

const StatCard = ({ label, val, icon: Icon, color }) => (
  <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
    <div className={`p-4 rounded-2xl bg-gray-50 ${color}`}><Icon size={24} /></div>
    <div><p className="text-xs text-gray-400 font-bold uppercase">{label}</p><h4 className="text-xl font-black">{val}</h4></div>
  </div>
);

export default RecruiterDashboard;
