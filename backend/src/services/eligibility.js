const text = value => String(value ?? '').trim();
const normalized = value => text(value).toLowerCase().replace(/\s+/g, ' ');

export function evaluateEligibility(profile = {}, job = {}) {
  const parsed = profile.resumeParsed || {};
  const academics = profile.academics || {};
  const result = { status: 'eligible', reasons: [], checks: [] };
  const check = (label, candidate, requirement, compare) => {
    if (requirement === undefined || requirement === null || requirement === '' || (Array.isArray(requirement) && !requirement.length)) return;
    if (candidate === undefined || candidate === null || candidate === '') {
      result.checks.push({ criterion: label, status: 'pending', message: `${label} needs verification.` });
      return;
    }
    const passed = compare(candidate, requirement);
    result.checks.push({ criterion: label, status: passed ? 'passed' : 'failed', message: passed ? `${label} requirement satisfied.` : `${label} requirement not satisfied.` });
    if (!passed) result.status = 'not_eligible';
  };

  check('CGPA', academics.cgpa ?? profile.cgpa ?? parsed.cgpa, job.minCgpa, (candidate, minimum) => Number(candidate) >= Number(minimum));
  check('Branch', academics.branch ?? profile.branch ?? parsed.branch, job.branches, (candidate, branches) => branches.some(branch => normalized(branch) === normalized(candidate)));
  check('Graduation year', academics.graduationYear ?? profile.graduationYear ?? parsed.graduationYear, job.graduationYears, (candidate, years) => years.map(Number).includes(Number(candidate)));
  check('Backlogs', academics.backlogs ?? profile.backlogs, job.maxBacklogs, (candidate, maximum) => Number(candidate) <= Number(maximum));
  check('Experience', profile.experienceYears ?? parsed.experienceYears, job.minExperience, (candidate, minimum) => Number(candidate) >= Number(minimum));
  check('Certifications', profile.certifications ?? parsed.certifications, job.certifications, (candidate, required) => required.every(item => candidate.some(value => normalized(value).includes(normalized(item)))));
  const requiredSkills = (job.requiredSkills || []).map(normalized);
  if (requiredSkills.length) {
    const skills = profile.skills ?? parsed.skills;
    if (!Array.isArray(skills)) result.checks.push({ criterion: 'Required skills', status: 'pending', message: 'Resume skills need verification.' });
    else {
      const found = new Set(skills.map(normalized));
      const missing = requiredSkills.filter(skill => !found.has(skill));
      result.checks.push({ criterion: 'Required skills', status: missing.length ? 'failed' : 'passed', message: missing.length ? `Missing required skills: ${missing.join(', ')}.` : 'Required skills matched.', missing });
      if (missing.length) result.status = 'not_eligible';
    }
  }
  if (result.status !== 'not_eligible' && result.checks.some(item => item.status === 'pending')) result.status = 'pending_verification';
  result.reasons = result.checks.map(item => item.message);
  if (!result.checks.length) result.reasons.push('This job has no configured eligibility requirements.');
  return result;
}
