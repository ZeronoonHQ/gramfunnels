import React from 'react';
import { supabase } from '../lib/supabase';
import { Button } from './ui/Button';

export function ImpersonationBanner() {
  const [isImpersonating, setIsImpersonating] = React.useState(false);

  React.useEffect(() => {
    // Check if we're in impersonation mode
    const checkImpersonation = () => {
      const impersonating = localStorage.getItem('is_impersonating') === 'true';
      setIsImpersonating(impersonating);
    };

    checkImpersonation();

    // Re-check on storage changes (in case it's updated in another tab)
    window.addEventListener('storage', checkImpersonation);
    return () => window.removeEventListener('storage', checkImpersonation);
  }, []);

  const handleEndImpersonation = async () => {
    try {
      // Get the stored admin session
      const adminSessionStr = localStorage.getItem('admin_session_backup');
      if (!adminSessionStr) {
        throw new Error('No admin session found');
      }

      const adminSession = JSON.parse(adminSessionStr);

      // Restore the admin session
      await supabase.auth.setSession({
        access_token: adminSession.access_token,
        refresh_token: adminSession.refresh_token
      });

      // Clean up impersonation flags
      localStorage.removeItem('admin_session_backup');
      localStorage.removeItem('is_impersonating');

      // Redirect to admin dashboard
      window.location.href = '/my-admin';
    } catch (error) {
      console.error('Failed to end impersonation:', error);
      alert('Failed to end impersonation. Please log out and log back in.');
    }
  };

  if (!isImpersonating) {
    return null;
  }

  return (
    <div className="fixed top-0 left-0 right-0 z-50 bg-gradient-to-r from-purple-600 to-purple-800 text-white px-4 py-3 shadow-lg">
      <div className="container mx-auto flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <svg
            className="w-5 h-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
            />
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
            />
          </svg>
          <span className="font-semibold">
            You are viewing this account as an administrator
          </span>
        </div>
        <Button
          onClick={handleEndImpersonation}
          size="sm"
          variant="outline"
          className="bg-white text-purple-700 hover:bg-gray-100 border-white"
        >
          End Impersonation
        </Button>
      </div>
    </div>
  );
}
