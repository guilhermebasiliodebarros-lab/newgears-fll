import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, onSnapshot, orderBy, query, where } from 'firebase/firestore';
import { db, FIREBASE_AUTH_ENABLED } from '../firebase';

const EMPTY = { reports: [], readIds: new Set(), recipients: [], error: '', reportsReady: false, reportsServerReady:false, readsReady: false, recipientsReady: false };

export default function useWeeklyReports(user) {
  const [snapshotState, setSnapshotState] = useState(EMPTY);
  const [retryCount, setRetryCount] = useState(0);
  const uid = user?.uid || '', role = user?.type || '', studentId = user?.studentId || '';
  const enabled = FIREBASE_AUTH_ENABLED && Boolean(uid) && (role === 'admin' || (role === 'student' && Boolean(studentId)));
  const identity = `${uid}:${role}:${studentId}:${retryCount}`;
  const state = enabled && snapshotState.identity === identity ? snapshotState : EMPTY;
  const { reports, readIds, recipients, error } = state;
  const loading = enabled && !error && (!state.reportsReady || !state.readsReady || (role === 'admin' && !state.recipientsReady));
  useEffect(() => {
    if (!enabled) return undefined;
    let active = true;
    const update = (partial) => {
      if (active) setSnapshotState((current) => ({ ...(current.identity === identity ? current : EMPTY), identity, ...partial }));
    };
    const fail = () => update({ error: 'Não foi possível carregar os relatórios. Tente novamente; se continuar, peça ao técnico para conferir as permissões do Firestore.' });
    const subscriptions = [
      onSnapshot(query(collection(db, 'weeklyReports'), ...(role==='student'?[where('userId','==',uid),where('studentId','==',studentId)]:[]), orderBy('createdAt', 'desc')), {includeMetadataChanges:true}, (snapshot) => update({ reports: snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })).filter(report=>report.status!=='withdrawn'), reportsReady: true, reportsServerReady:!snapshot.metadata.fromCache&&!snapshot.metadata.hasPendingWrites }), (error)=>{update({reportsServerReady:false});fail(error);}),
      onSnapshot(collection(db, 'weeklyReportReads', uid, 'reports'), (snapshot) => update({ readIds: new Set(snapshot.docs.map((doc) => doc.id)), readsReady: true }), fail),
    ];
    if (role === 'admin') subscriptions.push(onSnapshot(collection(db, 'weeklyReportRecipients'), (snapshot) => update({ recipients: snapshot.docs.map((doc) => ({ ...doc.data(), id: doc.id })), recipientsReady: true }), fail));
    return () => { active = false; subscriptions.forEach((unsubscribe) => unsubscribe()); };
  }, [enabled, identity, uid, role, studentId]);
  const unreadReports = useMemo(() => reports.filter((report) => report.userId !== uid && !readIds.has(report.id)), [reports, readIds, uid]);
  const retry = useCallback(() => setRetryCount((value) => value + 1), []);
  return { reports, readIds, recipients, unreadReports, loading, error, retry, enabled, reportsServerReady: enabled&&!error&&state.reportsServerReady };
}
