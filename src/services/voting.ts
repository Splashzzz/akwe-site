import { collection, deleteDoc, doc, onSnapshot, orderBy, query, runTransaction, serverTimestamp, setDoc, Timestamp, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_VOTING } from '../lib/defaults';
import type { Category, Profile, VoteSettings } from '../types';

export function watchVoting(callbacks: { categories: (items: Category[]) => void; settings: (settings: VoteSettings) => void }) {
  const stopCats = onSnapshot(query(collection(db, 'categories'), orderBy('name')), (snap) => callbacks.categories(snap.docs.map((item) => ({ id: item.id, ...item.data() }) as Category)));
  const stopSettings = onSnapshot(doc(db, 'votingSettings', 'main'), (snap) => callbacks.settings(snap.exists() ? snap.data() as VoteSettings : DEFAULT_VOTING));
  return () => { stopCats(); stopSettings(); };
}

export function watchVotes(uid: string, showAll: boolean, callback: (items: Record<string, string>) => void) {
  const votesQuery = showAll ? query(collection(db, 'votes')) : query(collection(db, 'votes'), where('voterUid', '==', uid));
  return onSnapshot(votesQuery, (snap) => {
    const items: Record<string, string> = {};
    snap.docs.forEach((item) => { const data = item.data(); items[`${data.categoryId}:${data.voterUid}`] = data.nomineeUid; });
    callback(items);
  });
}

export function watchParticipants(callback: (items: Profile[]) => void) {
  return onSnapshot(query(collection(db, 'userProfiles'), orderBy('fullName')), (snap) => callback(snap.docs.map((item) => item.data() as Profile)));
}

export async function castVote(categoryId: string, voterUid: string, nomineeUid: string) {
  const settingsRef = doc(db, 'votingSettings', 'main');
  const categoryRef = doc(db, 'categories', categoryId);
  const voterRef = doc(db, 'userProfiles', voterUid);
  const nomineeRef = doc(db, 'userProfiles', nomineeUid);
  const voteRef = doc(db, 'votes', `${categoryId}_${voterUid}`);
  await runTransaction(db, async (tx) => {
    const [settingsSnap, categorySnap, voterSnap, nomineeSnap] = await Promise.all([
      tx.get(settingsRef), tx.get(categoryRef), tx.get(voterRef), tx.get(nomineeRef),
    ]);
    const settings = settingsSnap.exists() ? settingsSnap.data() as VoteSettings : DEFAULT_VOTING;
    const closesAt = settings.closesAt instanceof Timestamp ? settings.closesAt.toMillis() : null;
    if (!settings.isOpen || (closesAt !== null && closesAt <= Date.now())) throw new Error('Voting is closed.');
    if (!categorySnap.exists() || categorySnap.data().active !== true) throw new Error('This award category is no longer open.');
    if (!voterSnap.exists() || !nomineeSnap.exists()) throw new Error('Choose a registered participant.');
    if (voterUid === nomineeUid) throw new Error('You cannot vote for yourself.');
    tx.set(voteRef, { categoryId, voterUid, nomineeUid, updatedAt: serverTimestamp() });
  });
}

export async function saveVoteSettings(settings: Omit<VoteSettings, 'closesAt'> & { closesAt: Timestamp | Date | null }) {
  const closesAt = settings.closesAt ? (settings.closesAt instanceof Timestamp ? settings.closesAt : Timestamp.fromDate(settings.closesAt as unknown as Date)) : null;
  await setDoc(doc(db, 'votingSettings', 'main'), { ...settings, closesAt, updatedAt: serverTimestamp() });
}

export async function saveCategory(id: string | null, name: string) {
  const trimmed = name.trim();
  if (!trimmed) throw new Error('Enter a category name.');
  const categoryId = id || crypto.randomUUID();
  await setDoc(doc(db, 'categories', categoryId), { name: trimmed, active: true, updatedAt: serverTimestamp() }, { merge: true });
}

export async function removeCategory(id: string) { await deleteDoc(doc(db, 'categories', id)); }
