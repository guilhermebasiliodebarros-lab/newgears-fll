const PREFIX = 'ng.training-draft.v1';
const LIMITS = { closing:{delivered:300,next:300,evidenceStatus:8,evidence:300}, evidence:{activity:30,text:500,source:500}, presentation:{delivered:300,learned:300,next:300} };
const schema = kind => LIMITS[kind.startsWith('evidence-') ? 'evidence' : kind];
const safePart = value => typeof value === 'string' && value.length > 0 && value.length <= 150;
const TTL = 48 * 60 * 60 * 1000;
export function trainingDraftKey(scope, kind) {
  if (!scope || !schema(kind) || ![scope.owner, scope.season, scope.day].every(safePart)) return null;
  return [PREFIX, scope.owner, scope.season, scope.day, kind].map(encodeURIComponent).join('/');
}
function filterFields(kind, fields) { return Object.fromEntries(Object.entries(schema(kind)||{}).filter(([key]) => typeof fields?.[key] === 'string').map(([key,max]) => [key, fields[key].slice(0,max)])); }
export function readTrainingDraft(storage, key, kind, now = Date.now()) {
  if (!key) return null;
  try { const item = JSON.parse(storage?.getItem(key) || 'null'); if (!item || item.key !== key || !safePart(item.id) || !Number.isFinite(item.savedAt) || item.savedAt > now || now-item.savedAt > TTL) { storage?.removeItem(key); return null; } return { id:item.id,fields:filterFields(kind,item.fields) }; } catch { return null; }
}
export function saveTrainingDraft(storage, key, kind, id, fields, now = Date.now()) {
  if (!storage || !key || !safePart(id)) return false;
  try { storage.setItem(key, JSON.stringify({ key,id,savedAt:now,fields:filterFields(kind,fields) })); return true; } catch { return false; }
}
export function removeTrainingDraft(storage, key) { try { if (key) storage?.removeItem(key); } catch { /* unavailable */ } }
