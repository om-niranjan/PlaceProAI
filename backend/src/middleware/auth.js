import { getAuth } from 'firebase-admin/auth';
import User from '../models/User.js';

function tokenProjectId(token) {
  try {
    const payload = token.split('.')[1];
    if (!payload) return null;
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')).aud || null;
  } catch {
    return null;
  }
}

async function verifyIdentity(req) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '');
  if (!token) throw Object.assign(new Error('Authentication required'), { status: 401 });

  const auth = getAuth();
  const expectedProjectId = auth.app.options.projectId;
  const issuedProjectId = tokenProjectId(token);

  // This is a diagnostic only; Firebase Admin still verifies the signature below.
  if (expectedProjectId && issuedProjectId && issuedProjectId !== expectedProjectId) {
    throw Object.assign(
      new Error(`Firebase project mismatch: this API expects "${expectedProjectId}", but the sign-in token belongs to "${issuedProjectId}". Update the backend Firebase project configuration.`),
      { status: 401 },
    );
  }

  return auth.verifyIdToken(token);
}

export async function identity(req, _res, next) {
  try {
    req.identity = await verifyIdentity(req);
    next();
  } catch (error) {
    next(error.status ? error : Object.assign(new Error('Invalid session. Sign in again.'), { status: 401 }));
  }
}

export async function auth(req, _res, next) {
  try {
    req.identity = req.identity || await verifyIdentity(req);
    req.user = await User.findOne({ firebaseUid: req.identity.uid, active: true });
    if (!req.user) throw Object.assign(new Error('Account unavailable'), { status: 403 });
    next();
  } catch (error) {
    next(error.status ? error : Object.assign(new Error('Invalid session. Sign in again.'), { status: 401 }));
  }
}

export const role = (...roles) => (req, _res, next) => (
  roles.includes(req.user.role) ? next() : next(Object.assign(new Error('Forbidden'), { status: 403 }))
);
