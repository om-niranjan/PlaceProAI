import { useEffect, useState } from 'react';
import { Loader2, RefreshCw } from 'lucide-react';
import { api } from '../../services/api';

export default function PlacementOfficerDashboard(){
  const [summary,setSummary]=useState(null);const [error,setError]=useState('');const [loading,setLoading]=useState(true);
  const refresh=async()=>{setLoading(true);setError('');try{setSummary(await api('/placement/summary'))}catch(e){setError(e.message)}finally{setLoading(false)}};
  useEffect(()=>{let active=true;api('/placement/summary').then(data=>{if(active)setSummary(data)}).catch(e=>{if(active)setError(e.message)}).finally(()=>{if(active)setLoading(false)});return()=>{active=false}},[]);
  return <main className="min-h-screen bg-[#F0EDE5] px-6 py-12 text-[#004643]"><section className="mx-auto max-w-5xl"><p className="text-xs font-bold uppercase tracking-[.2em] text-[#C87740]">Placement operations</p><h1 className="mt-3 text-4xl font-bold">Placement overview</h1><p className="mt-2 text-gray-600">Live counts from the recruitment API.</p>{loading?<div className="mt-10 flex items-center gap-3"><Loader2 className="animate-spin"/> Loading placement data…</div>:error?<div role="alert" className="mt-8 rounded-xl border border-red-200 bg-white p-5">{error}<button onClick={refresh} className="ml-4 inline-flex items-center gap-2 font-semibold"><RefreshCw size={15}/> Retry</button></div>:<div className="mt-9 grid gap-4 sm:grid-cols-3">{[['Students',summary.students],['Open jobs',summary.jobs],['Applications',summary.applications]].map(([label,value])=><article className="rounded-2xl border border-[#004643]/10 bg-white p-6" key={label}><p className="text-sm text-gray-500">{label}</p><strong className="mt-3 block text-4xl">{value}</strong></article>)}</div>}</section></main>
}
