import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';
import { 
  User, Briefcase, FileCheck, Bell, Search, Layout, 
  Settings, LogOut, FileUp, Cpu, Calendar,
  Star, Loader2
} from 'lucide-react';

// Assets & Firebase
import logo from '../../assets/logo.png'; 
import { auth } from '../../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { api } from '../../services/api';

const StudentDashboard = () => {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState('Overview');
  const [loading, setLoading] = useState(true);
  const [jobs, setJobs] = useState([]);
  const [applications, setApplications] = useState([]);
  const [interviews, setInterviews] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [opportunitySearch, setOpportunitySearch] = useState('');
  const [dataError, setDataError] = useState('');
  const [profileDraft, setProfileDraft] = useState({ name: '', phone: '', college: '', department: '', branch: '', semester: '', cgpa: '', backlogs: '', graduationYear: '' });
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileFeedback, setProfileFeedback] = useState('');

  const [userProfile, setUserProfile] = useState({
    name: "Student",
    email: "",
    photo: null,
    batch: ""
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          const [profile, availableJobs, myApplications, myNotifications, currentAnnouncements] = await Promise.all([
            api('/me'), api('/jobs'), api('/applications'), api('/notifications'), api('/announcements'),
          ]);
          setUserProfile({
            name: profile.name || currentUser.displayName || 'Student User',
            email: profile.email || currentUser.email || '',
            photo: currentUser.photoURL,
            batch: profile.profile?.graduationYear ? `${profile.profile.graduationYear} Graduating` : 'Graduation year not set',
          });
          const academics = profile.profile?.academics || {};
          setProfileDraft({
            name: profile.name || currentUser.displayName || '',
            phone: profile.profile?.phone || '',
            college: profile.profile?.college || '',
            department: profile.profile?.department || '',
            branch: academics.branch || profile.profile?.branch || '',
            semester: academics.semester ?? '',
            cgpa: academics.cgpa ?? '',
            backlogs: academics.backlogs ?? '',
            graduationYear: academics.graduationYear ?? profile.profile?.graduationYear ?? '',
          });
          setJobs(availableJobs);
          setApplications(myApplications);
          setNotifications(myNotifications);
          setAnnouncements(currentAnnouncements);
        } catch (err) {
          console.error("Student dashboard API request failed:", err);
          setDataError(err.message);
          setUserProfile({
            name: currentUser.displayName || 'Student User',
            email: currentUser.email || '',
            photo: currentUser.photoURL,
          });
        }
        setLoading(false);
      } else {
        navigate('/login');
      }
    });

    return () => unsubscribe();
  }, [navigate]);
  
  // ... rest of your component

