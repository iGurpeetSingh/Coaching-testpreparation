import { useState } from 'react';
import AuthScreen from './components/AuthScreen.jsx';
import { useAuth } from './context/AuthContext.jsx';

function AccountSuccess() {
  const { user, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleSignOut() {
    setBusy(true);
    setError('');
    try {
      await signOut();
    } catch (signOutError) {
      setError(signOutError?.message || 'Could not sign out. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-shell">
      <div className="auth-ambient auth-ambient-one" />
      <div className="auth-ambient auth-ambient-two" />
      <section className="auth-card auth-success-card">
        <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>COACHING CLOUD</small></div></div>
        <div className="auth-success-mark" aria-hidden="true">✓</div>
        <div className="auth-badge auth-success-badge"><i /> LOGIN SUCCESSFUL</div>
        <h1>You're logged in.</h1>
        <p className="auth-subtitle">Your account is ready. You can sign out and sign in again anytime using the same Gmail and password.</p>
        <div className="auth-user-summary">
          <span>Signed-in account</span>
          <b>{user?.user_metadata?.full_name || 'Account'}</b>
          <small>{user?.email}</small>
        </div>
        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
        <button type="button" className="auth-submit auth-signout" onClick={handleSignOut} disabled={busy}>
          {busy ? 'Signing out…' : 'Sign out'}
        </button>
        <div className="auth-footnote">Account created · Session saved securely</div>
      </section>
    </main>
  );
}

export default function App() {
  const { configured, user, sessionLoading, passwordRecovery } = useAuth();

  if (!configured) return <AuthScreen configurationMissing />;
  if (sessionLoading) {
    return (
      <main className="auth-shell">
        <section className="auth-card auth-config-card">
          <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>COACHING CLOUD</small></div></div>
          <h1>Checking account…</h1>
          <p>Restoring your secure login session.</p>
        </section>
      </main>
    );
  }

  if (passwordRecovery) return <AuthScreen />;
  return user ? <AccountSuccess /> : <AuthScreen />;
}
