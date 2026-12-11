import 'dotenv/config';
import mongoose from 'mongoose';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import User from '../src/models/User.js';
import AuditLog from '../src/models/AuditLog.js';

const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const projectId = process.env.FIREBASE_PROJECT_ID || 'placeproai-9fb24';

if (!email) throw new Error('Set ADMIN_EMAIL to the trusted Firebase account that should receive the first admin role.');
if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required.');

let serviceAccount;
if (process.env.FIREBASE_SERVICE_ACCOUNT_JSON) {
  serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
} else if (process.env.FIREBASE_SERVICE_ACCOUNT_FILE) {
  serviceAccount = JSON.parse(await readFile(resolve(process.env.FIREBASE_SERVICE_ACCOUNT_FILE), 'utf8'));
} else {
  throw new Error('FIREBASE_SERVICE_ACCOUNT_JSON or FIREBASE_SERVICE_ACCOUNT_FILE is required.');
}

if (serviceAccount.project_id && serviceAccount.project_id !== projectId) {
  throw new Error(`Firebase service credential project does not match ${projectId}.`);
}

if (!getApps().length) initializeApp({ credential: cert(serviceAccount), projectId });

try {
  await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 15000 });
  const identity = await getAuth().getUserByEmail(email);
  const existing = await User.findOne({ firebaseUid: identity.uid });
  const activeAdminCount = await User.countDocuments({ role: 'admin', active: true });

  if (activeAdminCount > 0 && !(existing?.role === 'admin' && existing.active)) {
    throw new Error('An active admin already exists. Use the Admin dashboard to change roles.');
  }

  const admin = await User.findOneAndUpdate(
    { firebaseUid: identity.uid },
    { $set: { email, name: identity.displayName || existing?.name || email, role: 'admin', active: true } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );

  await AuditLog.create({
    actor: admin._id,
    action: 'first_admin_bootstrapped',
    entityType: 'User',
    entityId: String(admin._id),
    metadata: { email },
  });

  console.log(`Admin role configured for ${email} in ${mongoose.connection.name}.`);
} finally {
  await mongoose.disconnect();
}
