import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Award, Camera, Check, ChevronRight, Clock3, Crown, LockKeyhole, Pencil, Plus, QrCode, RotateCcw, Save, Search, Settings2, Shield, Sparkles, Trophy, Trash2, Vote } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { collection, doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { DEFAULT_BINGO, DEFAULT_GAME, DEFAULT_VOTING } from '../lib/defaults';
import { errorMessage, initials, timestampDate } from '../lib/format';
import type { BingoCard, BingoSettings, Category, GameState, Profile, ScanRecord, VoteSettings } from '../types';
import { watchBingo, watchScans, scanPrompt, saveBingoSettings, resetBingo } from '../services/bingo';
import { castVote, removeCategory, saveCategory, saveVoteSettings, watchParticipants, watchVoting, watchVotes } from '../services/voting';
import { useToast } from '../context';
import { Modal } from '../components/Modal';
import { ScannerModal } from '../components/ScannerModal';
import { ProfileSetup } from './ProfileSetup';

function personMeta(person: Profile) { return `${person.fullName} · ${person.section}`; }
function PublicQrModal({ uid, profile, onClose }: { uid: string; profile: Profile; onClose: () => void }) {
  return <Modal title="Your personal QR" onClose={onClose}>
    <div className="qr-large"><QRCodeSVG value={`ce-party:v1:${uid}`} size={276} level="H" includeMargin bgColor="#ffffff" fgColor="#08080e" /></div>
    <div className="qr-identity"><span className="avatar avatar-small">{initials(profile.fullName)}</span><div><strong>{profile.alias}</strong><span>{personMeta(profile)}</span></div></div>
    <p className="scanner-hint">Keep this screen bright while classmates scan.</p>
  </Modal>;
}

export function BingoPage({ uid, profile }: { uid: string; profile: Profile }) {
  const [card, setCard] = useState<BingoCard | null>(null);
  const [game, setGame] = useState<GameState>(DEFAULT_GAME);
  const [people, setPeople] = useState<Profile[]>([]);
  const [activeTile, setActiveTile] = useState<{ id: string; text: string } | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => watchBingo(uid, { card: setCard, game: setGame }), [uid]);
  useEffect(() => watchParticipants(setPeople), []);
  const peopleById = useMemo(() => Object.fromEntries(people.map((person) => [person.uid, person])), [people]);
  const randomLocked = !!card?.mandatoryTileIds.some((tileId) => !card.tileCompletionMap[tileId]);
  const completed = card ? Object.values(card.tileCompletionMap).filter(Boolean).length : 0;
  const onScan = useCallback(async (raw: string) => {
    if (!activeTile) return;
    const targetUid = raw.startsWith('ce-party:v1:') ? raw.slice('ce-party:v1:'.length) : '';
    if (!targetUid || targetUid.includes(':') || targetUid.includes('/')) { toast('That is not a valid party QR code.', 'error'); setActiveTile(null); return; }
    setBusy(true);
    try {
      const result = await scanPrompt(uid, targetUid, activeTile.id);
      toast(result.won ? 'Blackout! You are the Bingo winner 🎉' : `Found ${activeTile.text}!`, 'success');
    } catch (error) { toast(errorMessage(error), 'error'); }
    finally { setBusy(false); setActiveTile(null); }
  }, [activeTile, toast, uid]);

  return <div className="page-stack">
    <section className="page-heading"><div><span className="eyebrow">ROUND 01 · MEET THE CREW</span><h1>Human <em>Bingo</em></h1><p>Find your people. One scan at a time.</p></div><div className="heading-pill"><span className="pulse-dot" /> {completed}/9 <small>filled</small></div></section>
    {game.isLocked && game.winnerAlias && <div className="winner-strip"><div className="winner-crown"><Trophy size={19} /></div><div><span>BLACKOUT WINNER</span><strong>{game.winnerAlias} <small>· {game.winnerName}</small></strong></div><Sparkles size={18} className="winner-sparkle" /></div>}
    <section className="bingo-card-frame">
      <div className="card-meta"><span><span className="online-indicator" /> YOUR PERSONAL CARD</span><span>3 × 3</span></div>
      {card ? <div className="bingo-grid">{card.tiles.map((tile) => {
        const tileDone = card.tileCompletionMap[tile.id] ?? tile.completed;
        const scanned = card.tileScannedUserMap[tile.id] ? peopleById[card.tileScannedUserMap[tile.id]!] : undefined;
        const locked = tile.kind === 'random' && randomLocked;
        return <button type="button" key={tile.id} className={`bingo-tile ${tile.kind === 'free' ? 'tile-free' : ''} ${tileDone && tile.kind !== 'free' ? 'tile-complete' : ''} ${locked ? 'tile-locked' : ''} ${tile.kind === 'mandatory' ? 'tile-mandatory' : ''}`} onClick={() => {
          if (tile.kind === 'free') { setShowQr(true); return; }
          if (locked) { toast('Complete the 4 mandatory prompts first.', 'info'); return; }
          if (!tileDone) setActiveTile({ id: tile.id, text: tile.text });
        }} disabled={tileDone && tile.kind !== 'free' || game.isLocked && tile.kind !== 'free'}>
          {tile.kind === 'free' ? <><span className="tile-tag">YOUR QR · FREE</span><QRCodeSVG value={`ce-party:v1:${uid}`} size={56} level="M" bgColor="transparent" fgColor="#d9ff79" /><span className="tile-alias">{profile.alias}</span><span className="tile-sub">Tap to enlarge</span></> : <>
            <span className="tile-tag">{tile.kind === 'mandatory' ? 'MUST FIND' : 'BONUS FIND'}</span>
            {locked ? <><LockKeyhole className="tile-lock-icon" size={18} /><span className="tile-text">Complete the 4 mandatory prompts first</span></> : <><span className="tile-text">{tile.text}</span>{tileDone ? <span className="tile-person"><Check size={13} /> {scanned?.alias ?? 'Classmate'}<small>{scanned ? personMeta(scanned) : 'Profile loading…'}</small></span> : <span className="tile-action"><Camera size={13} /> Tap to scan</span>}</>}
          </>}
        </button>;
      })}</div> : <div className="loading-card">Creating your unique card…</div>}
      <div className="card-foot"><span><LockKeyhole size={14} /> Random tiles unlock after all four must-finds.</span><span>{Math.max(0, completed - 1)}/8 scans</span></div>
    </section>
    <section className="info-banner"><div className="info-icon"><QrCode size={18} /></div><div><strong>Bring your QR into the room.</strong><p>Scan a classmate for each prompt. You can only meet each person once.</p></div><ChevronRight size={16} /></section>
    {activeTile && <ScannerModal prompt={activeTile.text} onScan={(value) => void onScan(value)} onClose={() => setActiveTile(null)} />}
    {showQr && <PublicQrModal uid={uid} profile={profile} onClose={() => setShowQr(false)} />}
    {busy && <div className="busy-cover"><div className="spinner" />Saving your scan…</div>}
  </div>;
}

