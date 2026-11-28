const stringFields = {
  student: ['phone', 'college', 'department'],
  recruiter: ['company', 'companyWebsite', 'phone'],
};

const academicFields = ['branch', 'semester', 'cgpa', 'backlogs', 'graduationYear'];
const numberLimits = {
  semester: [1, 20],
  cgpa: [0, 10],
  backlogs: [0, 100],
  graduationYear: [2000, 2100],
};

function badRequest(message) {
  return Object.assign(new Error(message), { status: 400 });
}

export function applyProfileUpdate(user, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw badRequest('Request body must be an object.');
  const extraKeys = Object.keys(body).filter(key => !['name', 'profile'].includes(key));
  if (extraKeys.length) throw badRequest('Only name and profile fields can be updated.');

  if (body.name !== undefined) {
    if (typeof body.name !== 'string' || !body.name.trim() || body.name.trim().length > 120) throw badRequest('Name must contain 1 to 120 characters.');
    user.name = body.name.trim();
  }
  if (body.profile === undefined) return user;
  if (!body.profile || typeof body.profile !== 'object' || Array.isArray(body.profile)) throw badRequest('profile must be an object.');

  const allowedStrings = stringFields[user.role] || [];
  const allowed = new Set([...allowedStrings, ...(user.role === 'student' ? academicFields : [])]);
  const rejected = Object.keys(body.profile).filter(key => !allowed.has(key));
  if (rejected.length) throw badRequest(`These profile fields cannot be updated for this role: ${rejected.join(', ')}.`);

  const profile = { ...(user.profile || {}) };
  const academics = { ...(profile.academics || {}) };
  for (const [key, value] of Object.entries(body.profile)) {
    if (key === 'branch') {
      if (value !== null && typeof value !== 'string') throw badRequest('branch must be text.');
      academics.branch = value?.trim() || '';
      continue;
    }
    if (Object.hasOwn(numberLimits, key)) {
      if (value === null || value === '') {
        academics[key] = null;
        continue;
      }
      const numeric = Number(value);
      const [minimum, maximum] = numberLimits[key];
      if (!Number.isFinite(numeric) || numeric < minimum || numeric > maximum || (key === 'backlogs' && !Number.isInteger(numeric)) || (key === 'semester' && !Number.isInteger(numeric)) || (key === 'graduationYear' && !Number.isInteger(numeric))) {
        throw badRequest(`${key} must be a valid number between ${minimum} and ${maximum}.`);
      }
      academics[key] = numeric;
      continue;
    }
    if (value !== null && typeof value !== 'string') throw badRequest(`${key} must be text.`);
    const normalized = value?.trim() || '';
    if (normalized.length > (key === 'company' || key === 'college' ? 160 : key === 'companyWebsite' ? 240 : 80)) throw badRequest(`${key} is too long.`);
    if (key === 'companyWebsite' && normalized) {
      let website;
      try { website = new URL(normalized); } catch { throw badRequest('Company website must be a valid URL.'); }
      if (!['http:', 'https:'].includes(website.protocol)) throw badRequest('Company website must use HTTP or HTTPS.');
    }
    profile[key] = normalized;
  }

  if (user.role === 'student') profile.academics = academics;
  user.profile = profile;
  return user;
}
