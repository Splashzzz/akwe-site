import type { Timestamp } from 'firebase/firestore';

export interface Profile {
  uid: string;
  email: string;
  fullName: string;
  nameKey: string;
  section: string;
  alias: string;
  aliasKey: string;
  isAdmin: boolean;
  createdAt?: Timestamp;
}

export interface BingoTile {
  id: string;
  kind: 'free' | 'mandatory' | 'random';
  text: string;
  completed: boolean;
  scannedUserId?: string;
  scannedUserAlias?: string;
  scannedUserName?: string;
  scannedUserSection?: string;
}

export interface BingoCard {
  uid: string;
  tiles: BingoTile[];
  tilePromptMap: Record<string, string>;
  tileKindMap: Record<string, 'free' | 'mandatory' | 'random'>;
  tileCompletionMap: Record<string, boolean>;
  tileScannedUserMap: Record<string, string | null>;
  mandatoryTileIds: string[];
  lastCompletedTileId: string | null;
  lastScannedUserId: string | null;
  completedCount: number;
  completedTileIds: string[];
  scannedUserIds: string[];
  updatedAt?: Timestamp;
}

export interface BingoSettings {
  mandatoryPrompts: string[];
  randomPrompts: string[];
}

export interface GameState {
  winnerId: string | null;
  winnerName: string | null;
  winnerAlias: string | null;
  wonAt?: Timestamp;
  isLocked: boolean;
}

export interface Category { id: string; name: string; active: boolean; }
export interface VoteSettings { isOpen: boolean; closesAt: Timestamp | null; showCounts: boolean; }
export interface ScanRecord {
  scannerId: string;
  scannedUserId: string;
  promptText: string;
  isMandatory: boolean;
  createdAt: Timestamp;
  scannedUserAlias?: string;
  scannedUserName?: string;
  scannedUserSection?: string;
  tileId?: string;
}

export type Tab = 'bingo' | 'vote' | 'leaderboard' | 'profile' | 'admin';