function effectiveVotingOpen(settings: VoteSettings) {
  const closesAt = timestampDate(settings.closesAt);
  return settings.isOpen && (!closesAt || closesAt.getTime() > Date.now());
}
function localDateInput(value: VoteSettings['closesAt']) {
  const date = timestampDate(value); if (!date) return '';
  const offset = date.getTimezoneOffset(); return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 16);
}

export function VotePage({ uid, isAdmin }: { uid: string; isAdmin: boolean }) {
  const [categories, setCategories] = useState<Category[]>([]);
  const [settings, setSettings] = useState<VoteSettings>(DEFAULT_VOTING);
  const [people, setPeople] = useState<Profile[]>([]);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [clock, setClock] = useState(Date.now());
  const [queryText, setQueryText] = useState('');
  const [saving, setSaving] = useState('');
  const toast = useToast();
  useEffect(() => watchVoting({ categories: setCategories, settings: setSettings }), []);
  useEffect(() => watchParticipants(setPeople), []);
  useEffect(() => watchVotes(uid, isAdmin || settings.showCounts, setVotes), [uid, isAdmin, settings.showCounts]);
  useEffect(() => { const id = window.setInterval(() => setClock(Date.now()), 1000); return () => window.clearInterval(id); }, []);
  const isOpen = effectiveVotingOpen(settings);
  const deadline = timestampDate(settings.closesAt);
  const filtered = people.filter((person) => person.uid !== uid && `${person.fullName} ${person.alias} ${person.section}`.toLowerCase().includes(queryText.toLowerCase()));
  const tally = useMemo(() => {
    const result: Record<string, number> = {};
    Object.entries(votes).forEach(([key, nominee]) => { if (key.includes(':')) { const category = key.split(':')[0]; const tallyKey = `${category}:${nominee}`; result[tallyKey] = (result[tallyKey] ?? 0) + 1; } });
    return result;
  }, [votes]);
  async function choose(category: Category, nominee: Profile) {
    setSaving(category.id);
    try { await castVote(category.id, uid, nominee.uid); toast(`Your vote for ${category.name} is in.`, 'success'); }
    catch (error) { toast(errorMessage(error), 'error'); }
    finally { setSaving(''); }
  }
  const remaining = deadline ? Math.max(0, deadline.getTime() - clock) : null;
  const countdown = remaining === null ? null : `${String(Math.floor(remaining / 3600000)).padStart(2, '0')}:${String(Math.floor((remaining % 3600000) / 60000)).padStart(2, '0')}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, '0')}`;

  return <div className="page-stack">
    <section className="page-heading"><div><span className="eyebrow">ROUND 02 · THE PEOPLE'S CHOICE</span><h1>Cast your <em>vote</em></h1><p>One pick per award. Change it anytime while voting is open.</p></div><div className={`heading-pill ${isOpen ? 'pill-live' : 'pill-closed'}`}><span className="pulse-dot" />{isOpen ? 'VOTING OPEN' : 'VOTING CLOSED'}</div></section>
    {deadline && <div className={`countdown-panel ${!isOpen ? 'countdown-closed' : ''}`}><Clock3 size={18} /><div><span>{isOpen ? 'TIME LEFT TO VOTE' : remaining === 0 ? 'VOTING WINDOW ENDED' : 'VOTING CLOSED BY HOST'}</span><strong>{countdown}</strong></div><span className="countdown-label">{isOpen ? 'UNTIL CLOSE' : remaining === 0 ? 'CLOSED' : 'PAUSED'}</span></div>}
    {!isOpen && <div className="closed-note"><LockKeyhole size={17} /><span><strong>Voting is closed.</strong> Your submitted votes are locked.</span></div>}
    <div className="vote-search"><Search size={17} /><input value={queryText} onChange={(event) => setQueryText(event.target.value)} placeholder="Find a classmate by name, Alias, or section" /></div>
    {categories.filter((category) => category.active).length === 0 ? <div className="empty-state"><Award size={25} /><h3>The ballot is warming up.</h3><p>Your host will add award categories soon.</p></div> : <div className="category-list">{categories.filter((category) => category.active).map((category, index) => {
      const selected = votes[`${category.id}:${uid}`];
      const ranking = people.map((person) => ({ person, count: tally[`${category.id}:${person.uid}`] ?? 0 })).filter((item) => item.count > 0).sort((a, b) => b.count - a.count);
      return <section className="category-card" key={category.id}>
        <div className="category-heading"><div className="category-number">0{index + 1}</div><div><span className="eyebrow">AWARD CATEGORY</span><h2>{category.name}</h2></div>{settings.showCounts && <span className="category-total"><Vote size={14} /> {ranking.reduce((sum, item) => sum + item.count, 0)} votes</span>}</div>
        {selected && <div className="your-pick"><Check size={14} /><span>Your pick: <strong>{people.find((person) => person.uid === selected)?.alias ?? 'Saved'}</strong></span>{isOpen && <small>You can change your pick below</small>}</div>}
        <div className="nominee-list">{filtered.map((person) => {
          const isSelected = selected === person.uid; const count = tally[`${category.id}:${person.uid}`] ?? 0;
          return <button className={`nominee-row ${isSelected ? 'nominee-selected' : ''}`} key={person.uid} disabled={!isOpen || saving === category.id} onClick={() => void choose(category, person)}>
            <span className="avatar">{initials(person.fullName)}</span><span className="nominee-identity"><strong>{person.alias}</strong><small>{personMeta(person)}</small></span>
            {settings.showCounts && <span className="nominee-count">{count}</span>}{isSelected ? <span className="selected-mark"><Check size={16} /></span> : <span className="select-circle" />}
          </button>;
        })}{filtered.length === 0 && <p className="no-results">No classmates match that search.</p>}</div>
        {settings.showCounts && ranking.length > 0 && <div className="mini-leaders"><span>LEADING THE VOTE</span>{ranking.slice(0, 3).map(({ person, count }, rank) => <b key={person.uid}>{rank + 1}. {person.alias} <small>({count})</small></b>)}</div>}
      </section>;
    })}</div>}
  </div>;
}

