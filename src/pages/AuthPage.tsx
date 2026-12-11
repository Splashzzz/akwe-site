import { useState, type FormEvent } from 'react';
import { createUserWithEmailAndPassword, signInWithEmailAndPassword, signInWithPopup } from 'firebase/auth';
import { ArrowUpRight, Check, Cpu, Sparkles } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import { errorMessage } from '../lib/format';

export function AuthPage() {
  const [register, setRegister] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { if (register) await createUserWithEmailAndPassword(auth, email.trim(), password); else await signInWithEmailAndPassword(auth, email.trim(), password); }
    catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
  }
  async function google() {
    setBusy(true); setError('');
    try { await signInWithPopup(auth, googleProvider); } catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
  }
  return <main className="auth-layout">
    <section className="auth-poster">
      <div className="poster-top"><span className="brand-chip"><Cpu size={15} /> COMPUTER ENGINEERING</span><span className="live-pip">● LIVE PARTY HUB</span></div>
      <div className="poster-copy"><span className="eyebrow">ONE NIGHT. YOUR WHOLE CREW.</span><h1>Meet your<br /><em>people.</em></h1><p>Scan, play, vote. Your class party just got a lot more interesting.</p></div>
      <div className="poster-orbit orbit-a" /><div className="poster-orbit orbit-b" />
      <div className="poster-bottom"><span>CE • AFTER HOURS</span><span>COMPUTER ENGINEERING&nbsp; / &nbsp;CLASS PARTY</span></div>
      <div className="poster-stamp"><Sparkles size={20} /><span>BUILD<br />YOUR<br />NIGHT</span></div>
    </section>
    <section className="auth-side"><div className="auth-form-wrap">
      <div className="form-brand"><div className="brand-icon"><Cpu size={21} /></div><span>CE <i>AFTER HOURS</i></span></div>
      <span className="eyebrow">THE CLASS PARTY, CONNECTED</span><h2>{register ? 'Create your pass.' : 'You’re on the list.'}</h2><p className="muted">Sign in to join the party and meet your classmates.</p>
      <button className="button button-google" type="button" disabled={busy} onClick={() => void google()}><span className="google-mark">G</span>Continue with Google <ArrowUpRight size={16} /></button>
      <div className="or-divider"><span />OR WITH EMAIL<span /></div>
      <form onSubmit={(event) => void submit(event)} className="form-stack">
        <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@college.edu" autoComplete="email" /></label>
        <label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required minLength={6} placeholder="At least 6 characters" autoComplete={register ? 'new-password' : 'current-password'} /></label>
        {error && <div className="inline-error">{error}</div>}
        <button className="button button-primary button-full" disabled={busy}>{busy ? 'One sec…' : register ? 'Create account' : 'Sign in'} <ArrowUpRight size={17} /></button>
      </form>
      <p className="auth-switch">{register ? 'Already have an account?' : 'First time here?'} <button onClick={() => { setRegister(!register); setError(''); }}>{register ? 'Sign in' : 'Create account'}</button></p>
      <div className="auth-foot"><Check size={14} /> Your profile is visible to verified party participants.</div>
    </div></section>
  </main>;
}
