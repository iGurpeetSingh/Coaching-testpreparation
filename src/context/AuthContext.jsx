import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(isSupabaseConfigured);
  const [passwordRecovery, setPasswordRecovery] = useState(false);

  useEffect(() => {
    if (!supabase) {
      setSessionLoading(false);
      return undefined;
    }

    let active = true;

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true);
      if (event === 'SIGNED_OUT') setPasswordRecovery(false);
      setSession(nextSession);
      setSessionLoading(false);
    });

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error('Could not restore Supabase session:', error.message);
      setSession(data?.session ?? null);
      setSessionLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const acceptPendingStudentInvite = useCallback(async () => {
    if (!supabase) return false;
    let code = '';
    try {
      code = window.sessionStorage.getItem('aliens-student-invite-code') || '';
    } catch {
      code = '';
    }
    if (!code) return false;

    const { error } = await supabase.rpc('accept_student_invite', { _invite_code: code });
    if (error) {
      await supabase.auth.signOut({ scope: 'local' });
      throw new Error(`Your login is valid, but the student invitation could not be accepted: ${error.message}. Check that you used the invited email address and the migration has been run.`);
    }
    try { window.sessionStorage.removeItem('aliens-student-invite-code'); } catch {}
    // The membership row was added after the original database-gate check; reload
    // so DatabaseGate fetches the new student role and opens the learning portal.
    window.location.reload();
    return true;
  }, []);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw error;
    const inviteAccepted = await acceptPendingStudentInvite();
    return { ...data, inviteAccepted };
  }, [acceptPendingStudentInvite]);

  const signUp = useCallback(async ({ fullName, email, password, inviteCode }) => {
    if (!supabase) throw new Error('Supabase is not configured.');

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });

    if (error) throw error;
    if (inviteCode?.trim()) {
      try { window.sessionStorage.setItem('aliens-student-invite-code', inviteCode.trim()); } catch {}
    }
    if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error('An account with this email may already exist. Please sign in instead.');
    }

    // With Supabase email confirmation disabled, signUp returns a session.
    // Keep that session so the new user enters the app immediately.
    let inviteAccepted = false;
    if (data.session && inviteCode?.trim()) {
      try {
        inviteAccepted = await acceptPendingStudentInvite();
      } catch (inviteError) {
        await supabase.auth.signOut({ scope: 'local' });
        throw inviteError;
      }
    }

    if (data.session) {
      setSession(data.session);
      setSessionLoading(false);
    }

    return {
      user: data.user,
      session: data.session,
      inviteAccepted,
      requiresEmailVerification: !data.session,
    };
  }, [acceptPendingStudentInvite]);

  const resetPassword = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: window.location.origin,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (password) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;

    // End the recovery session so the user signs in again with the new password.
    const { error: signOutError } = await supabase.auth.signOut({ scope: 'local' });
    if (signOutError) throw signOutError;
    setPasswordRecovery(false);
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) throw error;
  }, []);

  const value = useMemo(() => ({
    configured: isSupabaseConfigured,
    session,
    user: session?.user ?? null,
    sessionLoading,
    passwordRecovery,
    signIn,
    signUp,
    resetPassword,
    updatePassword,
    signOut,
  }), [session, sessionLoading, passwordRecovery, signIn, signUp, resetPassword, updatePassword, signOut]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
