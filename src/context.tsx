import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './lib/firebase';
import type { Profile } from './types';

interface AuthState { user: User | null; profile: Profile | null; loading: boolean; }
const AuthContext = createContext<AuthState>({ user: null, profile: null, loading: true });
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [profileLoading, setProfileLoading] = useState(false);
  useEffect(() => onAuthStateChanged(auth, (next) => { setUser(next); setProfile(null); setAuthLoading(false); }), []);
  useEffect(() => {
    if (!user) { setProfile(null); setProfileLoading(false); return; }
    setProfileLoading(true);
    return onSnapshot(doc(db, 'userProfiles', user.uid), (snap) => {
      setProfile(snap.exists() ? snap.data() as Profile : null);
      setProfileLoading(false);
    }, () => setProfileLoading(false));
  }, [user]);
  const value = useMemo(() => ({ user, profile, loading: authLoading || profileLoading }), [user, profile, authLoading, profileLoading]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
export function useAuth() { return useContext(AuthContext); }

interface Toast { id: number; title: string; detail?: string; tone: 'success' | 'error' | 'info'; }
const ToastContext = createContext<{ show: (title: string, tone?: Toast['tone'], detail?: string) => void }>({ show: () => undefined });
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const show = useCallback((title: string, tone: Toast['tone'] = 'success', detail?: string) => {
    const id = Date.now() + Math.random();
    setToasts((items) => [...items, { id, title, tone, detail }]);
    window.setTimeout(() => setToasts((items) => items.filter((item) => item.id !== id)), 3600);
  }, []);
  const value = useMemo(() => ({ show }), [show]);
  return <ToastContext.Provider value={value}>
    {children}
    <div className="toast-stack" aria-live="polite">{toasts.map((toast) => <div className={`toast toast-${toast.tone}`} key={toast.id}><span className="toast-dot" /><div><strong>{toast.title}</strong>{toast.detail && <p>{toast.detail}</p>}</div></div>)}</div>
  </ToastContext.Provider>;
}
export function useToast() { return useContext(ToastContext).show; }