export function LeaderboardPage({ uid, isAdmin }: { uid: string; isAdmin: boolean }) {
  const [settings, setSettings] = useState<BingoSettings>(DEFAULT_BINGO);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [voteSettings, setVoteSettings] = useState<VoteSettings>(DEFAULT_VOTING);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [people, setPeople] = useState<Profile[]>([]);
  const [game, setGame] = useState<GameState>(DEFAULT_GAME);
  useEffect(() => watchScans(setScans), []);
  useEffect(() => watchVoting({ categories: setCategories, settings: setVoteSettings }), []);
  useEffect(() => watchParticipants(setPeople), []);
  useEffect(() => onSnapshot(doc(db, 'gameConfig', 'bingo'), (snap) => setSettings(snap.exists() ? snap.data() as BingoSettings : DEFAULT_BINGO)), []);
  useEffect(() => onSnapshot(doc(db, 'gameState', 'bingo'), (snap) => setGame(snap.exists() ? snap.data() as GameState : DEFAULT_GAME)), []);
  useEffect(() => watchVotes(uid, isAdmin || voteSettings.showCounts, setVotes), [uid, isAdmin, voteSettings.showCounts]);
  const participantById = useMemo(() => Object.fromEntries(people.map((person) => [person.uid, person])), [people]);
  const promptResults = settings.mandatoryPrompts.map((prompt) => {
    const counts: Record<string, number> = {};
    scans.filter((scan) => scan.isMandatory && scan.promptText === prompt).forEach((scan) => { counts[scan.scannedUserId] = (counts[scan.scannedUserId] ?? 0) + 1; });
    return { prompt, count: Object.values(counts).reduce((sum, value) => sum + value, 0), people: Object.entries(counts).map(([id, count]) => ({ person: participantById[id], count })).filter((item) => item.person).sort((a, b) => b.count - a.count).slice(0, 5) };
  });
  const voteRows = categories.filter((category) => category.active).map((category) => {
    const counts: Record<string, number> = {};
    Object.entries(votes).forEach(([key, nominee]) => { if (key.startsWith(`${category.id}:`)) counts[nominee] = (counts[nominee] ?? 0) + 1; });
    return { category, rows: Object.entries(counts).map(([id, count]) => ({ person: participantById[id], count })).filter((item) => item.person).sort((a, b) => b.count - a.count).slice(0, 5) };
  });

  return <div className="page-stack"><section className="page-heading"><div><span className="eyebrow">THE NAMES TO KNOW</span><h1>Live <em>leaderboards</em></h1><p>Who’s making the rounds and taking home the votes.</p></div><div className="heading-pill pill-live"><span className="pulse-dot" /> UPDATING LIVE</div></section>
    {game.winnerId && <div className="grand-winner"><div className="grand-trophy"><Trophy size={25} /></div><div><span>OFFICIAL HUMAN BINGO WINNER</span><h2>{game.winnerAlias} <small>· {game.winnerName}</small></h2></div><Sparkles size={21} /></div>}
    <section className="leader-section"><div className="section-title"><div className="section-title-icon lime"><QrCode size={18} /></div><div><span className="eyebrow">MEET THE MAIN CHARACTERS</span><h2>Must-find prompts</h2></div></div>
      <div className="leader-grid">{promptResults.map((result, index) => <article className="leader-card" key={result.prompt}><div className="leader-card-top"><span className="leader-rank-label">MUST-FIND 0{index + 1}</span><span className="leader-score">{result.count} <small>scans</small></span></div><h3>{result.prompt}</h3>{result.people.length ? result.people.map(({ person, count }, rank) => <div className={`leader-row ${rank === 0 ? 'leader-first' : ''}`} key={person.uid}><span className="rank-number">{rank + 1}</span><span className="avatar avatar-small">{initials(person.fullName)}</span><span className="nominee-identity"><strong>{person.alias}</strong><small>{personMeta(person)}</small></span><b>{count}</b></div>) : <p className="leader-empty">The first scan is up for grabs.</p>}</article>)}</div>
    </section>
    {voteSettings.showCounts || isAdmin ? <section className="leader-section"><div className="section-title"><div className="section-title-icon coral"><Award size={18} /></div><div><span className="eyebrow">THE CLASS HAS SPOKEN</span><h2>Awards voting</h2></div></div>
      {voteRows.length ? <div className="vote-leader-grid">{voteRows.map(({ category, rows }) => <article className="vote-leader-card" key={category.id}><div className="vote-leader-header"><span><Award size={16} /></span><h3>{category.name}</h3></div>{rows.length ? rows.map(({ person, count }, rank) => <div className="vote-result-row" key={person.uid}><span className={`medal medal-${rank}`}>{rank + 1}</span><span><strong>{person.alias}</strong><small>{person.fullName}</small></span><b>{count} <small>votes</small></b></div>) : <p className="leader-empty">Votes are just getting started.</p>}</article>)}</div> : <div className="empty-state">The award ballot is opening soon.</div>}
    </section> : <div className="closed-note"><LockKeyhole size={17} /> Live vote rankings will appear when the host turns on visibility.</div>}
    {!scans.length && <span className="sr-only">No Bingo scans have been submitted yet.</span>}
  </div>;
}

