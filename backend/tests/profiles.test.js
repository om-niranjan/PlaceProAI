import test from 'node:test';
import assert from 'node:assert/strict';
import { applyProfileUpdate } from '../src/services/profiles.js';

test('recruiters can update company contact fields but cannot change roles', () => {
  const user = { role: 'recruiter', name: 'Hiring Lead', profile: {} };
  applyProfileUpdate(user, { profile: { company: 'Northwind', companyWebsite: 'https://northwind.example', phone: '+1 555 0100' } });
  assert.deepEqual(user.profile, { company: 'Northwind', companyWebsite: 'https://northwind.example', phone: '+1 555 0100' });
  assert.throws(() => applyProfileUpdate(user, { role: 'admin' }), { status: 400 });
  assert.throws(() => applyProfileUpdate(user, { profile: { firebaseUid: 'changed' } }), { status: 400 });
});

test('student academic profile fields are normalized for eligibility checks', () => {
  const user = { role: 'student', name: 'Student', profile: {} };
  applyProfileUpdate(user, { profile: { branch: 'Computer Science', semester: '6', cgpa: '8.35', backlogs: 0, graduationYear: '2027' } });
  assert.deepEqual(user.profile.academics, { branch: 'Computer Science', semester: 6, cgpa: 8.35, backlogs: 0, graduationYear: 2027 });
  assert.throws(() => applyProfileUpdate(user, { profile: { cgpa: 15 } }), { status: 400 });
});

test('company websites must use a valid HTTP or HTTPS URL', () => {
  const user = { role: 'recruiter', name: 'Hiring Lead', profile: {} };
  assert.throws(() => applyProfileUpdate(user, { profile: { companyWebsite: 'javascript:alert(1)' } }), { status: 400 });
});
