import { useState, type FormEvent } from 'react';
import { ArrowLeft, ArrowUpRight, IdCard, QrCode } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { User } from 'firebase/auth';
import type { Profile } from '../types';
import { saveProfile } from '../services/profiles';
import { errorMessage } from '../lib/format';
import { useToast } from '../context';

export function ProfileSetup({ user, profile, onDone, onCancel }: { user: User; profile: Profile | null; onDone: () => void; onCancel?: () => void }) {
  const [fullName, setFullName] = useState(profile?.fullName ?? '');
  const [section, setSection] = useState(profile?.section ?? '');
  const [alias, setAlias] = useState(profile?.alias ?? '');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try { await saveProfile(user.uid, user.email ?? '', { fullName, section, alias }); toast(profile ? 'Profile updated.' : 'Your profile is ready. Welcome to the party!'); onDone(); }
    catch (reason) { setError(errorMessage(reason)); } finally { setBusy(false); }
  }
  return <main className="setup-screen"><div className="setup-glow" />
    <div className="setup-top"><div className="form-brand"><div className="brand-icon"><IdCard size={20} /></div><span>CE <i>AFTER HOURS</i></span></div>{onCancel && <button className="text-button" onClick={onCancel}><ArrowLeft size={15} /> Back to party</button>}</div>
    <div className="setup-grid"><div className="setup-copy"><span className="eyebrow">FIRST, YOUR PARTY PASS</span><h1>Make it<br /><em>personal.</em></h1><p>Set your name, section, and the Alias classmates will see when they meet you.</p><div className="setup-note"><QrCode size={20} /><span><strong>Your QR is ready after setup.</strong><br />Bring it up to get scanned and fill your Bingo card.</span></div></div>
      <section className="profile-form-card"><div className="profile-card-top"><div><span className="eyebrow">YOUR PROFILE</span><h2>{profile ? 'Update your details' : 'Claim your spot'}</h2></div><div className="profile-glyph"><IdCard size={20} /></div></div>
        <form className="form-stack" onSubmit={(event) => void save(event)}>
          <label>Full Name<span className="field-hint">Visible to everyone at the party</span><input value={fullName} onChange={(event) => setFullName(event.target.value)} required maxLength={80} placeholder="e.g. Alex Rivera" /></label>
          <div className="form-split"><label>Section<input value={section} onChange={(event) => setSection(event.target.value)} required maxLength={40} placeholder="e.g. CE 3A" /></label><label>Alias<span className="field-hint">Your party name</span><input value={alias} onChange={(event) => setAlias(event.target.value)} required maxLength={32} placeholder="e.g. bitwise" /></label></div>
          {error && <div className="inline-error">{error}</div>}
          <button className="button button-primary button-full" disabled={busy}>{busy ? 'Saving your pass…' : profile ? 'Save changes' : 'Create my party pass'} <ArrowUpRight size={17} /></button>
        </form>
        <p className="profile-email">Signed in as <strong>{user.email}</strong></p>
      </section>
    </div>
    {profile && <div className="profile-qr-preview"><QRCodeSVG value={`ce-party:v1:${user.uid}`} size={88} bgColor="#ffffff" fgColor="#09090e" /><div><strong>Your personal QR</strong><span>UID-linked and ready to scan</span></div></div>}
  </main>;
}
