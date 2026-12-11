import type { BingoSettings, GameState, VoteSettings } from '../types';

export const DEFAULT_MANDATORY = [
  'Head Turner (Male)', 'Head Turner (Female)', 'Life of the party', 'Best Wrong event outfit',
];
export const DEFAULT_RANDOM = [
  'Can name every member of a K-pop group', 'Has built a PC from scratch', 'Shares your birth month',
  'Can solve a Rubik’s Cube', 'Has traveled to 3+ countries', 'Knows a secret campus shortcut',
  'Has a pet with a human name', 'Can sing the chorus of your favorite song', 'Has pulled an all-nighter for a project',
  'Is secretly great at dancing', 'Has the same phone wallpaper as you', 'Can recommend a comfort show',
  'Has won a coding competition', 'Knows how to play a musical instrument', 'Has a surprisingly niche hobby',
  'Can speak three languages', 'Has the best food recommendation nearby', 'Once met someone famous',
  'Has a dream job outside of tech', 'Can do a convincing celebrity impression',
];
export const DEFAULT_BINGO: BingoSettings = { mandatoryPrompts: DEFAULT_MANDATORY, randomPrompts: DEFAULT_RANDOM };
export const DEFAULT_GAME: GameState = { winnerId: null, winnerName: null, winnerAlias: null, isLocked: false };
export const DEFAULT_VOTING: VoteSettings = { isOpen: true, closesAt: null, showCounts: true };

export function shuffled<T>(values: T[]): T[] {
  const list = [...values];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

export function makeCard(uid: string, settings: BingoSettings) {
  const mandatory = settings.mandatoryPrompts.slice(0, 4);
  while (mandatory.length < 4) mandatory.push(DEFAULT_MANDATORY[mandatory.length]);
  const uniqueRandom = new Map<string, string>();
  settings.randomPrompts.map((text) => text.trim()).filter(Boolean).forEach((text) => { if (!uniqueRandom.has(normalize(text))) uniqueRandom.set(normalize(text), text); });
  const random = shuffled([...uniqueRandom.values()]).slice(0, 4);
  let fallbackIndex = 0;
  while (random.length < 4) {
    const candidate = DEFAULT_RANDOM[fallbackIndex++ % DEFAULT_RANDOM.length];
    if (!random.some((item) => normalize(item) === normalize(candidate))) random.push(candidate);
  }
  const prompts = shuffled([
    ...mandatory.map((text, i) => ({ id: `m-${i}`, kind: 'mandatory' as const, text, completed: false })),
    ...random.map((text, i) => ({ id: `r-${i}`, kind: 'random' as const, text, completed: false })),
  ]);
  const freeAt = Math.floor(Math.random() * 9);
  const tiles = [...prompts.slice(0, freeAt), { id: 'free', kind: 'free' as const, text: 'Your QR · Free tile', completed: true }, ...prompts.slice(freeAt)];
  return {
    uid, tiles,
    tilePromptMap: Object.fromEntries(tiles.map((tile) => [tile.id, tile.text])),
    tileKindMap: Object.fromEntries(tiles.map((tile) => [tile.id, tile.kind])),
    tileCompletionMap: Object.fromEntries(tiles.map((tile) => [tile.id, tile.kind === 'free'])),
    tileScannedUserMap: Object.fromEntries(tiles.map((tile) => [tile.id, null])),
    mandatoryTileIds: tiles.filter((tile) => tile.kind === 'mandatory').map((tile) => tile.id),
    completedCount: 1, completedTileIds: ['free'], scannedUserIds: [],
    lastCompletedTileId: null, lastScannedUserId: null, updatedAt: new Date(),
  };
}

export function normalize(value: string) { return value.trim().toLowerCase().replace(/\s+/g, ' '); }
export function claimId(value: string) { return `k_${normalize(value)}`; }
