import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Loader2, ShieldCheck, XCircle } from 'lucide-react';
import Navbar from '../../components/Layout/Navbar';
import { api } from '../../services/api';

export default function EligibilityChecker() {
  const [jobs, setJobs] = useState([]);
  const [jobId, setJobId] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState('');

  async function loadJobs() {
    setLoading(true);
    setError('');
    try { setJobs(await api('/jobs')); }
    catch (reason) { setError(reason.message); }
    finally { setLoading(false); }
  }

  useEffect(() => { void Promise.resolve().then(loadJobs); }, []);

  async function checkEligibility(event) {
    event.preventDefault();
    if (!jobId) return;
    setChecking(true);
    setError('');
    try { setResult(await api(`/jobs/${jobId}/eligibility`)); }
    catch (reason) { setError(reason.message); setResult(null); }
    finally { setChecking(false); }
  }

  const selectedJob = jobs.find(job => job._id === jobId);
  return <div className="min-h-screen bg-[#F0EDE5] text-[#004643]"><Navbar/><main className="mx-auto max-w-4xl px-6 py-12"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#C87740]">Student tools</p><h1 className="mt-3 text-4xl font-black">Eligibility check</h1><p className="mt-3 max-w-2xl text-gray-600">Check your saved academic and resume details against a published role. Missing details are marked for verification.</p>
    {error && <div role="alert" className="mt-6 flex items-center gap-3 rounded-2xl border border-red-200 bg-white p-4 text-sm text-red-800"><AlertCircle size={18}/>{error}<button className="ml-auto font-bold underline" onClick={loadJobs}>Retry</button></div>}
    <form onSubmit={checkEligibility} className="mt-8 rounded-3xl border border-[#004643]/10 bg-white p-6 shadow-sm"><label htmlFor="eligibility-job" className="mb-2 block text-xs font-bold uppercase tracking-wider text-gray-500">Open job</label><select id="eligibility-job" value={jobId} onChange={event => { setJobId(event.target.value); setResult(null); }} disabled={loading} className="w-full rounded-xl border border-gray-200 bg-white p-4"><option value="">{loading ? 'Loading roles…' : jobs.length ? 'Select a job' : 'No open jobs available'}</option>{jobs.map(job => <option key={job._id} value={job._id}>{job.title} · {job.company}</option>)}</select><button type="submit" disabled={!jobId || checking || loading} className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-[#004643] px-6 py-4 font-bold text-white disabled:opacity-50">{checking ? <><Loader2 className="animate-spin" size={18}/> Checking…</> : 'Check eligibility'}</button></form>
    {result && <section aria-live="polite" className="mt-6 rounded-3xl border border-gray-100 bg-white p-6 shadow-sm"><div className="flex items-start gap-4">{result.status === 'eligible' ? <CheckCircle2 className="text-emerald-600" size={28}/> : result.status === 'not_eligible' ? <XCircle className="text-red-600" size={28}/> : <ShieldCheck className="text-amber-600" size={28}/>}<div><h2 className="text-xl font-black capitalize">{result.status.replaceAll('_',' ')}</h2><p className="mt-1 text-sm text-gray-500">{selectedJob?.title} · {selectedJob?.company}</p></div></div><ul className="mt-5 space-y-3">{result.checks.map((item,index)=><li key={`${item.criterion}-${index}`} className="flex items-start justify-between gap-4 border-t border-gray-100 pt-3 text-sm"><span>{item.message}</span><span className="shrink-0 text-xs font-bold uppercase text-gray-500">{item.status}</span></li>)}</ul>{result.status === 'eligible' && <Link to="/jobs" className="mt-6 inline-flex rounded-xl bg-[#C87740] px-5 py-3 text-sm font-bold text-white">View and apply</Link>}</section>}
  </main></div>;
}
