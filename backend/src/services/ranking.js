export const defaultRankingWeights = Object.freeze({ requiredSkills: 40, preferredSkills: 20, cgpa: 20, experience: 10, evidence: 10 });

export function validateRankingWeights(weights) {
  if (weights === undefined) return defaultRankingWeights;
  const keys = Object.keys(defaultRankingWeights);
  if (!weights || keys.some(key => !Number.isFinite(Number(weights[key])) || Number(weights[key]) < 0)) throw Object.assign(new Error('Ranking weights must be non-negative numbers for all five criteria.'), { status: 400 });
  if (Math.abs(keys.reduce((total, key) => total + Number(weights[key]), 0) - 100) > 0.001) throw Object.assign(new Error('Ranking weights must total 100.'), { status: 400 });
  return Object.fromEntries(keys.map(key => [key, Number(weights[key])]));
}

export function scoreCandidate({ profile = {}, match = {}, job = {} }, weights = defaultRankingWeights) {
  const parsed = profile.resumeParsed || {};
  const components = match.components || {};
  const cgpa = Number(profile.academics?.cgpa ?? profile.cgpa ?? parsed.cgpa);
  const skillScore = job.requiredSkills?.length ? Number(components.requiredSkillCoverage || 0) : 100;
  const preferredScore = job.preferredSkills?.length ? Number(components.preferredSkillCoverage || 0) : 100;
  const cgpaScore = Number.isFinite(cgpa) ? Math.min(100, Math.max(0, cgpa * 10)) : (job.minCgpa == null ? 100 : 0);
  const years = Number(profile.experienceYears ?? parsed.experienceYears);
  const experienceScore = job.minExperience ? (Number.isFinite(years) ? Math.min(100, years / job.minExperience * 100) : 0) : 100;
  const evidenceScore = job.certifications?.length
    ? Math.min(100, (parsed.certifications || profile.certifications || []).length / job.certifications.length * 100)
    : (parsed.projects || profile.projects || []).length ? 100 : 0;
  const scores = { requiredSkills: skillScore, preferredSkills: preferredScore, cgpa: cgpaScore, experience: experienceScore, evidence: evidenceScore };
  const weighted = Object.fromEntries(Object.keys(weights).map(key => [key, Math.round(scores[key] * weights[key]) / 100]));
  const total = Math.round(Object.values(weighted).reduce((sum, value) => sum + value, 0) * 10) / 10;
  return { score: total, weights, criteria: scores, weighted, explanation: `Score is based on required-skill coverage, preferred-skill coverage, CGPA, experience and resume evidence using the job's configured weights. Overall: ${total}/100.` };
}
