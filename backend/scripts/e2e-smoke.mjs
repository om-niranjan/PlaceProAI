import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import mongoose from 'mongoose';
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import User from '../src/models/User.js';
import Job from '../src/models/Job.js';
import Application from '../src/models/Application.js';
import Notification from '../src/models/Notification.js';
import Resume from '../src/models/Resume.js';
import PlacementDrive from '../src/models/PlacementDrive.js';
import Announcement from '../src/models/Announcement.js';
import AuditLog from '../src/models/AuditLog.js';
import CandidateScore from '../src/models/CandidateScore.js';

const apiBase = process.env.E2E_API_URL || 'http://127.0.0.1:4401/api';
const projectId = process.env.FIREBASE_PROJECT_ID || 'placeproai-9fb24';
const serviceAccountPath = process.env.FIREBASE_SERVICE_ACCOUNT_FILE;
if (!serviceAccountPath || !process.env.MONGODB_URI) throw new Error('Set local Firebase Admin file and MongoDB environment values before this test.');
const serviceAccount = JSON.parse(readFileSync(resolve(serviceAccountPath), 'utf8'));
const app = initializeApp({ credential: cert(serviceAccount), projectId });
const adminAuth = getAuth(app);
const firebaseConfigSource = readFileSync(resolve('../src/firebase.js'), 'utf8');
const apiKey = process.env.E2E_FIREBASE_API_KEY || process.env.VITE_FIREBASE_API_KEY || firebaseConfigSource.match(/VITE_FIREBASE_API_KEY \|\| "([^"]+)"/)?.[1];
if (!apiKey) throw new Error('Firebase web API key not configured.');

const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdUids = [];
const createdMongoUserIds = [];
const createdJobIds = [];
const createdApplicationIds = [];
const createdDriveIds = [];
const createdAnnouncementIds = [];
let connected = false;

async function request(path, token, options = {}) {
  const response = await fetch(`${apiBase}${path}`, { ...options, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(`${options.method || 'GET'} ${path} returned ${response.status}: ${body.error || 'request failed'}`);
  return body;
}

async function expectStatus(path, token, status, options = {}) {
  const response = await fetch(`${apiBase}${path}`, { ...options, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } });
  if (response.status !== status) throw new Error(`Expected ${options.method || 'GET'} ${path} to return ${status}, got ${response.status}.`);
}

async function testToken(uid) {
  const customToken = await adminAuth.createCustomToken(uid);
  const response = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:signInWithCustomToken?key=${apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: customToken, returnSecureToken: true }) });
  const data = await response.json();
  if (!response.ok) throw new Error(`Firebase test-token exchange returned ${response.status}: ${data.error?.message || 'failed'}`);
  return data.idToken;
}

async function createTestRole(role) {
  const record = await adminAuth.createUser({ email: `placepro-e2e-${role}-${suffix}@example.invalid`, password: `E2e-${suffix}-Password!`, displayName: `E2E ${role}` });
  createdUids.push(record.uid);
  const token = await testToken(record.uid);
  const requestedRole = ['student', 'recruiter'].includes(role) ? role : 'student';
  const mongoUser = await request('/users/sync', token, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: `E2E ${role}`, role: requestedRole }) });
  createdMongoUserIds.push(mongoUser._id);
  if (requestedRole !== role) await User.updateOne({ _id: mongoUser._id }, { $set: { role } });
  return token;
}

