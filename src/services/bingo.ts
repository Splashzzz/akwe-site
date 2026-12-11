import { collection, deleteDoc, doc, getDocs, onSnapshot, query, runTransaction, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_BINGO, DEFAULT_GAME, DEFAULT_MANDATORY, DEFAULT_RANDOM, makeCard, normalize } from '../lib/defaults';
import type { BingoCard, BingoSettings, GameState, Profile, ScanRecord } from '../types';

export function watchBingo(uid: string, callbacks: { card: (value: BingoCard | null) => void; settings?: (value: BingoSettings) => void; game: (value: GameState) => void }) {
  const stopCard = onSnapshot(doc(db, 'bingoCards', uid), (snap) => callbacks.card(snap.exists() ? snap.data() as BingoCard : null));
  const stopSettings = callbacks.settings ? onSnapshot(doc(db, 'gameConfig', 'bingo'), (snap) => callbacks.settings?.(snap.exists() ? snap.data() as BingoSettings : DEFAULT_BINGO)) : () => undefined;
  const stopGame = onSnapshot(doc(db, 'gameState', 'bingo'), (snap) => callbacks.game(snap.exists() ? snap.data() as GameState : DEFAULT_GAME));
  return () => { stopCard(); stopSettings(); stopGame(); };
}

export async function scanPrompt(scannerId: string, targetUid: string, tileId: string) {
  if (!targetUid || !tileId) throw new Error('This QR code or tile is not valid.');
  if (targetUid === scannerId) throw new Error('You cannot scan your own QR code.');
  const cardRef = doc(db, 'bingoCards', scannerId);
  const targetRef = doc(db, 'userProfiles', targetUid);
  const scannerRef = doc(db, 'userProfiles', scannerId);
  const gameRef = doc(db, 'gameState', 'bingo');
  const scanRef = doc(db, 'scans', `${scannerId}_${tileId}`);
  const personRef = doc(db, 'cardPeople', `${scannerId}_${targetUid}`);
  let won = false;
  await runTransaction(db, async (tx) => {
    const [cardSnap, targetSnap, scannerSnap, gameSnap, scanSnap, personSnap] = await Promise.all([
      tx.get(cardRef), tx.get(targetRef), tx.get(scannerRef), tx.get(gameRef), tx.get(scanRef), tx.get(personRef),
    ]);
    if (!cardSnap.exists()) throw new Error('Your Bingo card is not ready yet.');
    if (!targetSnap.exists()) throw new Error('That QR code does not belong to a registered participant.');
    if (!scannerSnap.exists()) throw new Error('Your profile is not ready yet.');
    if (gameSnap.exists() && gameSnap.data().isLocked) throw new Error('Bingo has ended. The winner is locked in.');
    if (scanSnap.exists()) throw new Error('That Bingo tile is already complete.');
    if (personSnap.exists()) throw new Error('You already scanned this participant on your card.');
    const card = cardSnap.data() as BingoCard;
    if (card.scannedUserIds.includes(targetUid)) throw new Error('You already scanned this participant on your card.');
    const tile = card.tiles.find((item) => item.id === tileId);
    if (!tile || tile.kind === 'free' || card.tileCompletionMap[tileId]) throw new Error('Choose an available prompt tile first.');
    if (tile.kind === 'random' && card.mandatoryTileIds.some((mandatoryId) => !card.tileCompletionMap[mandatoryId])) {
      throw new Error('Complete all 4 mandatory prompts before unlocking random prompts.');
    }
    const target = targetSnap.data() as Profile;
    const scanner = scannerSnap.data() as Profile;
    const tileCompletionMap = { ...card.tileCompletionMap, [tileId]: true };
    const tileScannedUserMap = { ...card.tileScannedUserMap, [tileId]: targetUid };
    const scannedUserIds = [...card.scannedUserIds, targetUid];
    const completedTileIds = [...card.completedTileIds, tileId];
    const completedCount = Object.values(tileCompletionMap).filter(Boolean).length;
    tx.update(cardRef, { tileCompletionMap, tileScannedUserMap, scannedUserIds, completedTileIds, completedCount, lastCompletedTileId: tileId, lastScannedUserId: targetUid, updatedAt: serverTimestamp() });
    tx.set(scanRef, {
      scannerId, scannedUserId: targetUid, promptText: tile.text, isMandatory: tile.kind === 'mandatory',
      createdAt: serverTimestamp(), scannedUserAlias: target.alias, scannedUserName: target.fullName,
      scannedUserSection: target.section, tileId,
    });
    tx.set(personRef, { scannerId, scannedUserId: targetUid, createdAt: serverTimestamp() });
    if (completedCount === 9 && (!gameSnap.exists() || gameSnap.data().winnerId == null)) {
      tx.set(gameRef, { winnerId: scannerId, winnerName: scanner.fullName, winnerAlias: scanner.alias, wonAt: serverTimestamp(), isLocked: true });
      won = true;
    }
  });
  return { won };
}

export function watchScans(callback: (scans: ScanRecord[]) => void) {
  return onSnapshot(query(collection(db, 'scans')), (snap) => callback(snap.docs.map((item) => item.data() as ScanRecord)));
}

export async function saveBingoSettings(settings: BingoSettings) {
  const mandatoryPrompts = settings.mandatoryPrompts.map((s) => s.trim()).filter(Boolean).slice(0, 4);
  const randomByKey = new Map<string, string>();
  settings.randomPrompts.map((text) => text.trim()).filter(Boolean).forEach((text) => { if (!randomByKey.has(normalize(text))) randomByKey.set(normalize(text), text); });
  const randomPrompts = [...randomByKey.values()];
  if (mandatoryPrompts.length !== 4) throw new Error('Add exactly 4 mandatory prompts.');
  if (randomPrompts.length < 4) throw new Error('Add at least 4 random prompts.');
  await setDoc(doc(db, 'gameConfig', 'bingo'), { mandatoryPrompts, randomPrompts, updatedAt: serverTimestamp() });
}

export async function resetBingo() {
  const [profilesSnap, scansSnap, peopleSnap, configSnap] = await Promise.all([
    getDocs(collection(db, 'userProfiles')),
    getDocs(collection(db, 'scans')), getDocs(collection(db, 'cardPeople')),
    import('firebase/firestore').then(({ getDoc }) => getDoc(doc(db, 'gameConfig', 'bingo'))),
  ]);
  const config = configSnap.exists() ? configSnap.data() as BingoSettings : DEFAULT_BINGO;
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];
  profilesSnap.docs.forEach((profile) => ops.push((batch) => batch.set(doc(db, 'bingoCards', profile.id), makeCard(profile.id, config))));
  [...scansSnap.docs, ...peopleSnap.docs].forEach((item) => ops.push((batch) => batch.delete(item.ref)));
  for (let i = 0; i < ops.length; i += 400) {
    const batch = writeBatch(db); ops.slice(i, i + 400).forEach((operation) => operation(batch)); await batch.commit();
  }
  await setDoc(doc(db, 'gameState', 'bingo'), DEFAULT_GAME);
  return profilesSnap.size;
}

export async function ensureBingoConfig() {
  const ref = doc(db, 'gameConfig', 'bingo');
  const { getDoc } = await import('firebase/firestore');
  const snap = await getDoc(ref);
  if (!snap.exists()) await setDoc(ref, { mandatoryPrompts: DEFAULT_MANDATORY, randomPrompts: DEFAULT_RANDOM });
}

export async function removeScanRecord(id: string) { await deleteDoc(doc(db, 'scans', id)); }
