import test from 'node:test';
import assert from 'node:assert/strict';
import { sendNotificationEmail } from '../src/services/email.js';

const restore = (name, value) => value === undefined ? delete process.env[name] : process.env[name] = value;

test('email delivery stays disabled until both provider settings exist', async t => {
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.NOTIFICATION_EMAIL_FROM;
  t.after(() => { restore('RESEND_API_KEY', oldKey); restore('NOTIFICATION_EMAIL_FROM', oldFrom); });
  delete process.env.RESEND_API_KEY;
  delete process.env.NOTIFICATION_EMAIL_FROM;
  assert.deepEqual(await sendNotificationEmail({ to: 'student@example.test', subject: 'Test', text: 'Test notice' }), { configured: false });
});

test('email delivery sends a Resend-compatible authenticated request', async t => {
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.NOTIFICATION_EMAIL_FROM;
  const oldFetch = globalThis.fetch;
  t.after(() => { restore('RESEND_API_KEY', oldKey); restore('NOTIFICATION_EMAIL_FROM', oldFrom); globalThis.fetch = oldFetch; });
  process.env.RESEND_API_KEY = 'test-provider-key';
  process.env.NOTIFICATION_EMAIL_FROM = 'PlacePro <test@example.test>';
  let sent;
  globalThis.fetch = async (url, options) => {
    sent = { url, options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({ id: 'provider-message-id' }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  };
  assert.deepEqual(await sendNotificationEmail({ to: 'student@example.test', subject: 'Shortlisted', text: 'You were shortlisted.' }), { configured: true, sent: true });
  assert.equal(sent.url, 'https://api.resend.com/emails');
  assert.equal(sent.options.headers.Authorization, 'Bearer test-provider-key');
  assert.deepEqual(sent.body, { from: 'PlacePro <test@example.test>', to: ['student@example.test'], subject: 'Shortlisted', text: 'You were shortlisted.' });
});

test('email delivery reports provider errors without returning provider response data', async t => {
  const oldKey = process.env.RESEND_API_KEY;
  const oldFrom = process.env.NOTIFICATION_EMAIL_FROM;
  const oldFetch = globalThis.fetch;
  t.after(() => { restore('RESEND_API_KEY', oldKey); restore('NOTIFICATION_EMAIL_FROM', oldFrom); globalThis.fetch = oldFetch; });
  process.env.RESEND_API_KEY = 'test-provider-key';
  process.env.NOTIFICATION_EMAIL_FROM = 'PlacePro <test@example.test>';
  globalThis.fetch = async () => new Response('provider error', { status: 503 });
  await assert.rejects(sendNotificationEmail({ to: 'student@example.test', subject: 'Test', text: 'Test notice' }), /HTTP 503/);
});
