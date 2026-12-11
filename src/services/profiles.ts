import { doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_BINGO, makeCard, normalize, claimId } from '../lib/defaults';
import type { Profile } from '../types';

export interface ProfileInput { fullName: string; section: string; alias: string; }

export async function saveProfile(uid: string, email: string, input: ProfileInput) {
  const fullName = input.fullName.trim().replace(/\s+/g, ' ');
  const section = input.section.trim().replace(/\s+/g, ' ');
  const alias = input.alias.trim().replace(/\s+/g, ' ');
  const nameKey = normalize(fullName);
  const aliasKey = normalize(alias);
  if (!fullName || !section || !alias) throw new Error('Full Name, Section, and Alias are required.');
  if (/[\/\\]/.test(fullName) || /[\/\\]/.test(alias)) throw new Error('Full Name and Alias cannot contain slashes.');
  const profileRef = doc(db, 'userProfiles', uid);
  const nameRef = doc(db, 'nameClaims', claimId(fullName));
  const aliasRef = doc(db, 'aliasClaims', claimId(alias));
  const cardRef = doc(db, 'bingoCards', uid);
  const configRef = doc(db, 'gameConfig', 'bingo');
  const gameRef = doc(db, 'gameState', 'bingo');

  await runTransaction(db, async (tx) => {
    const [oldProfileSnap, nameSnap, aliasSnap, configSnap, cardSnap, gameSnap] = await Promise.all([
      tx.get(profileRef), tx.get(nameRef), tx.get(aliasRef), tx.get(configRef), tx.get(cardRef), tx.get(gameRef),
    ]);
    const old = oldProfileSnap.exists() ? oldProfileSnap.data() as Profile : null;
    if (nameSnap.exists() && nameSnap.data().uid !== uid) throw new Error('That Full Name is already in use. Try adding a middle initial or checking the spelling.');
    if (aliasSnap.exists() && aliasSnap.data().uid !== uid) throw new Error('That Alias is already taken. Choose another Alias.');
    const config = configSnap.exists() ? configSnap.data() : DEFAULT_BINGO;
    const profile = {
      uid, email: old?.email ?? email, fullName, nameKey, section, alias, aliasKey,
      isAdmin: old?.isAdmin === true, createdAt: old?.createdAt ?? serverTimestamp(), updatedAt: serverTimestamp(),
    };
    tx.set(nameRef, { uid, key: nameKey });
    tx.set(aliasRef, { uid, key: aliasKey });
    if (old && old.nameKey !== nameKey) tx.delete(doc(db, 'nameClaims', claimId(old.nameKey)));
    if (old && old.aliasKey !== aliasKey) tx.delete(doc(db, 'aliasClaims', claimId(old.aliasKey)));
    tx.set(profileRef, profile);
    if (!cardSnap.exists()) tx.set(cardRef, makeCard(uid, config));
    if (!gameSnap.exists()) tx.set(gameRef, { winnerId: null, winnerName: null, winnerAlias: null, isLocked: false });
  });
}

export async function getProfile(uid: string) {
  const { getDoc } = await import('firebase/firestore');
  const snap = await getDoc(doc(db, 'userProfiles', uid));
  return snap.exists() ? snap.data() as Profile : null;
}
