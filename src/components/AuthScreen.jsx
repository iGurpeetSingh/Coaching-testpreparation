import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

function getFriendlyAuthError(submitError) {
  const code = String(submitError?.code || '').toLowerCase();
  const message = String(submitError?.message || '');
  const normalizedMessage = message.toLowerCase();

  if (
    code === 'over_email_send_rate_limit' ||
    normalizedMessage.includes('email rate limit exceeded')
  ) {
    return 'Supabase email limit reached. For this test setup, turn Confirm email OFF in Supabase. Password reset emails still need a working SMTP sender.';
  }

  if (code === 'email_address_not_authorized' || normalizedMessage.includes('email address not authorized')) {
    return 'Supabase default email service cannot send to this address. Configure Gmail SMTP or another custom SMTP provider in Supabase.';
  }

  if (code === 'user_already_exists' || normalizedMessage.includes('user already registered')) {
    return 'This Gmail account is already registered. Please sign in instead.';
  }

  if (submitError?.status === 429) {
    return 'Too many requests. Please wait before trying again.';
  }

  return message || 'Account action failed. Please try again.';
}

export default function AuthScreen({ configurationMissing = false }) {
  const { signIn, signUp, resetPassword, updatePassword, passwordRecovery } = useAuth();
  const [mode, setMode] = useState(() => {
    try {
      return window.localStorage.getItem('aliens-account-created') === 'true'
        ? 'signin'
        : 'signup';
    } catch {
      return 'signup';
    }
  });
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (passwordRecovery) {
      setMode('reset');
      setPassword('');
      setConfirmPassword('');
      setNotice('');
      setError('');
    }
  }, [passwordRecovery]);

  async function handleSubmit(event) {
    event.preventDefault();
    setNotice('');
    setError('');

    if ((mode === 'signup' || mode === 'reset') && password !== confirmPassword) {
      setError('Passwords do not match. Please check both fields.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const result = await signUp({ fullName, email, password, inviteCode });
        try {
          window.localStorage.setItem('aliens-account-created', 'true');
        } catch {
          // Local UI preference is optional; Supabase remains the auth source of truth.
        }
        if (result.requiresEmailVerification) {
          setMode('signin');
          setPassword('');
          setConfirmPassword('');
          setFullName('');
          setNotice(inviteCode.trim()
            ? 'Email confirmation is enabled. Verify this email, then sign in again in this same browser tab to complete the student invitation.'
            : 'Email confirmation is enabled. Verify your email, then sign in here.');
        } else if (result.inviteAccepted) {
          setInviteCode('');
          window.location.reload();
          return;
        }
        // When confirmation is OFF, Supabase returns a session and App opens the next workspace.
      } else if (mode === 'forgot') {
        await resetPassword(email);
        setNotice('If an account exists for this email, a password reset link has been sent. Open the email and follow the link to choose a new password.');
      } else if (mode === 'reset') {
        await updatePassword(password);
        setPassword('');
        setConfirmPassword('');
        setMode('signin');
        setNotice('Password updated successfully. Sign in using your new password.');
      } else {
        const result = await signIn(email, password);
        if (result.inviteAccepted) {
          window.location.reload();
          return;
        }
        try {
          window.localStorage.setItem('aliens-account-created', 'true');
        } catch {
          // Local UI preference is optional; Supabase remains the auth source of truth.
        }
        // AuthContext updates the session; App then shows the login-success screen.
      }
    } catch (submitError) {
      setError(getFriendlyAuthError(submitError));
    } finally {
      setBusy(false);
    }
  }

  function changeMode(nextMode) {
    setMode(nextMode);
    setPassword('');
    setConfirmPassword('');
    setNotice('');
    setError('');
  }

  if (configurationMissing) {
    return (
      <main className="auth-shell">
        <section className="auth-card auth-config-card">
          <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>COACHING CLOUD</small></div></div>
          <div className="auth-badge">ACCOUNT SERVICE NOT CONFIGURED</div>
          <h1>Supabase is not configured</h1>
          <p>Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to the deployment environment, then redeploy.</p>
          <div className="auth-footnote">No credentials are stored in the frontend source code.</div>
        </section>
      </main>
    );
  }

  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';
  const isReset = mode === 'reset';
  const title = isSignup
    ? 'Create your account'
    : isForgot
      ? 'Forgot password?'
      : isReset
        ? 'Create a new password'
        : 'Welcome back';
  const subtitle = isSignup
    ? 'Create your ALIENS account using your Gmail and a password.'
    : isForgot
      ? 'Enter your registered Gmail address. We will send a password reset link.'
      : isReset
        ? 'Choose a new password for your ALIENS account.'
        : 'Sign in with your Gmail address and password.';

  return (
    <main className="auth-shell">
      <div className="auth-ambient auth-ambient-one" />
      <div className="auth-ambient auth-ambient-two" />
      <section className="auth-card">
        <div className="auth-brand"><span>A</span><div><b>ALIENS</b><small>COACHING CLOUD</small></div></div>
        <div className="auth-badge"><i /> ACCOUNT ACCESS</div>
        <h1>{title}</h1>
        <p className="auth-subtitle">{subtitle}</p>

        {notice && <div className="auth-alert auth-alert-success" role="status">{notice}</div>}
        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}

        <form className="auth-form" onSubmit={handleSubmit}>
          {isSignup && (
            <label>
              Full name
              <input autoComplete="name" value={fullName} onChange={(event) => setFullName(event.target.value)} placeholder="Your full name" required maxLength={100} />
            </label>
          )}
          {isSignup && (
            <label>
              Student invitation code (optional)
              <input value={inviteCode} onChange={(event) => setInviteCode(event.target.value)} placeholder="Paste the code from your institute" autoComplete="one-time-code" />
              <small className="auth-field-help">Enter this only if your institute has created a student invitation for you.</small>
            </label>
          )}
          {!isReset && (
            <label>
              Gmail address
              <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@gmail.com" required />
            </label>
          )}
          {!isForgot && (
            <>
              <label>
                Password
                <input type="password" autoComplete={isSignup || isReset ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isSignup || isReset ? 'Create a password' : 'Enter your password'} minLength={8} required />
              </label>
              {(isSignup || isReset) && (
                <label>
                  Confirm password
                  <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter the same password again" minLength={8} required />
                </label>
              )}
            </>
          )}
          {mode === 'signin' && (
            <button type="button" className="auth-inline-link" onClick={() => changeMode('forgot')}>
              Forgot password?
            </button>
          )}
          <button type="submit" className="auth-submit" disabled={busy}>
            {busy
              ? 'Please wait…'
              : isSignup
                ? 'Create account'
                : isForgot
                  ? 'Send reset link'
                  : isReset
                    ? 'Update password'
                    : 'Sign in'}
            {!busy && <span>→</span>}
          </button>
        </form>

        <div className="auth-switch">
          {isSignup
            ? <>Already have an account? <button type="button" onClick={() => changeMode('signin')}>Sign in</button></>
            : isForgot || isReset
              ? <>Remembered your password? <button type="button" onClick={() => changeMode('signin')}>Back to sign in</button></>
              : <>New here? <button type="button" onClick={() => changeMode('signup')}>Create account</button></>}
        </div>
        <div className="auth-footnote">Create account · Sign in anytime · Reset password when needed</div>
      </section>
    </main>
  );
}
