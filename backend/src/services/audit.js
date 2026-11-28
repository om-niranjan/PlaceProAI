import AuditLog from '../models/AuditLog.js';

export function writeAudit(actor, action, entityType, entityId, metadata = {}) {
  return AuditLog.create({ actor: actor._id || actor, action, entityType, entityId: String(entityId || ''), metadata });
}