const handleLogout = async () => {
  // Show the confirmation dialog
  const confirmLogout = window.confirm("Are you sure you want to log out of RecruitX?");

  if (confirmLogout) {
    try {
      await signOut(auth);
      navigate('/login');
    } catch (error) {
      console.error("Error during logout:", error);
      alert("Something went wrong. Please try again.");
    }
  }
  // If they click 'Cancel', nothing happens and they stay on the dashboard
};

  const markNotificationRead = async (notification) => {
    try { const updated = await api(`/notifications/${notification._id}/read`, { method: 'PATCH', body: {} }); setNotifications(current => current.map(item => item._id === updated._id ? updated : item)); }
    catch (error) { setDataError(error.message); }
  };

  const saveStudentProfile = async (event) => {
    event.preventDefault();
    setProfileSaving(true);
    setProfileFeedback('');
    setDataError('');
    try {
      const { name, ...profile } = profileDraft;
      for (const key of ['semester', 'cgpa', 'backlogs', 'graduationYear']) profile[key] = profile[key] === '' ? null : Number(profile[key]);
      const result = await api('/me', { method: 'PATCH', body: { name, profile } });
      const academics = result.profile?.academics || {};
      setProfileDraft(current => ({ ...current, name: result.name, branch: academics.branch || '', semester: academics.semester ?? '', cgpa: academics.cgpa ?? '', backlogs: academics.backlogs ?? '', graduationYear: academics.graduationYear ?? '' }));
      setUserProfile(current => ({ ...current, name: result.name, batch: academics.graduationYear ? `${academics.graduationYear} Graduating` : 'Graduation year not set' }));
      setProfileFeedback('Your profile and academic details were saved.');
    } catch (error) {
      setProfileFeedback(error.message);
    } finally {
      setProfileSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-[#F0EDE5]">
        <Loader2 className="animate-spin text-[#004643]" size={40} />
      </div>
    );
  }

  const stats = [
    { label: "Applied Jobs", val: applications.length, icon: Briefcase, color: "text-[#004643]", bg: "bg-[#004643]/10" },
    { label: "Shortlisted", val: applications.filter(application => application.status === 'shortlisted').length, icon: FileCheck, color: "text-[#C87740]", bg: "bg-[#C87740]/10" },
    { label: "AI Match Rate", val: "—", icon: Star, color: "text-[#004643]", bg: "bg-[#004643]/10" }
  ];
  const featuredJobs = jobs.filter(job => `${job.title} ${job.company} ${(job.requiredSkills || []).join(' ')}`.toLowerCase().includes(opportunitySearch.toLowerCase())).slice(0, 3);
  const savedProfile = profileDraft;
  const profileCompletionFields = [savedProfile.name, savedProfile.phone, savedProfile.college, savedProfile.department, savedProfile.branch, savedProfile.cgpa, savedProfile.graduationYear];
  const profileCompletion = Math.round(profileCompletionFields.filter(value => value !== '' && value !== null && value !== undefined).length / profileCompletionFields.length * 100);

  return (
    <div className="flex flex-col bg-[#F0EDE5] min-h-screen font-sans text-[#004643]">
      
      {/* --- HEADER --- */}
      <nav className="flex justify-between items-center px-8 py-4 bg-[#004643] border-b border-white/10 sticky top-0 z-[100] w-full">
        <Link to="/" className="flex items-center gap-3">
          <img src={logo} alt="PlacePro AI Logo" className="h-10 w-auto" />
          <span className="text-xl font-black text-[#F0EDE5] tracking-tighter uppercase">
            PlacePro <span className="text-[#C87740]">AI</span>
          </span>
        </Link>

        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 bg-white/5 border border-white/10 py-1.5 pl-4 pr-1.5 rounded-2xl backdrop-blur-md">
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[10px] font-black text-[#F0EDE5] uppercase tracking-widest">{userProfile.name}</span>
              <span className="text-[8px] font-bold text-[#C87740] uppercase tracking-tighter mt-1">Student Dashboard</span>
            </div>
            <div className="w-10 h-10 rounded-xl bg-[#C87740] overflow-hidden border-2 border-white/20 shadow-lg">
              {userProfile.photo ? (
                <img src={userProfile.photo} alt="User" className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-white"><User size={20}/></div>
              )}
            </div>
          </div>
        </div>
      </nav>

      <div className="flex flex-1">
        {/* --- SIDEBAR --- */}
        <aside className="w-64 bg-white border-r border-[#004643]/5 hidden lg:flex flex-col p-6 sticky top-[73px] h-[calc(100vh-73px)]">
          <nav className="space-y-1 flex-1">
            <button onClick={() => setActiveView('Overview')} className="w-full text-left">
              <SidebarLink label="Overview" icon={<Layout size={20}/>} active={activeView === 'Overview'} />
            </button>
            <Link to="/jobs" className="w-full text-left">
              <SidebarLink label="Job Board" icon={<Briefcase size={20}/>} />
            </Link>
            <Link to="/dashboard/student/upload" className="w-full text-left">
              <SidebarLink label="Resume Hub" icon={<FileUp size={20}/>} />
            </Link>
            <button onClick={() => setActiveView('Applications')} className="w-full text-left">
              <SidebarLink label="Applications" icon={<Briefcase size={20}/>} active={activeView === 'Applications'} />
            </button>
            <button onClick={async () => { setActiveView('Schedules'); try { setInterviews(await api('/interviews')); } catch (error) { setDataError(error.message); } }} className="w-full text-left">
              <SidebarLink label="Schedules" icon={<Calendar size={20}/>} active={activeView === 'Schedules'} />
            </button>
          </nav>
          <div className="mt-auto pt-6 border-t border-[#004643]/5">
            <button onClick={() => setActiveView('Settings')} className="w-full text-left">
              <SidebarLink label="Settings" icon={<Settings size={20}/>} active={activeView === 'Settings'} />
            </button>
            <button 
  onClick={handleLogout} 
  className="flex items-center gap-3 px-5 py-3.5 w-full text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all active:scale-95"
>
  <LogOut size={20}/> 
  <span>Logout</span>
</button>
          </div>
        </aside>

        {/* --- MAIN CONTENT --- */}
        <main className="flex-1 p-6 lg:p-10 overflow-y-auto">
          <AnimatePresence mode="wait">
            
            {activeView === 'Overview' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <header className="flex flex-col md:flex-row md:items-center justify-between mb-10 gap-4">
                  <div>
                    <h2 className="text-3xl font-black tracking-tight uppercase">Portal Overview</h2>
                    <p className="text-[#004643]/60 font-bold uppercase text-[10px] tracking-widest">
                      Welcome back, {userProfile.name.split(' ')[0]}
                    </p>
                  </div>
                  
                  <div className="flex gap-3">
                    <div className="relative">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-[#004643]/40" size={16} />
                      <input value={opportunitySearch} onChange={event => setOpportunitySearch(event.target.value)} className="bg-white border border-[#004643]/10 rounded-2xl pl-10 pr-4 py-2.5 text-sm outline-none w-64 shadow-sm" placeholder="Search opportunities..." aria-label="Search open jobs" />
                    </div>
                    <button onClick={() => setShowNotifications(value => !value)} aria-label="Toggle notifications" aria-expanded={showNotifications} className="bg-white p-2.5 rounded-2xl border border-[#004643]/10 text-[#004643] relative shadow-sm">
                      <Bell size={20} />
                      {notifications.some(item => !item.readAt) && <span className="absolute top-2 right-2.5 w-2 h-2 bg-[#C87740] rounded-full"></span>}
                    </button>
                    {showNotifications && <div className="absolute right-8 top-20 z-50 w-80 max-h-96 overflow-y-auto rounded-2xl border border-gray-100 bg-white p-4 shadow-xl">{notifications.length ? notifications.map(item => <button key={item._id} onClick={() => markNotificationRead(item)} className={`block w-full border-b border-gray-100 py-3 text-left text-xs ${item.readAt ? 'text-gray-500' : 'font-bold text-[#004643]'}`}>{item.message}</button>) : <p className="py-4 text-sm text-gray-500">No notifications yet.</p>}</div>}
                  </div>
                </header>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                  {stats.map((s, i) => (
                    <div key={i} className="bg-white p-6 rounded-[2rem] border-2 border-[#004643]/5 shadow-sm flex items-center gap-5">
                      <div className={`${s.bg} ${s.color} p-4 rounded-2xl`}><s.icon size={24} /></div>
                      <div>
                        <p className="text-[#004643]/40 text-[10px] font-black uppercase tracking-widest">{s.label}</p>
                        <h4 className="text-2xl font-black">{s.val}</h4>
                      </div>
                    </div>
                  ))}
                </div>
                {dataError && <p role="status" className="mb-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">Live dashboard data is unavailable: {dataError}</p>}

                <section className="mb-8 rounded-[2rem] border border-[#004643]/5 bg-white p-6 shadow-sm sm:p-8">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h3 className="text-lg font-black">Saved profile details</h3><p className="mt-1 text-sm text-gray-500">These details are loaded from your account and update after you save your profile.</p></div><button onClick={() => setActiveView('Settings')} className="rounded-xl border border-[#004643]/15 px-4 py-2 text-xs font-bold">Edit profile</button></div>
                  <div className="mb-5 h-2 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full bg-[#C87740] transition-all" style={{ width: `${profileCompletion}%` }} /></div>
                  <p className="mb-4 text-xs font-bold text-gray-500">Profile details added: {profileCompletion}%</p>
                  <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-4">
                    {[['Full name', savedProfile.name], ['Phone', savedProfile.phone], ['College', savedProfile.college], ['Department', savedProfile.department], ['Branch', savedProfile.branch], ['CGPA', savedProfile.cgpa], ['Backlogs', savedProfile.backlogs], ['Graduation year', savedProfile.graduationYear]].map(([label, value]) => <div key={label}><dt className="text-[10px] font-bold uppercase tracking-wider text-gray-400">{label}</dt><dd className="mt-1 text-sm font-semibold text-[#004643]">{value === '' || value === null || value === undefined ? 'Not added' : value}</dd></div>)}
                  </dl>
                </section>

                <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
                  <div className="lg:col-span-2 space-y-8">
                    <section className="bg-white p-8 rounded-[2.5rem] border-2 border-[#004643]/5 shadow-sm">
                      <div className="flex justify-between items-center mb-8">
                        <h3 className="text-xl font-black uppercase tracking-tighter">Open Opportunities</h3>
                        <Link to="/jobs" className="text-[#C87740] text-[10px] font-black uppercase tracking-widest hover:underline">View All</Link>
                      </div>
                      <div className="space-y-4">
                        {featuredJobs.length ? featuredJobs.map((job, i) => (
                          <div key={i} className="group p-6 border border-[#004643]/5 rounded-3xl hover:border-[#C87740]/40 transition-all flex items-center justify-between">
                            <div className="flex gap-4 items-center">
                              <div className="w-14 h-14 bg-[#004643] rounded-2xl flex items-center justify-center text-[#F0EDE5] font-black text-xl">{job.company?.charAt(0) || 'C'}</div>
                              <div>
                                <h4 className="font-black text-lg">{job.title}</h4>
                                <p className="text-[#004643]/50 text-[10px] font-black uppercase tracking-widest">{job.company} • {job.location || 'Location not specified'}</p>
                              </div>
                            </div>
                            <Link to="/jobs" className="bg-[#004643] text-white px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-[0.2em] hover:bg-[#C87740]">Apply</Link>
                          </div>
                        )) : <div className="rounded-2xl bg-[#F0EDE5] p-6 text-sm text-[#004643]/60">No open roles are available right now.</div>}
                      </div>
                    </section>
                  </div>
                  <div className="space-y-8">
                    <section className="bg-[#004643] p-8 rounded-[2.5rem] text-[#F0EDE5] shadow-xl">
                      <Cpu className="text-[#C87740] mb-4" size={32} />
                      <h3 className="text-xl font-black mb-2 uppercase tracking-tight">AI Matching</h3>
                      <p className="text-sm opacity-70 mb-6">Resume to job match scores appear after your resume has been parsed and matched against an open role.</p>
                      <button onClick={() => navigate('/dashboard/student/upload')} className="w-full py-4 bg-[#C87740] text-white rounded-2xl font-black text-[10px] uppercase tracking-[0.2em]">Manage Resume</button>
                    </section>
                    <section className="rounded-[2rem] border border-[#004643]/5 bg-white p-6"><h3 className="font-black uppercase">Placement announcements</h3><div className="mt-4 space-y-3">{announcements.length ? announcements.slice(0,3).map(item=><article key={item._id} className="border-t border-gray-100 pt-3"><h4 className="text-sm font-bold">{item.title}</h4><p className="mt-1 text-xs text-gray-500">{item.message}</p></article>) : <p className="mt-3 text-sm text-gray-500">No placement announcements yet.</p>}</div></section>
                  </div>
                </div>
              </motion.div>
            )}

            {activeView === 'Applications' && <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}><h2 className="mb-6 text-3xl font-black uppercase">Application history</h2><div className="grid gap-4">{applications.length ? applications.map(application => <article key={application._id} className="rounded-3xl border border-[#004643]/5 bg-white p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="text-lg font-black">{application.job?.title || 'Job posting'}</h3><p className="text-xs font-bold uppercase tracking-wider text-gray-500">{application.job?.company || 'Company'}</p></div><span className="rounded-full bg-[#C87740]/10 px-3 py-1 text-xs font-bold capitalize text-[#9a4f1f]">{application.status}</span></div>{application.eligibility?.status && <p className="mt-3 text-sm text-gray-600">Eligibility: {application.eligibility.status.replace('_',' ')}</p>}</article>) : <p className="rounded-2xl bg-white p-8 text-gray-500">You have not applied to a role yet.</p>}</div></motion.div>}

            {activeView === 'Schedules' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}><h2 className="mb-6 text-3xl font-black uppercase">Interview schedule</h2><div className="grid gap-4">{interviews.length ? interviews.map(item => <article key={item._id} className="rounded-3xl bg-white p-6"><h3 className="font-black">{item.job?.title || 'Interview'}</h3><p className="mt-1 text-sm text-gray-500">{item.job?.company}</p><time className="mt-3 block text-sm font-bold text-[#C87740]">{new Date(item.interviewAt).toLocaleString()}</time></article>) : <p className="rounded-2xl bg-white p-8 text-gray-500">No interviews have been scheduled yet.</p>}</div></motion.div>
            )}

            {activeView === 'Settings' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl">
                <h2 className="text-3xl font-black uppercase mb-2">Student Profile</h2>
                <p className="mb-6 text-sm text-gray-500">Academic details are used to explain placement eligibility. You can review and update them at any time.</p>
                <div className="bg-white rounded-[2rem] border border-[#004643]/5 p-6 shadow-sm sm:p-10">
                  <div className="mb-8 flex items-center gap-5 border-b border-gray-100 pb-6">
                    <div className="h-16 w-16 overflow-hidden rounded-2xl bg-[#004643]">{userProfile.photo && <img src={userProfile.photo} alt="Profile" className="h-full w-full object-cover" />}</div>
                    <div><h3 className="text-xl font-black">{userProfile.name}</h3><p className="text-sm text-gray-500">{userProfile.email}</p></div>
                  </div>
                  <form onSubmit={saveStudentProfile} className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs font-bold text-gray-600">Full name<input required maxLength="120" value={profileDraft.name} onChange={event => setProfileDraft(current => ({ ...current, name: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">Email<input disabled value={userProfile.email} className="mt-1 w-full rounded-xl border border-gray-200 bg-gray-50 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">Phone<input type="tel" maxLength="80" value={profileDraft.phone} onChange={event => setProfileDraft(current => ({ ...current, phone: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">College / university<input maxLength="160" value={profileDraft.college} onChange={event => setProfileDraft(current => ({ ...current, college: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">Department<input maxLength="80" value={profileDraft.department} onChange={event => setProfileDraft(current => ({ ...current, department: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">Branch<input maxLength="80" value={profileDraft.branch} onChange={event => setProfileDraft(current => ({ ...current, branch: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">Semester<input type="number" min="1" max="20" step="1" value={profileDraft.semester} onChange={event => setProfileDraft(current => ({ ...current, semester: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">CGPA<input type="number" min="0" max="10" step="0.01" value={profileDraft.cgpa} onChange={event => setProfileDraft(current => ({ ...current, cgpa: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">Active backlogs<input type="number" min="0" max="100" step="1" value={profileDraft.backlogs} onChange={event => setProfileDraft(current => ({ ...current, backlogs: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <label className="text-xs font-bold text-gray-600">Graduation year<input type="number" min="2000" max="2100" step="1" value={profileDraft.graduationYear} onChange={event => setProfileDraft(current => ({ ...current, graduationYear: event.target.value }))} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal" /></label>
                    <div className="sm:col-span-2"><button disabled={profileSaving} className="rounded-xl bg-[#004643] px-6 py-3 text-sm font-bold text-white disabled:opacity-50">{profileSaving ? 'Saving…' : 'Save profile'}</button>{profileFeedback && <p role="status" className="mt-3 text-sm text-[#004643]">{profileFeedback}</p>}</div>
                  </form>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>
    </div>
  );
};

const SidebarLink = ({ icon, label, active, color }) => (
  <div className={`flex items-center gap-3 px-5 py-3.5 rounded-2xl font-black text-[11px] uppercase tracking-widest transition-all cursor-pointer ${active ? 'bg-[#004643] text-[#F0EDE5] shadow-xl' : `${color || 'text-[#004643]/40'} hover:bg-[#F0EDE5] hover:text-[#004643]`}`}>
    {icon}
    <span>{label}</span>
  </div>
);

export default StudentDashboard;
