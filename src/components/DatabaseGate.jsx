import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';

const PROJECT_SQL_URL = 'https://supabase.com/dashboard/project/zmozuemtdjfpjbcnzjas/sql/new';
const SCHEMA_URL = 'https://github.com/iGurpeetSingh/Coaching-testpreparation/blob/main/supabase/schema.sql';

function Brand() {
  return (
    <div className="auth-brand">
      <span>A</span>
      <div><b>ALIENS</b><small>COACHING CLOUD</small></div>
    </div>
  );
}

export default function DatabaseGate({ user, children }) {
  const [state, setState] = useState('checking');
  const [membership, setMembership] = useState(null);
  const [error, setError] = useState('');
  const [instituteName, setInstituteName] = useState('');
  const [instituteSlug, setInstituteSlug] = useState('');
  const [busy, setBusy] = useState(false);

  const loadDatabaseAccess = useCallback(async () => {
    if (!supabase) {
      setState('not-configured');
      return;
    }

    setState('checking');
    setError('');

    const { data: health, error: healthError } = await supabase.rpc('health_check');
    if (healthError || !health?.ok) {
      setError(healthError?.message || 'The database health check did not return OK.');
      setState('schema-missing');
      return;
    }

    const { data, error: membershipError } = await supabase
      .from('institute_memberships')
      .select('id, institute_id, role_code, membership_status, institute:institutes(id, name, slug, status)')
      .eq('user_id', user.id)
      .eq('membership_status', 'active');

    if (membershipError) {
      setError(membershipError.message);
      setState('database-error');
      return;
    }

    if (!data?.length) {
      setMembership(null);
      setState('create-institute');
      return;
    }

    const current = data.find((item) => item.institute?.status === 'active') || data[0];
    if (!current?.institute) {
      setError('Your institute membership was found, but the institute record is unavailable. Ask an administrator to review your membership.');
      setState('database-error');
      return;
    }

    setMembership(current);
    setState('ready');
  }, [user.id]);

  useEffect(() => {
    loadDatabaseAccess();
  }, [loadDatabaseAccess]);

  function updateInstituteName(value) {
    setInstituteName(value);
    const slug = value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80);
    setInstituteSlug(slug);
  }

  async function handleCreateInstitute(event) {
    event.preventDefault();
    setBusy(true);
    setError('');

    const { error: createError } = await supabase.rpc('create_first_institute', {
      _name: instituteName.trim(),
      _slug: instituteSlug.trim(),
    });

    if (createError) {
      setError(createError.message);
      setBusy(false);
      return;
    }

    await loadDatabaseAccess();
    setBusy(false);
  }

  if (state === 'ready') {
    return typeof children === 'function' ? children({ membership, institute: membership.institute }) : children;
  }

  if (state === 'checking') {
    return (
      <main className="auth-shell">
        <section className="auth-card db-gate-card">
          <Brand />
          <div className="auth-badge"><i /> DATABASE CHECK</div>
          <h1>Connecting your workspace</h1>
          <p className="auth-subtitle">Checking Supabase database access and your institute membership.</p>
          <div className="db-loading"><span /> Verifying database connection…</div>
        </section>
      </main>
    );
  }

  if (state === 'schema-missing' || state === 'not-configured' || state === 'database-error') {
    return (
      <main className="auth-shell">
        <section className="auth-card db-gate-card">
          <Brand />
          <div className="auth-badge"><i /> DATABASE SETUP</div>
          <h1>{state === 'not-configured' ? 'Database connection is missing' : state === 'schema-missing' ? 'Database schema is not installed' : 'Database access needs attention'}</h1>
          <p className="auth-subtitle">
            {state === 'schema-missing'
              ? 'The app could not find the database health-check function. The Supabase schema must be installed once before records can be saved.'
              : state === 'not-configured'
                ? 'Supabase URL or publishable key is missing from the Vercel environment.'
                : 'Supabase responded, but the app could not load your institute access.'}
          </p>
          {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
          {state === 'schema-missing' && (
            <div className="db-steps">
              <b>Install the database schema</b>
              <ol>
                <li>Open the Supabase SQL Editor for the ALIENS project.</li>
                <li>Open the schema file from GitHub and copy the complete SQL.</li>
                <li>Paste it into a new SQL query and press Run once.</li>
                <li>Return here and click Recheck database.</li>
              </ol>
              <a href={SCHEMA_URL} target="_blank" rel="noreferrer">Open complete schema.sql ↗</a>
              <a href={PROJECT_SQL_URL} target="_blank" rel="noreferrer">Open Supabase SQL Editor ↗</a>
            </div>
          )}
          <button className="auth-submit" type="button" onClick={loadDatabaseAccess}>Recheck database <span>→</span></button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-shell">
      <section className="auth-card db-gate-card">
        <Brand />
        <div className="auth-badge"><i /> FIRST-TIME WORKSPACE SETUP</div>
        <h1>Create your institute</h1>
        <p className="auth-subtitle">Your account is ready. Create the first institute to open AdmitCRM, TutorDesk and DoubtDesk.</p>
        {error && <div className="auth-alert auth-alert-error" role="alert">{error}</div>}
        <form className="auth-form" onSubmit={handleCreateInstitute}>
          <label>
            Institute name
            <input value={instituteName} onChange={(event) => updateInstituteName(event.target.value)} placeholder="e.g. ALIENS Coaching Centre" minLength={2} maxLength={120} required />
          </label>
          <label>
            Institute URL slug
            <input value={instituteSlug} onChange={(event) => setInstituteSlug(event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').replace(/--+/g, '-'))} placeholder="aliens-coaching-centre" minLength={3} maxLength={80} pattern="[a-z0-9]+(-[a-z0-9]+)*" required />
          </label>
          <div className="db-role-note">Your current account <b>{user.email}</b> will be added as the first Institute Admin. This one-time setup is only available while the database has no institutes.</div>
          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? 'Creating institute…' : 'Create institute'}
            {!busy && <span>→</span>}
          </button>
        </form>
        <div className="auth-footnote">Database connected · First admin setup · Institute-scoped records</div>
      </section>
    </main>
  );
}
