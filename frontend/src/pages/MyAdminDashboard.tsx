import React, { useState, useEffect } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { StatusBadge } from '../components/ui/StatusBadge';
import { adminApi } from '../utils/adminApi';
import { useAuthState } from '../utils/auth';
import { supabase } from '../lib/supabase';

export default function MyAdminDashboard() {
  const { user, loading: authLoading } = useAuthState();
  const [activeTab, setActiveTab] = useState('users');

  return (
    <div className="min-h-screen bg-[#121212] text-white">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">User Management Dashboard</h1>
          <p className="text-gray-400">Manage users and perform admin actions</p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex space-x-1 bg-gray-800 p-1 rounded-lg mb-8">
          {['users', 'settings'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-md text-sm font-medium capitalize transition-colors ${
                activeTab === tab
                  ? 'bg-[#0D47A1] text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {/* Users Tab */}
        {activeTab === 'users' && (
          <UserManagement />
        )}

        {/* Settings Tab */}
        {activeTab === 'settings' && (
          <AdminSettings />
        )}
      </div>
    </div>
  );
}

// User Management Component
function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [impersonating, setImpersonating] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      // Add cache busting
      const data = await adminApi.get(`/admin/users?t=${Date.now()}`);
      console.log('Fetched users:', data);
      setUsers(data);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleImpersonateUser = async (userId: string, userEmail: string) => {
    if (!confirm(`Are you sure you want to login as ${userEmail}? This will log you out of your admin session.`)) {
      return;
    }

    setImpersonating(true);
    try {
      // Call the backend to create an impersonation session
      const response = await adminApi.post('/admin/impersonate', { userId });

      if (response.success && response.session) {
        // Store the current admin session for restoration later
        const { data: { session: adminSession } } = await supabase.auth.getSession();
        if (adminSession) {
          localStorage.setItem('admin_session_backup', JSON.stringify(adminSession));
          localStorage.setItem('is_impersonating', 'true');
        }

        // Set the new impersonated session
        await supabase.auth.setSession({
          access_token: response.session.access_token,
          refresh_token: response.session.refresh_token
        });

        // Redirect to dashboard
        window.location.href = '/dashboard';
      } else {
        throw new Error('Failed to create impersonation session');
      }
    } catch (error) {
      console.error('Failed to impersonate user:', error);
      alert('Failed to impersonate user: ' + (error instanceof Error ? error.message : 'Unknown error'));
    } finally {
      setImpersonating(false);
    }
  };

  const filteredUsers = users.filter((user: any) =>
    user.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    user.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) return <LoadingSpinner />;

  return (
    <Card className="bg-gray-800 border-gray-700">
      <div className="p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-white">User Management</h3>
          <div className="flex items-center space-x-4">
            <input
              type="text"
              placeholder="Search users..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="px-4 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:outline-none focus:border-blue-500"
            />
            <Button size="sm" onClick={fetchUsers}>
              Refresh
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2 text-gray-400">Email</th>
                <th className="text-left py-2 text-gray-400">Name</th>
                <th className="text-left py-2 text-gray-400">Role</th>
                <th className="text-left py-2 text-gray-400">Subscription</th>
                <th className="text-left py-2 text-gray-400">Accounts</th>
                <th className="text-left py-2 text-gray-400">Campaigns</th>
                <th className="text-left py-2 text-gray-400">Created</th>
                <th className="text-left py-2 text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user: any) => (
                <tr key={user.id} className="border-b border-gray-700 hover:bg-gray-750">
                  <td className="py-2 text-white">{user.email}</td>
                  <td className="py-2 text-gray-300">{user.full_name || '-'}</td>
                  <td className="py-2">
                    <span className={`px-2 py-1 rounded text-xs ${
                      user.role === 'admin' ? 'bg-purple-600 text-white' : 'bg-gray-600 text-gray-200'
                    }`}>
                      {user.role || 'user'}
                    </span>
                  </td>
                  <td className="py-2">
                    <StatusBadge status={(user.subscription_status || 'inactive') as any} />
                  </td>
                  <td className="py-2 text-gray-300">{user.account_count || 0}</td>
                  <td className="py-2 text-gray-300">{user.campaign_count || 0}</td>
                  <td className="py-2 text-gray-400">
                    {user.created_at ? new Date(user.created_at).toLocaleDateString() : '-'}
                  </td>
                  <td className="py-2">
                    <div className="flex space-x-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleImpersonateUser(user.id, user.email)}
                        disabled={impersonating || user.role === 'admin'}
                        title={user.role === 'admin' ? 'Cannot impersonate admin users' : 'Login as this user'}
                      >
                        {impersonating ? 'Loading...' : 'Login As'}
                      </Button>
                      <Button size="sm" variant="outline">
                        View Details
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {filteredUsers.length === 0 && (
            <div className="text-center py-8 text-gray-400">
              No users found
            </div>
          )}
        </div>
      </div>
    </Card>
  );
}

// Admin Settings Component
function AdminSettings() {
  return (
    <Card className="bg-gray-800 border-gray-700">
      <div className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Admin Settings</h3>
        <div className="space-y-4">
          <div>
            <h4 className="text-md text-white mb-2">Session Management</h4>
            <p className="text-gray-400 text-sm mb-4">
              Manage admin sessions and impersonation settings
            </p>
            <Button size="sm" variant="outline">
              View Active Sessions
            </Button>
          </div>
          <div className="border-t border-gray-700 pt-4">
            <h4 className="text-md text-white mb-2">Activity Logs</h4>
            <p className="text-gray-400 text-sm mb-4">
              View admin activity and impersonation history
            </p>
            <Button size="sm" variant="outline">
              View Logs
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
