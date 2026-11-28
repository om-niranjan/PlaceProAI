import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlacementReportPdf } from '../src/services/report.js';

test('placement report export is a structured multi-section PDF', () => {
  const buffer = buildPlacementReportPdf({
    generatedAt: '2026-11-28T00:00:00.000Z',
    summary: { students: 22, jobs: 4, applications: 11, selected: 2 },
    departments: [{ _id: 'Computer Science', count: 12 }],
    applicationStatuses: [{ _id: 'shortlisted', count: 3 }],
  });
  const pdf = buffer.toString('ascii');
  assert.ok(pdf.startsWith('%PDF-1.4'));
  assert.ok(pdf.includes('PlacePro AI RecruitX - Placement Report'));
  assert.ok(pdf.includes('Computer Science: 12'));
  assert.ok(pdf.includes('shortlisted: 3'));
  assert.ok(pdf.endsWith('%%EOF\n'));
});
