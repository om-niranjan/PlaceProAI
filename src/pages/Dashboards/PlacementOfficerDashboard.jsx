import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CalendarDays, Download, Loader2, Megaphone, RefreshCw } from 'lucide-react';
import { api, downloadFile } from '../../services/api';

const emptyDrive = { title: '', company: '', description: '', startAt: '', endAt: '', branches: '' };

export default function PlacementOfficerDashboard() {
  const [summary, setSummary] = useState(null);
  const [drives, setDrives] = useState([]);
  const [driveTotal, setDriveTotal] = useState(0);
  const [drivePage, setDrivePage] = useState(1);
  const [driveFilters, setDriveFilters] = useState({ q: '', status: '', branch: '' });
  const [driveFilterDraft, setDriveFilterDraft] = useState({ q: '', status: '', branch: '' });
  const [announcements, setAnnouncements] = useState([]);
  const [report, setReport] = useState(null);
  const [drive, setDrive] = useState(emptyDrive);
  const [announcement, setAnnouncement] = useState({ title: '', message: '', audience: 'all' });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const params = new URLSearchParams({ page: String(drivePage), limit: '10' });
      Object.entries(driveFilters).forEach(([key, value]) => { if (value) params.set(key, value); });
      const [summaryData, driveData, announcementData] = await Promise.all([api('/placement/summary'), api(`/placement/drives?${params}`), api('/announcements')]);
      setSummary(summaryData); setDrives(driveData.drives); setDriveTotal(driveData.total); setAnnouncements(announcementData);
    } catch (reason) { setError(reason.message); }
    finally { setLoading(false); }
  }, [driveFilters, drivePage]);

  useEffect(() => { void Promise.resolve().then(refresh); }, [refresh]);

  const createDrive = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try {
      await api('/placement/drives', { method: 'POST', body: { ...drive, branches: drive.branches.split(',').map(item => item.trim()).filter(Boolean), startAt: new Date(drive.startAt).toISOString(), endAt: new Date(drive.endAt).toISOString() } });
      setDrive(emptyDrive); setMessage('Placement drive created.'); await refresh();
    } catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  };

  const publishAnnouncement = async (event) => {
    event.preventDefault(); setSaving(true); setError(''); setMessage('');
    try { await api('/announcements', { method: 'POST', body: announcement }); setAnnouncement({ title: '', message: '', audience: 'all' }); setMessage('Announcement published.'); await refresh(); }
    catch (reason) { setError(reason.message); }
    finally { setSaving(false); }
  };

  const loadReport = async () => { setError(''); try { setReport(await api('/placement/reports')); } catch (reason) { setError(reason.message); } };
  const updateDrive = async (item, status) => { try { await api(`/placement/drives/${item._id}`, { method: 'PATCH', body: { status } }); setMessage(`Drive ${status}.`); await refresh(); } catch (reason) { setError(reason.message); } };

  return <main className="min-h-screen bg-[#F0EDE5] px-5 py-10 text-[#004643] sm:px-8"><section className="mx-auto max-w-6xl"><header className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-xs font-bold uppercase tracking-[.2em] text-[#C87740]">Placement operations</p><h1 className="mt-3 text-4xl font-black">Placement overview</h1><p className="mt-2 text-gray-600">Manage drives and announcements, then review database-backed placement activity.</p></div><button onClick={refresh} className="inline-flex items-center gap-2 rounded-xl border border-[#004643]/15 bg-white px-4 py-3 text-sm font-bold"><RefreshCw size={16}/> Refresh</button></header>
    {error && <div role="alert" className="mt-6 flex items-center gap-3 rounded-xl border border-red-200 bg-white p-4 text-sm text-red-800"><AlertCircle size={18}/>{error}</div>}{message && <p role="status" className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">{message}</p>}
    {loading ? <div className="mt-10 flex items-center gap-3"><Loader2 className="animate-spin"/> Loading placement data…</div> : summary && <div className="mt-8 grid gap-4 sm:grid-cols-3">{[['Students',summary.students],['Open jobs',summary.jobs],['Applications',summary.applications]].map(([label,value])=><article className="rounded-2xl border border-[#004643]/10 bg-white p-6" key={label}><p className="text-sm text-gray-500">{label}</p><strong className="mt-3 block text-4xl">{value}</strong></article>)}</div>}

    <div className="mt-9 grid gap-7 lg:grid-cols-2"><section className="rounded-3xl border border-[#004643]/10 bg-white p-6"><h2 className="flex items-center gap-2 text-xl font-black"><CalendarDays size={20}/> Create placement drive</h2><form onSubmit={createDrive} className="mt-5 grid gap-4 sm:grid-cols-2"><label className="text-xs font-bold text-gray-600">Drive title<input required value={drive.title} onChange={e=>setDrive({...drive,title:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600">Company<input required value={drive.company} onChange={e=>setDrive({...drive,company:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600">Starts<input required type="datetime-local" value={drive.startAt} onChange={e=>setDrive({...drive,startAt:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600">Ends<input required type="datetime-local" value={drive.endAt} onChange={e=>setDrive({...drive,endAt:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600 sm:col-span-2">Eligible branches · comma separated<input value={drive.branches} onChange={e=>setDrive({...drive,branches:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600 sm:col-span-2">Description<textarea rows="3" value={drive.description} onChange={e=>setDrive({...drive,description:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><button disabled={saving} className="rounded-xl bg-[#004643] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">{saving?'Saving…':'Create drive'}</button></form></section>

    <section className="rounded-3xl border border-[#004643]/10 bg-white p-6"><h2 className="flex items-center gap-2 text-xl font-black"><Megaphone size={20}/> Publish announcement</h2><form onSubmit={publishAnnouncement} className="mt-5 grid gap-4"><label className="text-xs font-bold text-gray-600">Title<input required maxLength="160" value={announcement.title} onChange={e=>setAnnouncement({...announcement,title:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600">Message<textarea required maxLength="5000" rows="4" value={announcement.message} onChange={e=>setAnnouncement({...announcement,message:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 p-3 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600">Audience<select value={announcement.audience} onChange={e=>setAnnouncement({...announcement,audience:e.target.value})} className="mt-1 w-full rounded-xl border border-gray-200 bg-white p-3 text-sm font-normal"><option value="all">Everyone</option><option value="student">Students</option><option value="recruiter">Recruiters</option></select></label><button disabled={saving} className="rounded-xl bg-[#C87740] px-5 py-3 text-sm font-bold text-white disabled:opacity-50">Publish announcement</button></form></section></div>

    <div className="mt-8 grid gap-7 lg:grid-cols-2"><section className="rounded-3xl border border-[#004643]/10 bg-white p-6"><div className="flex items-center justify-between gap-4"><h2 className="text-xl font-black">Placement drives</h2><span className="text-xs text-gray-500">{driveTotal} records</span></div><form className="mt-4 grid gap-3 sm:grid-cols-4" onSubmit={event=>{event.preventDefault();setDrivePage(1);setDriveFilters(driveFilterDraft);}}><label className="text-xs font-bold text-gray-600">Search<input value={driveFilterDraft.q} onChange={event=>setDriveFilterDraft({...driveFilterDraft,q:event.target.value})} placeholder="Title, company, description" className="mt-1 w-full rounded-lg border border-gray-200 p-2 text-sm font-normal"/></label><label className="text-xs font-bold text-gray-600">Status<select value={driveFilterDraft.status} onChange={event=>setDriveFilterDraft({...driveFilterDraft,status:event.target.value})} className="mt-1 w-full rounded-lg border border-gray-200 bg-white p-2 text-sm font-normal"><option value="">All statuses</option><option value="open">Open</option><option value="closed">Closed</option></select></label><label className="text-xs font-bold text-gray-600">Branch<input value={driveFilterDraft.branch} onChange={event=>setDriveFilterDraft({...driveFilterDraft,branch:event.target.value})} placeholder="e.g. Computer Science" className="mt-1 w-full rounded-lg border border-gray-200 p-2 text-sm font-normal"/></label><button className="self-end rounded-lg bg-[#004643] px-4 py-2 text-sm font-bold text-white">Apply filters</button></form><div className="mt-4 grid gap-3">{drives.length ? drives.map(item=><article key={item._id} className="rounded-2xl bg-[#F0EDE5] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h3 className="font-bold">{item.title}</h3><p className="text-sm text-gray-600">{item.company} · {new Date(item.startAt).toLocaleString()}</p></div><button onClick={()=>updateDrive(item,item.status==='open'?'closed':'open')} className="rounded-lg bg-white px-3 py-2 text-xs font-bold capitalize">{item.status==='open'?'Close':'Reopen'}</button></div></article>) : <p className="py-6 text-sm text-gray-500">No placement drives match these filters.</p>}</div><div className="mt-4 flex items-center justify-between"><button disabled={drivePage<=1} onClick={()=>setDrivePage(page=>page-1)} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Previous</button><span className="text-xs text-gray-500">Page {drivePage} of {Math.max(1,Math.ceil(driveTotal/10))}</span><button disabled={drivePage>=Math.ceil(driveTotal/10)} onClick={()=>setDrivePage(page=>page+1)} className="rounded-lg border px-3 py-2 text-xs font-bold disabled:opacity-40">Next</button></div></section>

    <section className="rounded-3xl border border-[#004643]/10 bg-white p-6"><div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-black">Placement report</h2><div className="flex gap-2"><button onClick={loadReport} className="rounded-xl border border-[#004643]/15 px-4 py-2 text-xs font-bold">View summary</button><button onClick={()=>downloadFile('/placement/reports?format=csv').catch(reason=>setError(reason.message))} className="inline-flex items-center gap-2 rounded-xl bg-[#004643] px-4 py-2 text-xs font-bold text-white"><Download size={14}/> CSV</button><button onClick={()=>downloadFile('/placement/reports?format=pdf').catch(reason=>setError(reason.message))} className="inline-flex items-center gap-2 rounded-xl bg-[#C87740] px-4 py-2 text-xs font-bold text-white"><Download size={14}/> PDF</button></div></div>{report && <div className="mt-4"><div className="grid grid-cols-2 gap-2 text-sm">{Object.entries(report.summary).map(([key,value])=><p key={key} className="rounded-lg bg-[#F0EDE5] p-3 capitalize">{key.replace(/([A-Z])/g,' $1')}: <strong>{value}</strong></p>)}</div><h3 className="mt-4 font-bold">Students by branch/department</h3>{report.departments.map(item=><p key={item._id} className="mt-2 flex justify-between border-b border-gray-100 py-2 text-sm"><span>{item._id}</span><strong>{item.count}</strong></p>)}</div>}</section></div>

    <section className="mt-8 rounded-3xl border border-[#004643]/10 bg-white p-6"><h2 className="text-xl font-black">Recent announcements</h2><div className="mt-4 grid gap-3 sm:grid-cols-2">{announcements.length?announcements.map(item=><article key={item._id} className="rounded-2xl bg-[#F0EDE5] p-4"><p className="text-[10px] font-bold uppercase text-[#C87740]">{item.audience} · {new Date(item.publishedAt).toLocaleDateString()}</p><h3 className="mt-2 font-bold">{item.title}</h3><p className="mt-1 whitespace-pre-wrap text-sm text-gray-600">{item.message}</p></article>):<p className="py-5 text-sm text-gray-500">No announcements have been published.</p>}</div></section>
    </section></main>;
}
