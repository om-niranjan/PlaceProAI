import { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, Link } from 'react-router-dom';
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "./firebase";
import { api } from './services/api';

// Auth & Public Pages
import LandingPage from './pages/LandingPage';
import Login from './pages/Auth/Login';
import Register from './pages/Auth/Register';
import JobListing from './pages/Jobs/JobListing';
import SplashScreen from './components/Shared/SplashScreen';

// Dashboard Modules
import StudentDashboard from './pages/Dashboards/StudentDashboard';
import StudentResumeUpload from './pages/Dashboards/StudentResumeUpload';
import RecruiterDashboard from './pages/Dashboards/RecruiterDashboard';
import EligibilityChecker from './pages/Dashboards/EligibilityChecker';
import AdminDashboard from './pages/Dashboards/AdminDashboard';
import PlacementOfficerDashboard from './pages/Dashboards/PlacementOfficerDashboard';

// --- PROTECTED ROUTE COMPONENT ---
// This ensures only the right people can see the right pages
const ProtectedRoute = ({ children, allowedRole }) => {
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [accessError, setAccessError] = useState('');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        try {
          let profile;
          try { profile = await api('/me'); }
          catch (error) {
            if (error.status !== 403 || error.message !== 'Account unavailable') throw error;
            profile = await api('/users/sync', { method: 'POST', body: { name: currentUser.displayName || currentUser.email || 'User', role: 'student' } });
          }
          setRole(profile.role?.replace('-', '_') || null);
          setUser(currentUser);
        } catch (error) {
          console.error("Error fetching user role:", error);
          setAccessError(error?.message || 'We could not load your account role. Check your backend connection, then sign in again.');
        }
      } else {
        setUser(null);
        setRole(null);
        setAccessError('');
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  if (loading) return <SplashScreen />;
  if (accessError) return <main role="alert" className="min-h-screen bg-[#F0EDE5] p-10 text-center text-[#004643]"><h1 className="text-2xl font-bold">Account access could not be verified</h1><p className="mx-auto mt-3 max-w-xl">{accessError}</p><a className="mt-6 inline-block underline" href="/login">Return to sign in</a></main>;
  
  // If not logged in, send to login
  if (!user) return <Navigate to="/login" />;
  
  // If logged in but role doesn't match, send to home (prevents students from seeing admin/recruiter)
  if (allowedRole && role !== allowedRole) {
    console.warn(`Access denied. Expected: ${allowedRole}, but User is: ${role}`);
    const assignedRole = role?.replaceAll('_', ' ') || 'unassigned';
    return <main role="alert" className="min-h-screen bg-[#F0EDE5] px-6 py-20 text-center text-[#004643]">
      <h1 className="text-2xl font-bold">This dashboard needs a different account role</h1>
      <p className="mx-auto mt-3 max-w-xl">This account is assigned the <strong>{assignedRole}</strong> role. The {allowedRole.replaceAll('_', ' ')} dashboard requires an account with that role. Ask an existing administrator to update your access, or use the secure first-admin setup command documented in the project README.</p>
      <Link className="mt-6 inline-block rounded-xl bg-[#004643] px-5 py-3 font-bold text-white" to={role === 'recruiter' ? '/dashboard/recruiter' : role === 'placement_officer' ? '/dashboard/placement_officer' : '/dashboard/student'}>Open my dashboard</Link>
    </main>;
  }

  return children;
};

function App() {
  return (
    <Router>
      <Routes>
        {/* --- Public & Authentication Routes --- */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/jobs" element={<JobListing />} />
        
        {/* --- Student Module --- */}
        <Route path="/dashboard/student" element={
          <ProtectedRoute allowedRole="student">
            <StudentDashboard />
          </ProtectedRoute>
        } />
        <Route path="/dashboard/student/upload" element={
          <ProtectedRoute allowedRole="student">
            <StudentResumeUpload />
          </ProtectedRoute>
        } />
        <Route path="/dashboard/student/check-eligibility" element={
          <ProtectedRoute allowedRole="student">
            <EligibilityChecker />
          </ProtectedRoute>
        } />
        
        {/* --- Recruiter Module (FIXED: Duplicate Route Removed) --- */}
        <Route path="/dashboard/recruiter" element={
          <ProtectedRoute allowedRole="recruiter">
            <RecruiterDashboard />
          </ProtectedRoute>
        } />
        
        {/* --- Admin Module --- */}
        <Route path="/dashboard/admin" element={
          <ProtectedRoute allowedRole="admin">
            <AdminDashboard />
          </ProtectedRoute>
        } />
        <Route path="/dashboard/placement_officer" element={
          <ProtectedRoute allowedRole="placement_officer">
            <PlacementOfficerDashboard />
          </ProtectedRoute>
        } />

        {/* --- Fallback for undefined routes --- */}
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
}

export default App;
