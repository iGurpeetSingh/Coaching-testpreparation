import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

export default function AuthScreen({ configurationMissing = false }) {
  const { signIn, signUp, resetPassword } = useAuth();
  const [mode, setMode] = useState('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setBusy(true);
    setNotice('');
    setError('');

    try {
      if (mode === 'signup') {
        const result = await signUp({ fullName, email, password });
        if (result.session) {
          setNotice('Your account was created and signed in. Institute access will be enabled after an authorized membership is assigned.');
        } else {
          setNotice('Account request created. Check your email for the verification link, then sign in.');
        }
      } else if (mode === 'reset') {
        await resetPassword(email);
        setNotice('If this email is registered, a password reset link has been sent.');
      } else {
        await signIn(email, password);
      }
    } catch (submitError) {
      setError(submitError?.message || 'Authentication failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setNotice('');
    setError('');
  }

  if (configurationMissing) {
    return (
      <main className="auth-shell">
        <section className="auth-card auth-config-card">
          <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>COACHING CLOUD</small></div></div>
          <div className="auth-badge">DATABASE CONNECTION REQUIRED</div>
          <h1>Supabase is not configured</h1>
          <p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to the local environment, then rebuild the app.</p>
          <div className="auth-footnote">No credentials are stored in the frontend source code.</div>
        </section>
      </main>
    );
  }

  const title = mode === 'signup' ? 'Create your account' : mode === 'reset' ? 'Reset your password' : 'Welcome back';
  const subtitle = mode === 'signup'
    ? 'Create one identity for the connected coaching platform.'
    : mode === 'reset'
      ? 'We will email you a secure password reset link.'
      : 'Sign in to continue to your authorized workspace.';

  return (
    <main className="auth-shell">
      <div className="auth-ambient auth-ambient-one" />
      <div className="auth-ambient auth-ambient-two" />
      <section className="auth-card">
        <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>COACHING CLOUD</small></div></div>
        <div className="auth-badge"><i /> UNIFIED COACHING PLATFORM</div>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>

        {notice && <div className="auth-alert auth-alert-success" role="status">{notice}</div>}
        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          {mode === 'signup' && (
            <label>
              Full name
              <input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your full name" required maxLength={100} />
            </label>
          )}
          <label>
            Email address
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" required />
          </label>
          {mode !== 'reset' && (
            <label>
              Password
              <input type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your password" minLength={8} required />
            </label>
          )}
          {mode === 'signin' && <button type="button" className="auth-inline-link" onClick={() => changeMode('reset')}>Forgot password?</button>}
          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? 'Please wait…' : mode === 'signup' ? 'Create account' : mode === 'reset' ? 'Send reset link' : 'Sign in'}
            {!busy && <span>→</span>}
          </button>
        </form>

        <div className="auth-switch">
          {mode === 'signin' ? <>New to the platform? <button onClick={() => changeMode('signup')}>Create an account</button></>
            : <>Already have an account? <button onClick={() => changeMode('signin')}>Sign in</button></>}
        </div>
        <div className="auth-footnote">One secure account · Institute-scoped access · Role-based workspaces</div>
      </section>
    </main>
  );
}
