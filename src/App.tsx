import { useEffect, useState } from 'react';
import { signOut } from 'firebase/auth';
import { onSnapshot, doc } from 'firebase/firestore';
import { Award, House, LogOut, QrCode, Trophy, UserRound, Vote, Shield, X, Sparkles, ChevronRight } from 'lucide-react';
import { auth, db, firebaseReady, firebaseSetupMessage } from './lib/firebase';
import { AuthProvider, ToastProvider, useAuth } from './context';
import { AuthPage } from './pages/AuthPage';
import { ProfileSetup } from './pages/ProfileSetup';
import { AdminPage, BingoPage, LeaderboardPage, ProfilePage, VotePage } from './pages/PartyPages';
import type { GameState, Tab } from './types';
import { DEFAULT_GAME } from './lib/defaults';

const navigation: { id: Tab; label: string; Icon: typeof House }[] = [
  { id: 'bingo', label: 'Bingo', Icon: QrCode },
  { id: 'vote', label: 'Vote', Icon: Vote },
  { id: 'leaderboard', label: 'Leaders', Icon: Trophy },
  { id: 'profile', label: 'Profile', Icon: UserRound },
];
function tabFromPath(path: string): Tab {
  const name = path.replace(/^\/+|\/+$/g, '');
  if (name === 'vote' || name === 'leaderboard' || name === 'profile' || name === 'admin') return name;
  return 'bingo';
}

function WinnerNotice({ game }: { game: GameState }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    if (game.winnerId && !sessionStorage.getItem(`winner-seen-${game.winnerId}`)) setShow(true);
  }, [game.winnerId]);
  const close = () => { if (game.winnerId) sessionStorage.setItem(`winner-seen-${game.winnerId}`, 'yes'); setShow(false); };
  if (!game.winnerId) return null;
  return <>
    <div className="global-winner-banner"><div className="winner-crown"><Trophy size={17} /></div><div><span>HUMAN BINGO BLACKOUT</span><strong>{game.winnerAlias}<small> · {game.winnerName}</small></strong></div><Sparkles size={17} className="winner-sparkle" /></div>
    {show && <div className="modal-backdrop winner-backdrop"><section className="winner-modal" role="dialog" aria-modal="true" aria-label="Bingo winner announcement"><button className="icon-button winner-close" aria-label="Close announcement" onClick={close}><X size={18} /></button><div className="winner-confetti"><Sparkles size={29} /></div><span className="eyebrow">SOMEONE BEAT THE ROOM</span><h2>BLACKOUT!</h2><p>Our first Human Bingo winner is…</p><div className="winner-nameplate"><strong>{game.winnerAlias}</strong><span>{game.winnerName}</span></div><button className="button button-primary button-full" onClick={close}>Let’s celebrate <ChevronRight size={17} /></button></section></div>}
  </>;
}

function LoadingScreen() { return <div className="loading-screen"><div className="brand-icon"><QrCode size={20} /></div><div className="spinner" /><span>Checking your party pass…</span></div>; }

function PartyApp() {
  const { user, profile, loading } = useAuth();
  const [tab, setTab] = useState<Tab>(() => tabFromPath(window.location.pathname));
  const [game, setGame] = useState<GameState>(DEFAULT_GAME);
  useEffect(() => {
    if (!user) { setGame(DEFAULT_GAME); return; }
    return onSnapshot(doc(db, 'gameState', 'bingo'), (snap) => setGame(snap.exists() ? snap.data() as GameState : DEFAULT_GAME), () => undefined);
  }, [user?.uid]);
  const navigate = (next: Tab, replace = false) => {
    setTab(next);
    const method = replace ? 'replaceState' : 'pushState';
    window.history[method](null, '', `/${next}`);
  };
  useEffect(() => {
    const onPopState = () => {
      const next = tabFromPath(window.location.pathname);
      if (next === 'admin' && !profile?.isAdmin) { navigate('bingo', true); return; }
      setTab(next);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [profile?.isAdmin]);
  useEffect(() => { if (!loading && user && profile && !profile.isAdmin && tab === 'admin') navigate('bingo', true); }, [loading, user, profile, tab]);

  if (!firebaseReady) return <main className="config-screen"><div className="config-card"><div className="brand-icon"><QrCode size={21} /></div><span className="eyebrow">ONE LAST SETUP STEP</span><h1>Connect your<br /><em>Firebase project.</em></h1><p>This app is ready to run. Add your Firebase web app credentials to <code>.env</code> to enable sign-in and real-time data.</p><code className="config-snippet">{firebaseSetupMessage}</code><p>See the project README for the complete Auth, Firestore, and hosting setup.</p></div></main>;
  if (loading) return <LoadingScreen />;
  if (!user) return <AuthPage />;
  if (!profile) return <ProfileSetup user={user} profile={null} onDone={() => undefined} />;

  const allowedTabs = profile.isAdmin ? [...navigation, { id: 'admin' as const, label: 'Admin', Icon: Shield }] : navigation;
  const titles: Record<Tab, string> = { bingo: 'CE • After Hours', vote: 'The ballot', leaderboard: 'Live leaderboard', profile: 'Your profile', admin: 'Party HQ' };
  return <div className="app-shell">
    <header className="topbar"><button className="topbar-brand" onClick={() => navigate('bingo')}><span className="brand-icon"><QrCode size={19} /></span><span><strong>CE <i>AFTER HOURS</i></strong><small>{titles[tab]}</small></span></button>
      <div className="topbar-right"><span className="topbar-presence"><i /> PARTY IS LIVE</span><button className="topbar-user" onClick={() => navigate('profile')}><span className="avatar avatar-small">{profile.fullName.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}</span><span>{profile.alias}</span></button><button className="icon-button logout-button" title="Sign out" onClick={() => void signOut(auth)}><LogOut size={16} /></button></div>
    </header>
    <div className="app-shell-inner">
      <aside className="desktop-nav"><div className="nav-caption">YOUR PARTY</div>{allowedTabs.map(({ id, label, Icon }) => <button key={id} className={`nav-item ${tab === id ? 'nav-active' : ''}`} onClick={() => navigate(id)}><Icon size={17} /><span>{label}</span>{tab === id && <span className="nav-active-dot" />}</button>)}<div className="desktop-nav-note"><Sparkles size={15} /><span>Meet someone<br />new tonight.</span></div><button className="desktop-signout" onClick={() => void signOut(auth)}><LogOut size={15} /> Sign out</button></aside>
      <main className="main-content"><WinnerNotice game={game} />{tab === 'bingo' && <BingoPage uid={user.uid} profile={profile} />}{tab === 'vote' && <VotePage uid={user.uid} isAdmin={profile.isAdmin} />}{tab === 'leaderboard' && <LeaderboardPage uid={user.uid} isAdmin={profile.isAdmin} />}{tab === 'profile' && <ProfilePage user={user} profile={profile} />}{tab === 'admin' && profile.isAdmin && <AdminPage />}</main>
    </div>
    <nav className="mobile-nav" aria-label="Main navigation">{allowedTabs.map(({ id, label, Icon }) => <button key={id} className={tab === id ? 'mobile-nav-active' : ''} onClick={() => navigate(id)}><Icon size={19} strokeWidth={tab === id ? 2.4 : 1.8} /><span>{label}</span></button>)}</nav>
    <footer className="site-footer"><span>CE • AFTER HOURS</span><span>MADE FOR THE CE CREW <Award size={13} /></span></footer>
  </div>;
}

export default function App() { return <ToastProvider><AuthProvider><PartyApp /></AuthProvider></ToastProvider>; }
