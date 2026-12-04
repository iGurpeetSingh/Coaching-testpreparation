import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [sessionLoading, setSessionLoading] = useState(isSupabaseConfigured);
  const [memberships, setMemberships] = useState([]);
  const [membershipsLoading, setMembershipsLoading] = useState(false);
  const [membershipError, setMembershipError] = useState('');

  useEffect(() => {
    if (!supabase) {
      setSessionLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) console.error('Could not restore Supabase session:', error.message);
      setSession(data?.session ?? null);
      setSessionLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      setSessionLoading(false);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, []);

  const refreshMemberships = useCallback(async () => {
    if (!supabase || !session?.user) {
      setMemberships([]);
      setMembershipError('');
      return [];
    }

    setMembershipsLoading(true);
    setMembershipError('');

    const { data, error } = await supabase
      .from('institute_memberships')
      .select('id, institute_id, role_code, membership_status, institutes(name, slug)')
      .eq('user_id', session.user.id)
      .eq('membership_status', 'active');

    if (error) {
      setMemberships([]);
      setMembershipError(error.message);
      setMembershipsLoading(false);
      return [];
    }

    const rows = data ?? [];
    setMemberships(rows);
    setMembershipsLoading(false);
    return rows;
  }, [session?.user?.id]);

  useEffect(() => {
    refreshMemberships();
  }, [refreshMemberships]);

  const signIn = useCallback(async (email, password) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data;
  }, []);

  const signUp = useCallback(async ({ fullName, email, password }) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName.trim() },
      },
    });
    if (error) throw error;
    return data;
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setMemberships([]);
  }, []);

  const resetPassword = useCallback(async (email) => {
    if (!supabase) throw new Error('Supabase is not configured.');
    const redirectTo = window.location.origin;
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
  }, []);

  const value = useMemo(() => ({
    configured: isSupabaseConfigured,
    supabase,
    session,
    user: session?.user ?? null,
    sessionLoading,
    memberships,
    membershipsLoading,
    membershipError,
    refreshMemberships,
    signIn,
    signUp,
    signOut,
    resetPassword,
  }), [
    session,
    sessionLoading,
    memberships,
    membershipsLoading,
    membershipError,
    refreshMemberships,
    signIn,
    signUp,
    signOut,
    resetPassword,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider.');
  return value;
}
