import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { 
  Upload, FileText, BrainCircuit, RotateCcw
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo.png';
import Navbar from '../../components/Layout/Navbar';

// Firebase
import { auth } from '../../firebase';
import { onAuthStateChanged } from "firebase/auth";
import { api, downloadFile } from '../../services/api';

const StudentResumeUpload = () => {
  const navigate = useNavigate();
  const [file, setFile] = useState(null);
  const [processingError, setProcessingError] = useState('');
  const [parsed, setParsed] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [savedResume, setSavedResume] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (!currentUser) navigate('/login');
      else { try { const data = await api('/resumes/me'); setSavedResume(data.resume); setParsed(data.profile); } catch (error) { if (!error.message.includes('No saved resume')) setProcessingError(error.message); } }
    });
    return () => unsubscribe();
  }, [navigate]);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files?.[0];
    if (!selectedFile) return;
    const supportedType = /\.(pdf|docx)$/i.test(selectedFile.name);
    if (!supportedType) {
      setProcessingError('Choose a PDF or DOCX file.');
      e.target.value = '';
      return;
    }
    if (selectedFile.size > 5 * 1024 * 1024) {
      setProcessingError('The file must be smaller than 5 MB.');
      e.target.value = '';
      return;
    }
    setProcessingError('');
    setFile(selectedFile);
  };

  const clearFile = () => {
    setFile(null);
    setProcessingError('');
    setParsed(null);
  };

  const processResume = async () => {
    if (!file) return;
    setProcessing(true);setProcessingError('');
    try { const form=new FormData();form.append('resume',file);const result=await api('/resumes/parse',{method:'POST',body:form,formData:true});setParsed(result.profile);setSavedResume(result.resume); }
    catch(error){setProcessingError(error.message)}finally{setProcessing(false)}
  };

  const deleteSavedResume = async () => {
    if (!window.confirm('Permanently delete your saved resume and extracted text?')) return;
    try { await api('/resumes/me', { method: 'DELETE' }); setSavedResume(null); setParsed(null); setProcessingError('Saved resume deleted.'); }
    catch (error) { setProcessingError(error.message); }
  };

  const saveParsedProfile = async (event) => {
    event.preventDefault();
    setSavingProfile(true);
    try { const result = await api('/resumes/me/profile', { method: 'PATCH', body: { profile: { ...parsed, cgpa: parsed.cgpa === '' ? null : parsed.cgpa === null ? null : Number(parsed.cgpa), graduationYear: parsed.graduationYear === '' ? null : parsed.graduationYear === null ? null : Number(parsed.graduationYear), skills: (Array.isArray(parsed.skills) ? parsed.skills : []).filter(Boolean) } } }); setParsed(result.profile); setProcessingError('Resume details saved.'); }
    catch (error) { setProcessingError(error.message); }
    finally { setSavingProfile(false); }
  };

  return (
    <div className="min-h-screen bg-[#F0EDE5]">
      <Navbar />
      
      {/* --- HERO SECTION --- */}
      <div className="bg-[#004643] py-20 px-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#C87740] rounded-full blur-[150px] opacity-10 -mr-48 -mt-48"></div>
        <div className="max-w-7xl mx-auto relative z-10 text-center">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <h1 className="text-5xl md:text-6xl font-black text-[#F0EDE5] uppercase tracking-tighter mb-6">
              Resume <span className="text-[#C87740]">Intelligence</span>
            </h1>
            <p className="text-[#F0EDE5]/60 max-w-2xl mx-auto font-medium text-lg leading-relaxed">
              Upload a PDF or DOCX resume to extract and review your profile details.
            </p>
          </motion.div>
        </div>
      </div>

      {/* --- UPLOAD BOX --- */}
      <div className="max-w-4xl mx-auto px-6 -mt-10 relative z-20">
        <div className="bg-white p-8 rounded-[3rem] shadow-2xl border border-white flex flex-col items-center text-center">
          
          <input 
            type="file" 
            id="resume-upload" 
            className="hidden" 
            onChange={handleFileChange} 
            accept=".pdf,.doc,.docx" 
          />

          {!file ? (
            <label htmlFor="resume-upload" className="cursor-pointer group w-full">
              <div className="w-20 h-20 mx-auto rounded-3xl flex items-center justify-center mb-6 bg-[#004643]/5 text-[#004643] transition-all group-hover:bg-[#004643] group-hover:text-white">
                <Upload size={32} /> {/* Icon is now straight */}
              </div>
              <h3 className="text-2xl font-black text-[#004643] uppercase tracking-tighter mb-2">
                Select your Resume
              </h3>
              <p className="text-gray-400 text-sm font-medium">Supported formats: PDF, DOCX (Max 5MB)</p>
            </label>
          ) : (
            <div className="w-full">
              <div className="w-20 h-20 mx-auto rounded-3xl flex items-center justify-center mb-6 bg-[#C87740] text-white">
                <FileText size={32} />
              </div>
              <h3 className="text-2xl font-black text-[#004643] uppercase tracking-tighter mb-2">
                {file.name}
              </h3>
              
              <div className="flex justify-center gap-4 mt-6">
                <button 
                  onClick={clearFile}
                  className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-red-500 hover:text-red-600 transition-colors"
                >
                  <RotateCcw size={14} /> Change Resume
                </button>
              </div>

              <motion.button
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                onClick={processResume}
                disabled={processing}
                className="mt-8 bg-[#004643] text-white px-12 py-5 rounded-[1.5rem] font-bold flex items-center justify-center gap-3 hover:bg-[#003330] transition-all shadow-xl shadow-[#004643]/20 uppercase tracking-widest text-xs mx-auto"
              >
                <BrainCircuit size={20} /> {processing?'Extracting resume…':'Extract resume details'}
              </motion.button>
              {processingError && <p role="status" className="mt-6 mx-auto max-w-xl rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-left text-sm leading-relaxed text-amber-900">{processingError}</p>}
            </div>
          )}
          {savedResume && <section className="mt-8 w-full rounded-2xl border border-[#004643]/10 bg-[#F0EDE5] p-5 text-left"><h3 className="font-bold text-[#004643]">Saved resume</h3><p className="mt-1 text-sm text-gray-600">{savedResume.originalName} · {(savedResume.size / 1024).toFixed(0)} KB · Parsed {new Date(savedResume.parsedAt).toLocaleDateString()}</p><div className="mt-4 flex flex-wrap gap-3"><button onClick={() => downloadFile('/resumes/me/file').catch(error => setProcessingError(error.message))} className="rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white">Download resume</button><button onClick={deleteSavedResume} className="rounded-xl border border-red-200 px-4 py-2 text-xs font-bold text-red-700">Delete resume</button></div></section>}
          {parsed&&<form onSubmit={saveParsedProfile} className="mt-8 w-full rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-left"><h3 className="font-bold text-[#004643]">Extracted details · review and correct</h3><div className="mt-4 grid gap-4 sm:grid-cols-2">{[['name','Name'],['email','Email'],['phone','Phone'],['branch','Branch']].map(([key,label])=><label key={key} className="text-xs font-bold text-gray-600">{label}<input value={parsed[key]||''} onChange={event=>setParsed({...parsed,[key]:event.target.value})} className="mt-1 w-full rounded-xl border border-emerald-200 bg-white p-3 text-sm font-normal"/></label>)}<label className="text-xs font-bold text-gray-600">CGPA<input type="number" min="0" max="10" step="0.01" value={parsed.cgpa??''} onChange={event=>setParsed({...parsed,cgpa:event.target.value})} className="mt-1 w-full rounded-xl border border-emerald-200 bg-white p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600">Graduation year<input type="number" min="2000" max="2100" value={parsed.graduationYear??''} onChange={event=>setParsed({...parsed,graduationYear:event.target.value})} className="mt-1 w-full rounded-xl border border-emerald-200 bg-white p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600 sm:col-span-2">Skills · comma separated<input value={(parsed.skills||[]).join(', ')} onChange={event=>setParsed({...parsed,skills:event.target.value.split(',').map(value=>value.trim()).filter(Boolean)})} className="mt-1 w-full rounded-xl border border-emerald-200 bg-white p-3 text-sm font-normal"/></label></div><p className="mt-3 text-xs text-gray-600">Education, project and certification evidence: {[...(parsed.education||[]),...(parsed.projects||[]),...(parsed.certifications||[])].join(' · ')||'Not identified'}</p><button disabled={savingProfile} className="mt-5 rounded-xl bg-[#004643] px-5 py-3 text-xs font-bold text-white disabled:opacity-50">{savingProfile?'Saving…':'Save corrected details'}</button></form>}
        </div>
      </div>

      {/* --- PREMIUM FOOTER --- */}
      <footer className="relative py-6 bg-[#004643] border-t border-white/10 overflow-hidden">
        <div className="absolute inset-0 opacity-[0.05] pointer-events-none" 
          style={{ backgroundImage: `linear-gradient(white 1px, transparent 1px), linear-gradient(90deg, white 1px, transparent 1px)`, backgroundSize: '40px 40px' }} 
        />
        <div className="max-w-6xl mx-auto px-6 relative z-10">
          <div className="grid md:grid-cols-3 gap-16 items-start">
            <div className="space-y-6 text-center md:text-left">
              <img src={logo} alt="Logo" className="h-12 w-auto mb-2 mx-auto md:mx-0" />
              <h3 className="text-5xl font-black text-[#F0EDE5] tracking-tighter uppercase">PlacePro <span className="text-[#C87740]">AI</span></h3>
            </div>
            <div className="flex flex-col gap-6 items-center md:items-start">
              <span className="font-black uppercase tracking-[0.3em] text-[10px] text-white/30">Explore</span>
              <div className="grid grid-cols-2 gap-x-12 gap-y-4">
                {[
                  { label: 'Job Board', to: '/jobs' },
                  { label: 'Student Dashboard', to: '/dashboard/student' },
                  { label: 'Resume Upload', to: '/dashboard/student/upload' },
                  { label: 'Sign In', to: '/login' },
                ].map(({ label, to }) => (
                  <Link key={label} to={to} className="text-sm font-black text-[#F0EDE5] hover:text-[#C87740] transition-colors">{label}</Link>
                ))}
              </div>
            </div>
            <div className="flex flex-col gap-6 items-center md:items-end">
              <span className="font-black uppercase tracking-[0.3em] text-[10px] text-white/30">Next step</span>
              <Link to="/jobs" className="text-sm font-black text-[#F0EDE5] hover:text-[#C87740] transition-colors">Explore job openings</Link>
            </div>
          </div>
          <div className="mt-20 pt-10 border-t border-white/5 text-[10px] font-black uppercase tracking-[0.4em] text-white/30 text-center">© 2026 PlacePro AI</div>
        </div>
      </footer>
    </div>
  );
};

export default StudentResumeUpload;