export function ProfilePage({ user, profile }: { user: import('firebase/auth').User; profile: Profile }) {
  const [editing, setEditing] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [counts, setCounts] = useState({ scans: 0, votes: 0 });
  useEffect(() => {
    const stopScans = onSnapshot(collection(db, 'scans'), (snap) => setCounts((current) => ({ ...current, scans: snap.docs.filter((item) => item.data().scannerId === user.uid).length })));
    const stopVotes = watchVotes(user.uid, false, (items) => setCounts((current) => ({ ...current, votes: Object.keys(items).length })));
    return () => { stopScans(); stopVotes(); };
  }, [user.uid]);
  if (editing) return <div className="profile-edit-wrap"><ProfileSetup user={user} profile={profile} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} /></div>;
  return <div className="page-stack"><section className="page-heading"><div><span className="eyebrow">YOUR PARTY PASS</span><h1>My <em>profile</em></h1><p>Make sure your classmates know who to look for.</p></div><button className="button button-quiet" onClick={() => setEditing(true)}><Pencil size={15} /> Edit profile</button></section>
    <section className="identity-card"><div className="identity-bg-mark">CE</div><div className="identity-top"><div className="avatar avatar-xl">{initials(profile.fullName)}</div><div className="identity-copy"><span className="eyebrow">{profile.section}</span><h2>{profile.alias}</h2><p>{profile.fullName}</p></div><span className="profile-status"><span className="pulse-dot" /> PARTY READY</span></div><div className="identity-bottom"><div><span>ACCOUNT</span><strong>{user.email}</strong></div>{profile.isAdmin && <span className="admin-badge"><Shield size={13} /> HOST</span>}</div></section>
    <div className="profile-stats"><div><span className="stat-icon lime"><QrCode size={17} /></span><strong>{counts.scans}</strong><small>classmates met</small></div><div><span className="stat-icon coral"><Vote size={17} /></span><strong>{counts.votes}</strong><small>votes cast</small></div><div><span className="stat-icon lavender"><Trophy size={17} /></span><strong>{profile.section}</strong><small>your section</small></div></div>
    <section className="profile-qr-card"><div className="profile-qr-info"><span className="eyebrow">YOUR ONE-OF-ONE CODE</span><h2>Let them scan you.</h2><p>Your unique code is tied to your account. Show it to fill a classmate’s prompt.</p><button className="button button-outline" onClick={() => setShowQr(true)}><QrCode size={16} /> Open QR</button></div><button className="profile-qr" onClick={() => setShowQr(true)} aria-label="Enlarge your personal QR"><QRCodeSVG value={`ce-party:v1:${user.uid}`} size={110} level="H" bgColor="#fff" fgColor="#0b0b12" /><span>PERSONAL ID</span></button></section>
    {showQr && <PublicQrModal uid={user.uid} profile={profile} onClose={() => setShowQr(false)} />}
  </div>;
}

