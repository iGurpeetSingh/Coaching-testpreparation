import { useState } from 'react';
import { useAuth } from '../context/AuthContext.jsx';

function getFriendlyAuthError(submitError) {
  const code = String(submitError?.code || '').toLowerCase();
  const message = String(submitError?.message || '');
  const normalizedMessage = message.toLowerCase();

  if (
    code === 'over_email_send_rate_limit' ||
    normalizedMessage.includes('email rate limit exceeded')
  ) {
    return 'Supabase has reached its built-in email limit (2 emails per hour for the whole project). This is not a password problem. Do not keep retrying. First check Supabase → Authentication → Users to see whether this email is already listed. For a quick development test, turn off Confirm email in Supabase. Before real users sign up, configure Custom SMTP and turn email confirmation back on.';
  }

  if (code === 'email_address_not_authorized' || normalizedMessage.includes('email address not authorized')) {
    return 'Supabase’s built-in email service only sends to project team addresses. Configure Custom SMTP in Supabase Authentication settings to send confirmation emails to other addresses.';
  }

  if (code === 'user_already_exists' || normalizedMessage.includes('user already registered')) {
    return 'An account with this email already exists. Switch to Sign in and use the same email and password.';
  }

  if (submitError?.status === 429) {
    return 'Too many authentication requests were made. Stop retrying and try again after the limit resets.';
  }

  return message || 'Account action failed. Please try again.';
}

export default function AuthScreen({ configurationMissing = false }) {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState('signin');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(event) {
    event.preventDefault();
    setNotice('');
    setError('');

    if (mode === 'signup' && password !== confirmPassword) {
      setError('Passwords do not match. Please check both fields.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const result = await signUp({ fullName, email, password });

        // Registration always returns to the sign-in screen.
        // The user must explicitly log in as the next step.
        setMode('signin');
        setPassword('');
        setConfirmPassword('');
        setFullName('');
        setNotice(
          result.requiresEmailVerification
            ? 'Account created. Please verify your email using the link we sent, then sign in here.'
            : 'Account created successfully. Now sign in with your email and password.'
        );
      } else {
        await signIn(email, password);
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
  const title = isSignup ? 'Create your account' : 'Welcome back';
  const subtitle = isSignup
    ? 'Create your ALIENS account first. You will sign in separately after registration.'
    : 'Sign in with the account you just created.';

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
          <label>
            Email address
            <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" required />
          </label>
          <label>
            Password
            <input type="password" autoComplete={isSignup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isSignup ? 'Create a password' : 'Enter your password'} minLength={8} required />
          </label>
          {isSignup && (
            <label>
              Confirm password
              <input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} placeholder="Enter the same password again" minLength={8} required />
            </label>
          )}
          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
            {!busy && <span>→</span>}
          </button>
        </form>

        <div className="auth-switch">
          {isSignup
            ? <>Already created an account? <button type="button" onClick={() => changeMode('signin')}>Sign in</button></>
            : <>New here? <button type="button" onClick={() => changeMode('signup')}>Create account</button></>}
        </div>
        <div className="auth-footnote">Create account · Verify email if prompted · Sign in</div>
      </section>
    </main>
  );
}