try {
  await mongoose.connect(process.env.MONGODB_URI);
  connected = true;
  const health = await request('/health');
  if (health.status !== 'ok') throw new Error('Mongo API health check failed.');
  const recruiterToken = await createTestRole('recruiter');
  const studentToken = await createTestRole('student');
  const officerToken = await createTestRole('placement_officer');
  const adminToken = await createTestRole('admin');
  const recruiterProfile = await request('/me', recruiterToken, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: { company: 'PlacePro E2E Test', companyWebsite: 'https://example.invalid', phone: '+1 555 0100' } }) });
  if (recruiterProfile.profile?.company !== 'PlacePro E2E Test') throw new Error('Recruiter company profile update was not persisted.');
  await expectStatus('/me', recruiterToken, 400, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ role: 'admin' }) });
  const studentProfile = await request('/me', studentToken, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'E2E Student Profile', profile: { branch: 'Computer Science', semester: 6, cgpa: 8.4, backlogs: 0, graduationYear: 2027 } }) });
  if (studentProfile.profile?.academics?.cgpa !== 8.4 || studentProfile.profile?.academics?.backlogs !== 0) throw new Error('Student academic profile was not saved in normalized form.');
  await request('/placement/summary', officerToken);
  await request('/admin/users', adminToken);
  const adminAnalytics = await request('/admin/analytics', adminToken);
  if (!Number.isFinite(adminAnalytics.summary.totalApplications) || adminAnalytics.monthlyApplications.length !== 6) throw new Error('Admin analytics did not return database-backed summary and six months of application activity.');
  await expectStatus('/admin/analytics', studentToken, 403);
  const adminHealth = await request('/admin/health', adminToken);
  if (adminHealth.database !== 'connected') throw new Error('Admin health did not report the database connection.');
  const driveStart = new Date(Date.now() + 48 * 60 * 60 * 1000);
  const drive = await request('/placement/drives', officerToken, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: `E2E Drive ${suffix}`, company: 'PlacePro E2E Test', branches: ['Computer Science'], startAt: driveStart.toISOString(), endAt: new Date(driveStart.getTime() + 2 * 60 * 60 * 1000).toISOString() }) });
  createdDriveIds.push(drive._id);
  const announcement = await request('/announcements', officerToken, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: `E2E Announcement ${suffix}`, message: 'Integration test notice', audience: 'student' }) });
  createdAnnouncementIds.push(announcement._id);
  if (!(await request('/announcements', studentToken)).some(item => item._id === announcement._id)) throw new Error('Target-audience announcement was not returned to the student.');
  const visibleDrives = await request('/placement/drives', studentToken);
  if (!visibleDrives.drives.some(item => item._id === drive._id)) throw new Error('Open placement drive was not visible to the student.');
  const fromDrive = new Date(driveStart.getTime() - 1000).toISOString(); const toDrive = new Date(driveStart.getTime() + 1000).toISOString();
  const filteredDrives = await request(`/placement/drives?q=${encodeURIComponent(suffix)}&branch=${encodeURIComponent('Computer Science')}&from=${encodeURIComponent(fromDrive)}&to=${encodeURIComponent(toDrive)}&limit=1`, officerToken);
  if (filteredDrives.total !== 1 || filteredDrives.drives[0]?._id !== drive._id) throw new Error('Placement drive search and pagination did not return the matching record.');
  await expectStatus('/placement/drives?status=invalid', officerToken, 400);
  await expectStatus('/placement/drives?page=Infinity', officerToken, 400);
  await request(`/placement/drives/${drive._id}`, officerToken, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'closed' }) });
  await expectStatus('/placement/drives?status=closed', studentToken, 403);
  const report = await request('/placement/reports', officerToken);
  if (!Number.isFinite(report.summary.students)) throw new Error('Placement report summary did not return database counts.');
  const csv = await fetch(`${apiBase}/placement/reports?format=csv`, { headers: { Authorization: `Bearer ${officerToken}` } });
  if (!csv.ok || !(await csv.text()).startsWith('"section","name","count"')) throw new Error('Placement CSV report did not download.');
  const pdf = await fetch(`${apiBase}/placement/reports?format=pdf`, { headers: { Authorization: `Bearer ${officerToken}` } });
  const pdfBytes = Buffer.from(await pdf.arrayBuffer());
  if (!pdf.ok || !pdf.headers.get('content-type')?.includes('application/pdf') || !pdf.headers.get('content-disposition')?.includes('filename="placepro-placement-report.pdf"') || !pdfBytes.subarray(0, 8).toString('ascii').startsWith('%PDF-')) throw new Error('Placement PDF report did not download with the expected filename.');
  const pdfCheck = `import base64,fitz\nd=fitz.open(stream=base64.b64decode('${pdfBytes.toString('base64')}'),filetype='pdf')\nassert d.page_count >= 1\nassert 'Placement Report' in d[0].get_text()`;
  const { execFileSync } = await import('node:child_process');
  execFileSync('py', ['-3.13', '-c', pdfCheck], { stdio: 'ignore' });

  const job = await request('/jobs', recruiterToken, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: `E2E React Engineer ${suffix}`, company: 'PlacePro E2E Test', description: 'Build applications using React and JavaScript.', requiredSkills: ['React'], branches: ['computer science'], minCgpa: 7 }) });
  createdJobIds.push(job._id);
  await expectStatus('/jobs', recruiterToken, 400, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Invalid weights', company: 'PlacePro E2E Test', description: 'Validation check', rankingWeights: { requiredSkills: 40, preferredSkills: 20, cgpa: 20, experience: 10, evidence: 9 } }) });

  const resumeText = `E2E Test Candidate\ne2e-${suffix}@example.invalid\nCGPA: 8.4\nGraduation Year: 2027\nComputer Science\nSKILLS\nReact, JavaScript, Git\nEDUCATION\nBachelor of Computer Science`;
  const pythonCode = `from docx import Document\nd=Document()\n${resumeText.split('\n').map(line => `d.add_paragraph(${JSON.stringify(line)})`).join('\n')}\nd.save(r'${resolve('.e2e-sample.docx').replaceAll('\\', '\\\\')}')`;
  execFileSync('py', ['-3.13', '-c', pythonCode], { stdio: 'ignore' });
  try {
    const form = new FormData();
    form.append('resume', new Blob([readFileSync('.e2e-sample.docx')]), 'e2e-sample.docx');
    const parsed = await request('/resumes/parse', studentToken, { method: 'POST', body: form });
    if (!parsed.profile?.skills?.includes('react')) throw new Error('NLP did not extract React from the generated DOCX.');
    if (!parsed.resume?.id) throw new Error('Original DOCX was not stored in GridFS.');
    const savedResume = await request('/resumes/me', studentToken);
    if (savedResume.resume.originalName !== 'e2e-sample.docx') throw new Error('Saved resume metadata was not available to its owner.');
    const corrected = await request('/resumes/me/profile', studentToken, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ profile: { cgpa: 8.6 } }) });
    if (corrected.profile.cgpa !== 8.6) throw new Error('Student could not correct a parsed resume field.');
    const ownerDownload = await fetch(`${apiBase}/resumes/me/file`, { headers: { Authorization: `Bearer ${studentToken}` } });
    if (!ownerDownload.ok || !(await ownerDownload.arrayBuffer()).byteLength) throw new Error('Student could not download their stored resume.');
    if (!(await request('/notifications', studentToken)).some(item => item.type === 'resume_processed')) throw new Error('Resume processing notification was not created.');
  } finally {
    const { unlinkSync } = await import('node:fs');
    try { unlinkSync('.e2e-sample.docx'); } catch {}
  }

  const eligibility = await request(`/jobs/${job._id}/eligibility`, studentToken);
  if (eligibility.status !== 'eligible') throw new Error(`Expected eligible, got ${eligibility.status}`);
  const matching = await request(`/jobs/${job._id}/match`, studentToken);
  if (!Number.isFinite(matching.match?.score)) throw new Error('NLP match score was not numeric.');
  const application = await request(`/jobs/${job._id}/applications`, studentToken, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  createdApplicationIds.push(application._id);
  await expectStatus(`/jobs/${job._id}/applications`, studentToken, 409, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
  await expectStatus('/jobs/mine', studentToken, 403);
  await expectStatus('/admin/users', studentToken, 403);
  await expectStatus('/placement/summary', studentToken, 403);
  await expectStatus('/users/sync', studentToken, 400, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Role escalation check', role: 'admin' }) });
  await expectStatus('/placement/summary', recruiterToken, 403);
  const applicants = await request('/applications', recruiterToken);
  if (!applicants.some(item => item._id === application._id)) throw new Error('Recruiter did not receive the owned application.');
  const recruiterDownload = await fetch(`${apiBase}/applications/${application._id}/resume`, { headers: { Authorization: `Bearer ${recruiterToken}` } });
  if (!recruiterDownload.ok || !(await recruiterDownload.arrayBuffer()).byteLength) throw new Error('Recruiter could not download an applicant resume for an owned job.');
  const ranked = await request(`/jobs/${job._id}/candidates`, recruiterToken);
  if (ranked.ranked[0]?.applicationId !== application._id || !Number.isFinite(ranked.ranked[0]?.ranking?.score) || ranked.weights.requiredSkills !== 40) throw new Error('Eligible applicant did not receive an explainable ranking.');
  const recruiterCandidates = await request(`/recruiter/candidates?search=${encodeURIComponent(suffix)}&status=applied&eligibility=eligible&sort=score&page=1&limit=1`, recruiterToken);
  if (recruiterCandidates.total !== 1 || recruiterCandidates.candidates[0]?.applicationId !== application._id || recruiterCandidates.limit !== 1) throw new Error('Server-side recruiter candidate filters and pagination failed.');
  await expectStatus('/recruiter/candidates?sort=unknown', recruiterToken, 400);
  await expectStatus('/recruiter/candidates?page=Infinity', recruiterToken, 400);
  await expectStatus('/recruiter/candidates', studentToken, 403);
  const scoreHistory = await request(`/jobs/${job._id}/ranking-history`, recruiterToken);
  if (!scoreHistory.scores.some(item => item.application?._id === application._id)) throw new Error('Candidate score snapshot was not persisted.');
  await request(`/applications/${application._id}/status`, recruiterToken, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'shortlisted' }) });
  const scheduledAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  await request(`/applications/${application._id}/interview`, recruiterToken, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ scheduledAt }) });
  const notifications = await request('/notifications', studentToken);
  const interviews = await request('/interviews', studentToken);
  if (!notifications.some(item => item.type === 'registration_complete') || !notifications.some(item => item.type === 'resume_processed') || !notifications.some(item => item.type === 'application_shortlisted') || !notifications.some(item => item.type === 'interview_scheduled')) throw new Error('Registration, resume, application, and interview notifications were not created.');
  if (!interviews.some(item => item._id === application._id)) throw new Error('Student interview listing was not updated.');
  await request('/resumes/me', studentToken, { method: 'DELETE' });
  await expectStatus('/resumes/me', studentToken, 404);
  const testOfficer = (await request('/admin/users', adminToken)).find(user => user.email.startsWith(`placepro-e2e-placement_officer-${suffix}`));
  if (!testOfficer) throw new Error('Temporary placement-officer account was not present in admin user management.');
  await request(`/admin/users/${testOfficer._id}`, adminToken, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ active: false }) });
  await expectStatus('/me', officerToken, 403);
  await expectStatus('/users/sync', officerToken, 403, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'E2E Disabled Officer', role: 'student' }) });
  const logs = await request('/admin/audit-logs', adminToken);
  if (!logs.logs.some(item => item.action === 'admin_user_updated')) throw new Error('Admin audit history did not record account management.');
  console.log('PASS: Atlas health, Firebase ID-token auth, placement/admin roles and health, drive search/pagination/role filtering, announcements/CSV+PDF reports, audit history, recruiter job and weights validation, persisted DOCX upload/correction/download/deletion, eligibility, NLP match, candidate ranking, application/status, interview and notification flows.');
} finally {
  if (connected) {
    const savedResumes=await Resume.find({student:{$in:createdMongoUserIds}}).select('fileId');
    const bucket=new mongoose.mongo.GridFSBucket(mongoose.connection.db,{bucketName:'resumes'});
    await Promise.all(savedResumes.map(resume=>bucket.delete(resume.fileId).catch(()=>{})));
    await Promise.all([
      Notification.deleteMany({ $or: [{ reference: { $in: createdApplicationIds } }, { recipient: { $in: createdMongoUserIds } }] }),
      Resume.deleteMany({ student: { $in: createdMongoUserIds } }),
      PlacementDrive.deleteMany({ _id: { $in: createdDriveIds } }),
      Announcement.deleteMany({ _id: { $in: createdAnnouncementIds } }),
      AuditLog.deleteMany({ actor: { $in: createdMongoUserIds } }),
      CandidateScore.deleteMany({ job: { $in: createdJobIds } }),
      Application.deleteMany({ _id: { $in: createdApplicationIds } }),
      Job.deleteMany({ _id: { $in: createdJobIds } }),
      User.deleteMany({ _id: { $in: createdMongoUserIds } }),
    ]);
    await mongoose.disconnect();
  }
  await Promise.all(createdUids.map(uid => adminAuth.deleteUser(uid).catch(() => {})));
}
