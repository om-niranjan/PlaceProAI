# PlacePro API

Base URL: `http://localhost:4000/api`. The production frontend must set `VITE_API_URL` to the dedicated Node service URL ending in `/api`.

Authenticated requests use `Authorization: Bearer <Firebase ID token>`. The API verifies the token with Firebase Admin, then loads the MongoDB account and checks its role. JSON endpoints accept `Content-Type: application/json`; resume endpoints use `multipart/form-data` with the field `resume`.

| Method | Path | Role | Purpose |
|---|---|---|---|
| GET | `/health` | Public | API and MongoDB status |
| POST | `/users/sync` | Any signed-in Firebase user | Create a Mongo account on first sign-in; self-registration is limited to student/recruiter |
| GET, PATCH | `/me` | Any signed-in user | Read/update own profile. PATCH accepts name plus role-appropriate student academic/contact or recruiter company/contact fields; role, active state, email, and Firebase UID are not editable here |
| GET | `/jobs` | Public | List open jobs |
| GET | `/jobs/mine` | Recruiter, admin | List owned jobs (admin sees all) |
| POST | `/jobs` | Recruiter, admin | Create a job |
| PATCH, DELETE | `/jobs/:id` | Owner recruiter, admin | Update or remove a job |
| GET | `/jobs/:id/eligibility` | Student | Evaluate hard criteria; returns `eligible`, `not_eligible`, or `pending_verification` with reasons |
| GET | `/jobs/:id/match` | Student | Match saved parsed resume against job description with NLP/TF-IDF explanation |
| POST | `/jobs/:id/applications` | Student | Apply when eligible or pending; hard failures return 403; duplicate applications return 409 |
| GET | `/applications` | Signed-in user | Student sees own applications; recruiter sees applications to owned jobs; placement/admin sees all |
| GET | `/jobs/:id/applications` | Owner recruiter, admin | View applicants for one owned job |
| GET | `/jobs/:id/candidates` | Owner recruiter, admin | Return eligible applicants ranked by configured, explainable criteria; pending/ineligible cases are separated |
| GET | `/recruiter/candidates` | Recruiter (owned jobs), admin | Search/filter candidates across owned jobs (`search`, `status`, `eligibility`), sort by score/name/date, and paginate (`page`, `limit`) |
| GET | `/jobs/:id/ranking-history` | Owner recruiter, admin | Paginated snapshots for candidate scores for an owned job; optional `applicationId` filter |
| PATCH | `/applications/:id/status` | Owner recruiter, admin | Move an application to screening, eligible, shortlisted, interview, selected, or rejected; sends an in-app notification and optional email |
| POST | `/applications/:id/interview` | Owner recruiter, admin | Schedule a future interview and notify the student in-app and by optional email |
| GET | `/interviews` | Student, recruiter, placement officer, admin | List authorized interview records |
| GET | `/notifications` | Signed-in user | List own notification history |
| PATCH | `/notifications/:id/read` | Signed-in user | Mark own notification as read |

Notifications are always persisted in-app. When backend `RESEND_API_KEY` and `NOTIFICATION_EMAIL_FROM` are configured, registration, resume processing, application, and interview notifications also attempt delivery through Resend. Each notification stores `emailStatus` (`not_configured`, `sent`, or `failed`) and the successful delivery timestamp; provider errors do not remove the in-app record.
| POST | `/resumes/parse` | Student | Validate, parse, save original in GridFS, and save extracted data/text in the student's Mongo profile |
| GET | `/resumes/me` | Student | Get own stored resume metadata and extracted profile |
| PATCH | `/resumes/me/profile` | Student | Correct allowlisted extracted resume fields (academic and resume data only) |
| GET | `/resumes/me/file` | Student | Download own private original resume from MongoDB GridFS |
| DELETE | `/resumes/me` | Student | Delete own original file, resume metadata and extracted resume text/profile |
| GET | `/applications/:id/resume` | Owning recruiter, admin | Download a resume only for an application attached to an authorized job |
| POST | `/jobs/:id/screen` | Owner recruiter, admin | Screen an uploaded PDF/DOCX via NLP service |
| GET | `/placement/summary` | Placement officer, admin | Database-backed student/job/application counts |
| GET, POST | `/placement/drives` | Any signed-in user (read); placement officer/admin (write) | Paginated drive listing (`drives`, `total`, `page`, `limit`); filters: `q`, `company`, `branch`, `status`, `from`, `to`, `upcoming=true`, `page`, `limit`; regular users only see open drives. Create a drive |
| PATCH | `/placement/drives/:id` | Drive owner, admin | Update dates, branches, description, or open/closed state |
| GET | `/announcements` | Signed-in user | List public and role-targeted announcements |
| POST | `/announcements` | Placement officer, admin | Publish an announcement for everyone, students, or recruiters |
| GET | `/placement/reports` | Placement officer, admin | Aggregate placement counts by department and application status; `?format=csv` downloads CSV and `?format=pdf` downloads a generated PDF |
| GET | `/admin/users` | Admin | List accounts |
| GET | `/admin/analytics` | Admin | Active role counts, jobs/application statuses, selected counts by department, and the last six months of application activity |
| GET | `/admin/health` | Admin | Report API, MongoDB, and NLP health |
| GET | `/admin/audit-logs` | Admin | Paginated privileged-action history (`page`, `limit`, maximum 100) |
| PATCH | `/admin/users/:id` | Admin | Update a user's role or active flag |

Common errors: `400` invalid input, `401` missing/invalid Firebase token, `403` role/eligibility restriction, `404` missing or unauthorized resource, `409` duplicate application, `413` resume over 5 MB, `415` unsupported resume format, `422` unreadable/scanned resume or missing match data, `500` unexpected server failure. Error bodies use `{ "error": "..." }`; eligibility errors can also include an `eligibility` object.

## Examples

Create job:

```json
{
  "title": "Frontend Engineer",
  "company": "Example Labs",
  "description": "Build React applications and accessible web experiences.",
  "location": "Bengaluru",
  "salary": "12 LPA",
  "requiredSkills": ["React", "JavaScript"],
  "preferredSkills": ["TypeScript"],
  "minCgpa": 7,
  "branches": ["CSE", "IT"],
  "graduationYears": [2027],
  "maxBacklogs": 0
}
```

Optional `rankingWeights` on create/update must set all five keys and total 100: `{"requiredSkills":40,"preferredSkills":20,"cgpa":20,"experience":10,"evidence":10}`. Defaults use those values.

Update application status: `{ "status": "shortlisted" }`.

Schedule interview: `{ "scheduledAt": "2027-02-12T09:30:00.000Z" }`.

Admin update: `{ "active": false }` or `{ "role": "placement_officer" }`.