type AdminTab = 'bingo' | 'voting' | 'people';
export function AdminPage() {
  const [tab, setTab] = useState<AdminTab>('bingo');
  const [mandatory, setMandatory] = useState<string[]>(DEFAULT_BINGO.mandatoryPrompts);
  const [randomText, setRandomText] = useState(DEFAULT_BINGO.randomPrompts.join('\n'));
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoryName, setCategoryName] = useState('');
  const [editCategory, setEditCategory] = useState<string | null>(null);
  const [voting, setVoting] = useState<VoteSettings>(DEFAULT_VOTING);
  const [deadlineInput, setDeadlineInput] = useState('');
  const [people, setPeople] = useState<Profile[]>([]);
  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [game, setGame] = useState<GameState>(DEFAULT_GAME);
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  useEffect(() => onSnapshot(doc(db, 'gameConfig', 'bingo'), (snap) => {
    const next = snap.exists() ? snap.data() as BingoSettings : DEFAULT_BINGO;
    setMandatory(next.mandatoryPrompts); setRandomText(next.randomPrompts.join('\n'));
  }), []);
  useEffect(() => onSnapshot(doc(db, 'gameState', 'bingo'), (snap) => setGame(snap.exists() ? snap.data() as GameState : DEFAULT_GAME)), []);
  useEffect(() => watchVoting({ categories: setCategories, settings: (next) => { setVoting(next); setDeadlineInput(localDateInput(next.closesAt)); } }), []);
  useEffect(() => watchParticipants(setPeople), []);
  useEffect(() => watchScans(setScans), []);
  useEffect(() => watchVotes('', true, setVotes), []);
  async function savePrompts(event: FormEvent) {
    event.preventDefault(); setBusy(true);
    try { await saveBingoSettings({ mandatoryPrompts: mandatory, randomPrompts: randomText.split('\n') }); toast('Bingo prompts saved. New cards will use these prompts.'); }
    catch (error) { toast(errorMessage(error), 'error'); } finally { setBusy(false); }
  }
  async function categorySubmit(event: FormEvent) {
    event.preventDefault();
    try { await saveCategory(editCategory, categoryName); toast(editCategory ? 'Award updated.' : 'Award category added.'); setCategoryName(''); setEditCategory(null); }
    catch (error) { toast(errorMessage(error), 'error'); }
  }
  async function deleteCategory(category: Category) {
    try { await removeCategory(category.id); toast(`${category.name} removed.`); } catch (error) { toast(errorMessage(error), 'error'); }
  }
  async function saveVoting() {
    const closesAt = deadlineInput ? new Date(deadlineInput) : null;
    try { await saveVoteSettings({ ...voting, closesAt }); toast('Voting settings saved.'); }
    catch (error) { toast(errorMessage(error), 'error'); }
  }
  async function doReset() {
    if (!window.confirm('Reset every participant card and remove all Bingo scans? This also resets the official winner.')) return;
    setBusy(true);
    try { const count = await resetBingo(); toast(`Reset complete. ${count} Bingo cards reshuffled.`); }
    catch (error) { toast(errorMessage(error), 'error'); } finally { setBusy(false); }
  }
  const filteredPeople = people.filter((person) => `${person.fullName} ${person.alias} ${person.section}`.toLowerCase().includes(search.toLowerCase()));

  return <div className="page-stack"><section className="page-heading"><div><span className="eyebrow">HOST CONTROL</span><h1>Party <em>HQ</em></h1><p>Set the scene, check the room, keep things moving.</p></div><span className="admin-badge admin-badge-large"><Shield size={15} /> ADMIN ACCESS</span></section>
    <div className="admin-tabs">{([['bingo', 'Bingo setup', QrCode], ['voting', 'Voting setup', Vote], ['people', 'Participants', Shield]] as const).map(([id, label, Icon]) => <button className={tab === id ? 'active' : ''} key={id} onClick={() => setTab(id)}><Icon size={16} />{label}</button>)}</div>
    {tab === 'bingo' && <div className="admin-content">
      <div className="admin-panel"><div className="admin-panel-heading"><div className="section-title-icon lime"><Settings2 size={18} /></div><div><span className="eyebrow">CARD BUILDER</span><h2>Bingo prompts</h2></div></div>
        <form className="admin-form" onSubmit={(event) => void savePrompts(event)}><div className="admin-field-label">THE FOUR MUST-FINDS <small>Required on every new card</small></div>{mandatory.map((prompt, index) => <label className="prompt-edit-row" key={index}><span>0{index + 1}</span><input value={prompt} maxLength={80} onChange={(event) => setMandatory((items) => items.map((item, i) => i === index ? event.target.value : item))} /></label>)}
          <label className="admin-field-label">RANDOM PROMPT POOL <small>One prompt per line · at least 4</small><textarea rows={8} value={randomText} onChange={(event) => setRandomText(event.target.value)} /></label><button className="button button-primary" disabled={busy}><Save size={15} /> Save Bingo prompts</button></form>
      </div>
      <div className="admin-panel winner-admin-panel"><div className="admin-panel-heading"><div className="section-title-icon coral"><Trophy size={18} /></div><div><span className="eyebrow">OFFICIAL RESULT</span><h2>Blackout winner</h2></div></div>{game.winnerId ? <div className="admin-winner"><Crown size={19} /><div><strong>{game.winnerAlias}</strong><span>{game.winnerName}</span></div><small>WINNER LOCKED</small></div> : <p className="muted">No one has completed a blackout yet. First card to nine wins.</p>}
        <div className="admin-divider" /><div className="reset-note"><RotateCcw size={16} /><span><strong>Start a fresh round</strong><small>New card layouts, cleared scans, and an open winner slot.</small></span></div><button className="button button-danger" onClick={() => void doReset()} disabled={busy}><RotateCcw size={15} /> {busy ? 'Resetting…' : 'Reset all Bingo cards'}</button></div>
      <p className="admin-footnote">Prompt edits apply to cards generated after saving. Reset cards to issue a new randomized grid to everyone.</p>
    </div>}
    {tab === 'voting' && <div className="admin-content">
      <div className="admin-panel"><div className="admin-panel-heading"><div className="section-title-icon coral"><Vote size={18} /></div><div><span className="eyebrow">LIVE BALLOT</span><h2>Award categories</h2></div></div>
        <form className="category-create" onSubmit={(event) => void categorySubmit(event)}><input value={categoryName} onChange={(event) => setCategoryName(event.target.value)} placeholder="e.g. Star of the Night" /><button className="button button-primary" type="submit"><Plus size={16} /> {editCategory ? 'Save' : 'Add award'}</button></form>
        <div className="admin-category-list">{categories.map((category) => <div className="admin-category-row" key={category.id}><span className="category-row-icon"><Award size={15} /></span><div><strong>{category.name}</strong><small>{category.active ? 'Active on the ballot' : 'Hidden'}</small></div><button title="Edit category" onClick={() => { setCategoryName(category.name); setEditCategory(category.id); }}><Pencil size={15} /></button><button title="Delete category" onClick={() => void deleteCategory(category)}><Trash2 size={15} /></button></div>)}{!categories.length && <p className="leader-empty">Add your first award to open the ballot.</p>}</div>
      </div>
      <div className="admin-panel"><div className="admin-panel-heading"><div className="section-title-icon lavender"><Clock3 size={18} /></div><div><span className="eyebrow">OPEN OR CLOSE ON YOUR TERMS</span><h2>Voting window</h2></div></div>
        <label className="toggle-row"><span><strong>Voting is open</strong><small>Participants can select or change their pick.</small></span><button className={`switch ${voting.isOpen ? 'switch-on' : ''}`} type="button" role="switch" aria-checked={voting.isOpen} onClick={() => setVoting((current) => ({ ...current, isOpen: !current.isOpen }))}><i /></button></label>
        <label className="admin-field-label">CLOSING DATE & TIME <small>Optional · automatically closes when time runs out</small><input type="datetime-local" value={deadlineInput} onChange={(event) => setDeadlineInput(event.target.value)} /></label>
        <label className="toggle-row"><span><strong>Show live vote counts</strong><small>Hide nominee totals until you are ready to reveal them.</small></span><button className={`switch ${voting.showCounts ? 'switch-on' : ''}`} type="button" role="switch" aria-checked={voting.showCounts} onClick={() => setVoting((current) => ({ ...current, showCounts: !current.showCounts }))}><i /></button></label>
        <button className="button button-primary" onClick={() => void saveVoting()}><Save size={15} /> Save voting window</button>
      </div>
    </div>}
    {tab === 'people' && <div className="admin-panel participants-panel"><div className="admin-panel-heading"><div className="section-title-icon lime"><Shield size={18} /></div><div><span className="eyebrow">THE WHOLE ROOM</span><h2>{people.length} registered participants</h2></div></div>
      <div className="vote-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, Alias, or section" /></div>
      <div className="participants-table"><div className="participant-table-header"><span>PARTICIPANT</span><span>SECTION</span><span>BINGO SCANS</span><span>VOTES</span></div>{filteredPeople.map((person) => {
        const sentScans = scans.filter((scan) => scan.scannerId === person.uid).length;
        const receivedScans = scans.filter((scan) => scan.scannedUserId === person.uid).length;
        const voteActivity = Object.keys(votes).filter((key) => key.endsWith(`:${person.uid}`)).length;
        return <div className="participant-table-row" key={person.uid}><span className="participant-cell"><span className="avatar avatar-small">{initials(person.fullName)}</span><span><strong>{person.fullName}</strong><small>{person.alias}</small></span>{person.isAdmin && <Shield size={13} />}</span><span>{person.section}</span><span>{sentScans} out · {receivedScans} in</span><span>{voteActivity}</span></div>;
      })}{!filteredPeople.length && <p className="leader-empty">No registered participants yet.</p>}</div>
    </div>}
  </div>;
}
