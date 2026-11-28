import Application from '../models/Application.js';
import CandidateScore from '../models/CandidateScore.js';
import { evaluateEligibility } from './eligibility.js';
import { scoreCandidate, validateRankingWeights } from './ranking.js';

export async function screenJobCandidates(job) {
  const applications = await Application.find({ job: job._id }).populate('student', 'name email profile').sort({ createdAt: -1 });
  const candidates = [];
  for (const application of applications) {
    const profile = application.student?.profile || {};
    const eligibility = evaluateEligibility(profile, job);
    let match = null;
    let ranking = null;
    if (eligibility.status === 'eligible' && profile.resumeText && profile.resumeParsed) {
      const response = await fetch(`${process.env.NLP_SERVICE_URL}/match`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(process.env.NLP_API_KEY ? { 'x-api-key': process.env.NLP_API_KEY } : {}) },
        body: JSON.stringify({ text: profile.resumeText, profile: profile.resumeParsed, job }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw Object.assign(new Error('NLP screening service failed.'), { status: 502 });
      const result = await response.json();
      match = result.match;
      ranking = scoreCandidate({ profile, match, job }, validateRankingWeights(job.rankingWeights));
    }
    candidates.push({
      applicationId: application._id,
      student: { id: application.student?._id, name: application.student?.name, email: application.student?.email },
      status: application.status,
      createdAt: application.createdAt,
      eligibility,
      match,
      ranking,
    });
  }

  const ranked = candidates.filter(item => item.eligibility.status === 'eligible' && item.ranking).sort((a, b) => b.ranking.score - a.ranking.score);
  ranked.forEach((item, index) => { item.rank = index + 1; });
  if (ranked.length) {
    const previousRows = await CandidateScore.find({ job: job._id, application: { $in: ranked.map(item => item.applicationId) } }).sort({ createdAt: -1 }).select('application rank score criteria weights match').lean();
    const previous = new Map();
    for (const row of previousRows) if (!previous.has(String(row.application))) previous.set(String(row.application), row);
    const changed = ranked.filter(item => {
      const prior = previous.get(String(item.applicationId));
      return !prior || prior.rank !== item.rank || prior.score !== item.ranking.score
        || JSON.stringify(prior.criteria) !== JSON.stringify(item.ranking.criteria)
        || JSON.stringify(prior.weights) !== JSON.stringify(item.ranking.weights)
        || JSON.stringify(prior.match) !== JSON.stringify(item.match);
    });
    if (!changed.length) return {
      ranked,
      pending: candidates.filter(item => item.eligibility.status !== 'eligible'),
      unranked: candidates.filter(item => item.eligibility.status === 'eligible' && !item.ranking),
      weights: validateRankingWeights(job.rankingWeights),
    };
    await CandidateScore.insertMany(changed.map(item => ({
      job: job._id,
      application: item.applicationId,
      student: item.student.id,
      rank: item.rank,
      score: item.ranking.score,
      criteria: item.ranking.criteria,
      weighted: item.ranking.weighted,
      weights: item.ranking.weights,
      explanation: item.ranking.explanation,
      match: item.match,
    })));
  }
  return {
    ranked,
    pending: candidates.filter(item => item.eligibility.status !== 'eligible'),
    unranked: candidates.filter(item => item.eligibility.status === 'eligible' && !item.ranking),
    weights: validateRankingWeights(job.rankingWeights),
  };
}
