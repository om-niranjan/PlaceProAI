import { lazy, Suspense, useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import logo from '../../assets/logo.png'; 
import { 
  Users, Building2, FileCheck,
  Layout, Settings, LogOut,
  Cpu, Loader2, User, Trash2, ShieldAlert, Globe, Database, History
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

// Firebase & Visualization
import { auth } from '../../firebase';
import { signOut, onAuthStateChanged } from 'firebase/auth';
import { api } from '../../services/api';

const AdminApplicationsChart = lazy(() => import('../../components/AdminApplicationsChart'));

const AdminDashboard = () => {
  const navigate = useNavigate();
  const [activeView, setActiveView] = useState('Overview');
  const [loading, setLoading] = useState(true);
  const [users, setUsers] = useState([]);
  const [userProfile, setUserProfile] = useState({ name: "Admin", email: "", photo: null });

  const [summary, setSummary] = useState({ jobs: 0, applications: 0 });
  const [analytics, setAnalytics] = useState(null);
  const [health, setHealth] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [dataError, setDataError] = useState('');
  const [userActionError, setUserActionError] = useState('');

  const fetchUsers = useCallback(async () => {
    const userList = await api('/admin/users');
    setUsers(userList.map(user => ({ ...user, id: user._id })));
  }, []);

  const loadAdminData = useCallback(async () => {
    setDataError('');
    try {
      const [, data] = await Promise.all([fetchUsers(), api('/admin/analytics')]);
      setAnalytics(data);
      setSummary({ ...data.summary, jobs: data.summary.openJobs, applications: data.summary.totalApplications });
    } catch (error) {
      setDataError(error.message || 'Admin data could not be loaded. Verify this account has the admin role.');
    } finally {
      setLoading(false);
    }
  }, [fetchUsers]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        setUserProfile({
          name: currentUser.displayName || "Admin User",
          email: currentUser.email,
          photo: currentUser.photoURL
        });
        void loadAdminData();
      } else {
        navigate('/login');
      }
    });
    return () => unsubscribe();
  }, [loadAdminData, navigate]);

  async function refreshHealth() {
    try { setHealth(await api('/admin/health')); }
    catch (error) { setHealth({ error: error.message }); }
  }

  async function refreshAudit() {
    try { const result = await api('/admin/audit-logs'); setAuditLogs(result.logs); }
    catch (error) { console.error('Audit history unavailable:', error.message); }
  }

  const deleteUser = async (id) => {
    if (window.confirm("Deactivate this user account?")) {
      setUserActionError('');
      try { await api(`/admin/users/${id}`, { method: 'PATCH', body: { active: false } }); await fetchUsers(); }
      catch (error) { setUserActionError(error.message); }
    }
  };

  const promoteUser = async (id) => {
    try { await api(`/admin/users/${id}`, { method: 'PATCH', body: { role: 'admin' } }); await fetchUsers(); }
    catch (error) { alert(error.message); }
  };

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

  if (loading) return <div className="h-screen w-full flex items-center justify-center bg-[#F0EDE5]"><Loader2 className="animate-spin text-[#004643]" size={40} /></div>;

  return (
    <div className="flex flex-col bg-[#F0EDE5] min-h-screen font-sans text-[#004643]">
      
      {/* --- HEADER --- */}
      <nav className="flex justify-between items-center px-8 py-4 bg-[#004643] border-b border-white/10 sticky top-0 z-[100] w-full">
        <div className="flex items-center gap-3">
          <img src={logo} alt="Logo" className="h-10 w-auto" />
          <span className="text-xl font-bold text-[#F0EDE5]">PlacePro AI</span>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-3 bg-white/10 py-1.5 px-4 rounded-2xl">
            <div className="text-right">
              <p className="text-xs font-bold text-[#F0EDE5]">{userProfile.name}</p>
              <p className="text-[10px] text-[#C87740]">Administrator</p>
            </div>
            <div className="w-10 h-10 rounded-full bg-[#C87740] overflow-hidden border-2 border-white/20">
              {userProfile.photo ? <img src={userProfile.photo} className="w-full h-full object-cover" /> : <User size={20} className="m-auto mt-2 text-white"/>}
            </div>
          </div>
        </div>
      </nav>

      <div className="flex flex-1 flex-col lg:flex-row">
        {/* --- SIDEBAR --- */}
        <aside className="w-64 bg-white border-r border-gray-200 hidden lg:flex flex-col p-6">
          <nav className="space-y-2 flex-1">
            <SidebarBtn label="Overview" icon={<Layout size={20}/>} active={activeView === 'Overview'} onClick={() => setActiveView('Overview')} />
            <SidebarBtn label="User Management" icon={<Users size={20}/>} active={activeView === 'Users'} onClick={() => setActiveView('Users')} />
            <SidebarBtn label="System Health" icon={<Cpu size={20}/>} active={activeView === 'Health'} onClick={() => { setActiveView('Health'); refreshHealth(); }} />
            <SidebarBtn label="Audit History" icon={<History size={20}/>} active={activeView === 'Audit'} onClick={() => { setActiveView('Audit'); refreshAudit(); }} />
          </nav>
          <div className="pt-6 border-t border-gray-100">
            <SidebarBtn label="Settings" icon={<Settings size={20}/>} active={activeView === 'Settings'} onClick={() => setActiveView('Settings')} />
            <button 
  onClick={handleLogout} 
  className="flex items-center gap-3 px-5 py-3.5 w-full text-red-500 hover:bg-red-50 rounded-2xl font-bold transition-all active:scale-95"
>
  <LogOut size={20}/> 
  <span>Logout</span>
</button>
          </div>
        </aside>

        <nav aria-label="Admin sections" className="flex gap-2 overflow-x-auto border-b border-gray-200 bg-white p-3 lg:hidden">
          {['Overview', 'Users', 'Health', 'Audit', 'Settings'].map(view => <button key={view} onClick={() => { setActiveView(view); if (view === 'Health') void refreshHealth(); if (view === 'Audit') void refreshAudit(); }} className={`shrink-0 rounded-xl px-4 py-2 text-xs font-bold ${activeView === view ? 'bg-[#004643] text-white' : 'bg-[#F0EDE5] text-[#004643]'}`}>{view}</button>)}
        </nav>

        {/* --- MAIN CONTENT --- */}
        <main className="flex-1 p-8 overflow-y-auto">
          {dataError && <div role="alert" className="mb-6 flex flex-wrap items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"><span>{dataError}</span><button onClick={() => { setLoading(true); void loadAdminData(); }} className="rounded-lg bg-red-800 px-3 py-2 font-bold text-white">Retry admin data</button></div>}
          {userActionError && <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{userActionError}</div>}
          <AnimatePresence mode="wait">
            
            {/* --- OVERVIEW --- */}
            {activeView === 'Overview' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                <h2 className="text-2xl font-bold mb-6">Dashboard Overview</h2>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-10">
                  <StatCard label="Total Students" val={summary.students ?? users.filter(u => u.role === 'student').length} icon={Users} color="text-blue-600" />
                  <StatCard label="Open Jobs" val={summary.jobs} icon={Building2} color="text-orange-600" />
                  <StatCard label="Applications" val={summary.applications} icon={FileCheck} color="text-green-600" />
                </div>

                <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm mb-10">
                  <div className="flex justify-between items-center mb-8">
                    <h3 className="text-xl font-bold">Placement activity</h3>
                  </div>
                  {analytics?.monthlyApplications ? <Suspense fallback={<div className="flex h-[300px] items-center justify-center text-sm text-gray-500">Loading activity chart…</div>}><AdminApplicationsChart analytics={analytics}/></Suspense> : <div className="flex h-[300px] items-center justify-center text-sm text-gray-500">No analytics data is available.</div>}
                </div>
              </motion.div>
            )}

            {/* --- USER MANAGEMENT --- */}
            {activeView === 'Users' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 className="text-2xl font-bold mb-6">User Management</h2>
                <div className="bg-white rounded-3xl shadow-sm border border-gray-100 overflow-hidden">
                  <table className="w-full text-left">
                    <thead className="bg-gray-50 border-b border-gray-100">
                      <tr>
                        <th className="p-5 text-sm font-bold">User Details</th>
                        <th className="p-5 text-sm font-bold">Access Level</th>
                        <th className="p-5 text-sm font-bold text-right">Control</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {users.map((u) => (
                        <tr key={u.id} className="hover:bg-gray-50/50 transition-colors">
                          <td className="p-5">
                            <p className="text-sm font-semibold">{u.name}</p>
                            <p className="text-xs text-gray-400">{u.email}</p>
                          </td>
                          <td className="p-5">
                            <span className={`px-3 py-1 rounded-full text-[10px] font-bold uppercase ${u.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-blue-100 text-blue-700'}`}>
                              {u.role}
                            </span>
                          </td>
                          <td className="p-5 text-right flex justify-end gap-2">
                            {u.role !== 'admin' && (
                              <button aria-label={`Promote ${u.email} to admin`} title="Promote to admin" onClick={() => promoteUser(u.id)} className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg"><ShieldAlert size={18} /></button>
                            )}
                            <button aria-label={`Deactivate ${u.email}`} title={u.email === userProfile.email ? 'You cannot deactivate your own account' : 'Deactivate account'} disabled={u.email === userProfile.email} onClick={() => deleteUser(u.id)} className="p-2 text-red-600 hover:bg-red-50 rounded-lg disabled:cursor-not-allowed disabled:opacity-40"><Trash2 size={18} /></button>
                          </td>
                        </tr>
                      ))}
                      {!users.length && <tr><td colSpan="3" className="p-8 text-center text-sm text-gray-500">{dataError ? 'User list unavailable. Use Retry admin data above.' : 'No accounts have been registered yet.'}</td></tr>}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {/* --- SYSTEM HEALTH --- */}
            {activeView === 'Audit' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <div className="mb-6 flex items-center justify-between"><h2 className="text-2xl font-bold">Audit history</h2><button onClick={refreshAudit} className="rounded-xl bg-white px-4 py-2 text-sm font-bold">Refresh</button></div>
                <div className="overflow-x-auto rounded-3xl border border-gray-100 bg-white"><table className="w-full text-left"><thead className="bg-gray-50"><tr><th className="p-4 text-xs">Time</th><th className="p-4 text-xs">Actor</th><th className="p-4 text-xs">Action</th><th className="p-4 text-xs">Record</th></tr></thead><tbody>{auditLogs.map(item=><tr key={item._id} className="border-t border-gray-100"><td className="p-4 text-xs text-gray-500">{new Date(item.createdAt).toLocaleString()}</td><td className="p-4 text-sm">{item.actor?.name || item.actor?.email || 'Unknown'}</td><td className="p-4 text-sm font-bold">{item.action}</td><td className="p-4 text-xs text-gray-500">{item.entityType} · {item.entityId}</td></tr>)}{!auditLogs.length && <tr><td colSpan="4" className="p-8 text-center text-sm text-gray-500">No audit events yet.</td></tr>}</tbody></table></div>
              </motion.div>
            )}

            {/* --- SYSTEM HEALTH --- */}
            {activeView === 'Health' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 className="text-2xl font-bold mb-6">System Health & Infrastructure</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="bg-[#004643] text-white p-8 rounded-[2.5rem] shadow-xl">
                    <Globe className="text-[#C87740] mb-4" size={32} />
                    <h3 className="text-lg font-bold mb-4">Server Performance</h3>
                    {health?.error ? <p role="alert" className="text-sm">{health.error}</p> : <div className="space-y-3 text-sm">{[['API',health?.api],['Database',health?.database],['NLP service',health?.nlp]].map(([label,value])=><p key={label} className="flex justify-between"><span>{label}</span><strong className="capitalize">{value || 'Checking…'}</strong></p>)}</div>}
                    <button onClick={refreshHealth} className="mt-6 rounded-xl bg-white/10 px-4 py-2 text-xs font-bold">Refresh health</button>
                  </div>
                  <div className="bg-white p-8 rounded-[2.5rem] border border-gray-100 shadow-sm">
                    <Database className="text-[#004643] mb-4" size={32} />
                    <h3 className="text-lg font-bold mb-4">Storage configuration</h3>
                    <p className="text-sm text-gray-500">Resume files are stored in MongoDB GridFS, with parsed profile fields stored on the student account.</p>
                  </div>
                </div>
              </motion.div>
            )}

            {/* --- SETTINGS (NOW FUNCTIONAL) --- */}
            {activeView === 'Settings' && (
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                <h2 className="text-2xl font-bold mb-6">Administrator Settings</h2>
                <div className="bg-white p-10 rounded-[3rem] border border-gray-100 shadow-sm max-w-2xl">
                  <div className="space-y-6">
                    <div>
                      <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Account Name</label>
                      <input type="text" className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-semibold" value={userProfile.name} disabled />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Email Address</label>
                      <input type="text" className="w-full bg-gray-50 border border-gray-200 rounded-xl px-4 py-3 font-semibold text-gray-400" value={userProfile.email} disabled />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-gray-400 uppercase mb-2 block">Assigned Role</label>
                      <div className="text-sm font-bold text-[#C87740]">Global Administrator</div>
                    </div>
                    <p className="text-sm text-gray-500">Administrator details are maintained by your Firebase account.</p>
                  </div>
                </div>
              </motion.div>
            )}

          </AnimatePresence>
        </main>
      </div>

      <footer className="bg-white border-t border-gray-100 py-6 px-10 text-center text-xs text-gray-400">
        © 2026 PlacePro AI • Secure Admin Portal
      </footer>
    </div>
  );
};

// Helpers
const SidebarBtn = ({ icon, label, active, onClick }) => (
  <button onClick={onClick} className={`flex items-center gap-3 px-5 py-3.5 w-full rounded-2xl font-semibold text-sm transition-all ${active ? 'bg-[#004643] text-white shadow-md' : 'text-gray-500 hover:bg-gray-50'}`}>
    {icon} {label}
  </button>
);

const StatCard = ({ label, val, icon: Icon, color }) => (
  <div className="bg-white p-6 rounded-3xl border border-gray-100 shadow-sm flex items-center gap-4">
    <div className={`p-4 rounded-2xl bg-gray-50 ${color}`}><Icon size={24} /></div>
    <div><p className="text-xs text-gray-400 font-bold">{label}</p><h4 className="text-xl font-bold">{val}</h4></div>
  </div>
);

export default AdminDashboard;
