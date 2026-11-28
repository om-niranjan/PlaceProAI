export async function sendNotificationEmail({ to, subject, text }) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFICATION_EMAIL_FROM;
  if (!apiKey || !from) return { configured: false };
  if (!to) return { configured: true, sent: false, reason: 'recipient_missing' };

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [to], subject, text }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Email provider returned HTTP ${response.status}.`);
  return { configured: true, sent: true };
}
