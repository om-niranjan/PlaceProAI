import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { sendNotificationEmail } from './email.js';

export async function createNotification(notification) {
  const saved = await Notification.create({ ...notification, emailStatus: 'not_configured' });
  if (!process.env.RESEND_API_KEY || !process.env.NOTIFICATION_EMAIL_FROM) return saved;

  try {
    const recipient = await User.findById(notification.recipient).select('email');
    if (!recipient?.email) {
      saved.emailStatus = 'failed';
      await saved.save();
      return saved;
    }
    const subject = notification.type.replaceAll('_', ' ').replace(/^./, letter => letter.toUpperCase());
    const result = await sendNotificationEmail({ to: recipient.email, subject: `PlacePro: ${subject}`, text: notification.message });
    saved.emailStatus = result.sent ? 'sent' : 'failed';
    if (result.sent) saved.emailSentAt = new Date();
    await saved.save();
  } catch (error) {
    saved.emailStatus = 'failed';
    await saved.save();
    console.error('Notification email delivery failed.', { message: error.message });
  }
  return saved;
}
