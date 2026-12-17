import { decodeDocument, firestoreRequest, firestoreValue, getRecord, listRecords } from '../reports/firebase.js';

export function managementFirestore(env) {
  return {
    get: (path) => getRecord(env, path),
    list: (path) => listRecords(env, path, 500),
    async assessments(root, from, through) {
      const fieldFilter = (op, value) => ({ fieldFilter: { field: { fieldPath: 'date' }, op, value: firestoreValue(value) } });
      const records = await firestoreRequest(env, root + ':runQuery', {
        method: 'POST',
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'trainingAssessments' }],
          where: { compositeFilter: { op: 'AND', filters: [fieldFilter('GREATER_THAN_OR_EQUAL', from), fieldFilter('LESS_THAN_OR_EQUAL', through)] } },
        } }),
      });
      return (records || []).filter((item) => item.document).map((item) => decodeDocument(item.document));
    },
    async dailyReviewDays(root) {
      const records = await firestoreRequest(env, root + ':runQuery', {
        method: 'POST',
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'trainingReviewDays' }],
          select: { fields: [{ fieldPath: 'date' }, { fieldPath: 'completedIds' }] },
        } }),
      });
      return (records || []).filter((item) => item.document).map((item) => decodeDocument(item.document));
    },
    async weeklyReviews(root, { week, makeupStudentId } = {}) {
      const fieldPath = week ? 'week' : 'makeupStudentId';
      const op = week || makeupStudentId ? 'EQUAL' : 'GREATER_THAN';
      const records = await firestoreRequest(env, root + ':runQuery', {
        method: 'POST',
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'trainingReviews' }],
          where: { fieldFilter: { field: { fieldPath }, op, value: firestoreValue(week || makeupStudentId || '') } },
        } }),
      });
      return (records || []).filter((item) => item.document).map((item) => decodeDocument(item.document));
    },
    async xpHistory(studentId, seasonId) {
      const filters = Object.entries({ studentId, seasonId }).map(([fieldPath, value]) => ({
        fieldFilter: { field: { fieldPath }, op: 'EQUAL', value: firestoreValue(value) },
      }));
      const records = await firestoreRequest(env, ':runQuery', {
        method: 'POST',
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'xpRecords' }],
          where: { compositeFilter: { op: 'AND', filters } },
        } }),
      });
      return (records || []).filter((item) => item.document).map((item) => decodeDocument(item.document));
    },
    async byDay(root, day) {
      const records = await firestoreRequest(env, root + ':runQuery', {
        method: 'POST',
        body: JSON.stringify({ structuredQuery: {
          from: [{ collectionId: 'days' }],
          where: { fieldFilter: { field: { fieldPath: 'date' }, op: 'EQUAL', value: firestoreValue(day) } },
        } }),
      });
      return (records || []).filter((item) => item.document).map((item) => decodeDocument(item.document));
    },
    async transaction(work) {
      const { transaction } = await firestoreRequest(env, ':beginTransaction', {
        method: 'POST', body: JSON.stringify({ options: { readWrite: {} } }),
      });
      const writes = [];
      const tx = {
        get: async (path) => {
          const data = await firestoreRequest(env, path + '?' + new URLSearchParams({ transaction }));
          return data ? decodeDocument(data) : null;
        },
        set(path, data, merge = false) {
          const fields = Object.fromEntries(Object.entries(data).filter(([key]) => key !== 'id' && !key.startsWith('_')).map(([key, value]) => [key, firestoreValue(value)]));
          writes.push({
            update: { name: 'projects/' + env.FIREBASE_PROJECT_ID + '/databases/(default)/documents/' + path, fields },
            ...(merge ? { updateMask: { fieldPaths: Object.keys(fields) }, currentDocument: { exists: true } } : {}),
          });
        },
      };
      let committed = false;
      try {
        const result = await work(tx);
        if (writes.length) {
          await firestoreRequest(env, ':commit', { method: 'POST', body: JSON.stringify({ transaction, writes }) });
          committed = true;
        }
        return result;
      } finally {
        if (!committed) await firestoreRequest(env, ':rollback', { method: 'POST', body: JSON.stringify({ transaction }) }).catch(() => {});
      }
    },
  };
}
