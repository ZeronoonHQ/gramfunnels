import React from 'react';
import { supabase } from '../lib/supabase';
import type { User } from '@supabase/supabase-js';

export const authUtils = {
  // Get current user
  async getCurrentUser() {
    const { data: { user } } = await supabase.auth.getUser();
    return user;
  },

  // Get current session
  async getCurrentSession() {
    const { data: { session } } = await supabase.auth.getSession();
    return session;
  },

  // Sign in with Google
  async signInWithGoogle() {
    return await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/dashboard`
      }
    });
  },

  // Sign in with Google for landing page checkout
  async signInWithGoogleForCheckout() {
    return await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/?checkout=continue`
      }
    });
  },

  // Sign in with email
  async signInWithEmail(email: string, password: string) {
    return await supabase.auth.signInWithPassword({
      email,
      password
    });
  },

  // Sign up with email
  async signUpWithEmail(email: string, password: string) {
    return await supabase.auth.signUp({
      email,
      password
    });
  },

  // Sign out
  async signOut() {
    return await supabase.auth.signOut();
  },

  // Listen to auth changes
  onAuthStateChange(callback: (event: string, session: any) => void) {
    return supabase.auth.onAuthStateChange(callback);
  }
};

// Get authentication provider for a user
export function getAuthProvider(user: User | null): 'google' | 'email' | 'unknown' {
  if (!user?.identities || user.identities.length === 0) {
    return 'unknown';
  }

  const provider = user.identities[0].provider;

  if (provider === 'google') return 'google';
  if (provider === 'email') return 'email';

  return 'unknown';
}

// Check if user can change password (only email/password users)
export function canChangePassword(user: User | null): boolean {
  // Only email/password users can change passwords
  // OAuth users don't have Supabase passwords
  return getAuthProvider(user) === 'email';
}

// Simple hook for auth state
export const useAuthState = () => {
  const [user, setUser] = React.useState<User | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    let mounted = true;
    let retryCount = 0;
    const maxRetries = 3;

    // Get initial session - more reliable than getUser
    const initializeAuth = async () => {
      try {
        // Use getSession instead of getUser - it's cached in localStorage
        // and less prone to network issues
        const { data: { session }, error } = await supabase.auth.getSession();

        if (error) {
          // Check if it's an actual auth error or just a network issue
          const isAuthError = error.message?.includes('session') ||
                            error.message?.includes('token') ||
                            error.message?.includes('unauthorized');

          if (isAuthError) {
            // Real auth error - user is not authenticated
            console.log('Auth error detected, user not authenticated');
            if (mounted) {
              setUser(null);
              setLoading(false);
            }
          } else {
            // Network or temporary error - retry
            console.warn('Temporary error getting session, will retry:', error);
            if (retryCount < maxRetries && mounted) {
              retryCount++;
              setTimeout(() => initializeAuth(), 1000 * retryCount); // exponential backoff
            } else {
              // After max retries, keep existing state but stop loading
              if (mounted) {
                setLoading(false);
              }
            }
          }
          return;
        }

        if (mounted) {
          setUser(session?.user ?? null);
          setLoading(false);
        }
      } catch (error) {
        console.error('Error getting session:', error);
        // On catch, retry instead of immediately logging out
        if (retryCount < maxRetries && mounted) {
          retryCount++;
          setTimeout(() => initializeAuth(), 1000 * retryCount);
        } else {
          // After retries exhausted, stop loading but don't clear user
          // Let the auth state change listener handle actual logouts
          if (mounted) {
            setLoading(false);
          }
        }
      }
    };

    initializeAuth();

    // Listen for auth changes
    const { data: { subscription } } = authUtils.onAuthStateChange((event, session) => {
      console.log('Auth state changed:', event, session?.user?.id);
      if (mounted) {
        setUser(session?.user ?? null);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  return { user, loading };
};