import React, { useState, useEffect } from 'react';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { LoadingSpinner } from '../components/ui/LoadingSpinner';
import { StatusBadge } from '../components/ui/StatusBadge';
import { adminApi } from '../utils/adminApi';
import { useAuthState } from '../utils/auth';

interface DashboardStats {
  users: {
    total: number;
    active: number;
    trial: number;
    paid: number;
  };
  campaigns: {
    total: number;
    active: number;
    paused: number;
    completed: number;
  };
  accounts: {
    total: number;
    verified: number;
    warming: number;
    flagged: number;
  };
  system: {
    messagesLastHour: number;
    errorRate: number;
    uptime: string;
    activeWorkers: number;
    memory: {
      used: number;
      total: number;
      percentage: number;
    };
    cpu: {
      usage: number;
      cores: number;
    };
  };
}

interface RecentActivity {
  id: string;
  type: string;
  user_id: string;
  description: string;
  timestamp: string;
  status: string;
}

export default function AdminDashboard() {
  const { user, loading: authLoading } = useAuthState();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentActivity, setRecentActivity] = useState<RecentActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000); // Refresh every 30 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [statsData, activityData] = await Promise.all([
        adminApi.get('/admin/stats'),
        adminApi.get('/admin/recent-activity'),
      ]);

      setStats(statsData);
      setRecentActivity(activityData);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <LoadingSpinner />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <div className="text-center">
          <h2 className="text-xl text-white mb-2">Error Loading Dashboard</h2>
          <p className="text-gray-400">{error}</p>
          <Button onClick={fetchDashboardData} className="mt-4">
            Retry
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#121212] text-white">
      <div className="container mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-white mb-2">GramFunnels Admin Dashboard</h1>
          <p className="text-gray-400">Monitor and manage your platform</p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex space-x-1 bg-gray-800 p-1 rounded-lg mb-8">
          {['overview', 'processes', 'logs', 'queues', 'retries', 'users', 'campaigns', 'accounts'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 rounded-md text-sm font-medium capitalize transition-colors ${
                activeTab === tab
                  ? 'bg-[#0D47A1] text-white'
                  : 'text-gray-400 hover:text-white'
              }`}
            >
              {tab === 'processes' ? 'Server Processes' : tab}
            </button>
          ))}
        </div>

        {/* Overview Tab */}
        {activeTab === 'overview' && (
          <div className="space-y-8">
            {/* Key Metrics */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <Card className="bg-gray-800 border-gray-700">
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-400">Total Users</p>
                      <p className="text-2xl font-bold text-white">{stats?.users.total}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-green-400">Active: {stats?.users.active}</p>
                      <p className="text-xs text-blue-400">Trial: {stats?.users.trial}</p>
                      <p className="text-xs text-purple-400">Paid: {stats?.users.paid}</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="bg-gray-800 border-gray-700">
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-400">Campaigns</p>
                      <p className="text-2xl font-bold text-white">{stats?.campaigns.total}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-green-400">Active: {stats?.campaigns.active}</p>
                      <p className="text-xs text-yellow-400">Paused: {stats?.campaigns.paused}</p>
                      <p className="text-xs text-gray-400">Done: {stats?.campaigns.completed}</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="bg-gray-800 border-gray-700">
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-400">Social Accounts</p>
                      <p className="text-2xl font-bold text-white">{stats?.accounts.total}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-green-400">Verified: {stats?.accounts.verified}</p>
                      <p className="text-xs text-blue-400">Warming: {stats?.accounts.warming}</p>
                      <p className="text-xs text-red-400">Flagged: {stats?.accounts.flagged}</p>
                    </div>
                  </div>
                </div>
              </Card>

              <Card className="bg-gray-800 border-gray-700">
                <div className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-sm text-gray-400">System Health</p>
                      <p className="text-2xl font-bold text-green-400">Online</p>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-gray-300">Uptime: {stats?.system.uptime}</p>
                      <p className="text-xs text-blue-400">Workers: {stats?.system.activeWorkers}</p>
                      <p className="text-xs text-gray-300">Error: {stats?.system.errorRate}%</p>
                    </div>
                  </div>
                </div>
              </Card>
            </div>

            {/* Recent Activity */}
            <Card className="bg-gray-800 border-gray-700">
              <div className="p-6">
                <h3 className="text-lg font-semibold text-white mb-4">Recent Activity</h3>
                <div className="space-y-3">
                  {recentActivity.map((activity) => (
                    <div key={activity.id} className="flex items-center justify-between py-3 border-b border-gray-700 last:border-b-0">
                      <div className="flex-1">
                        <p className="text-sm text-white">{activity.description}</p>
                        <p className="text-xs text-gray-400">{new Date(activity.timestamp).toLocaleString()}</p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <span className="text-xs text-gray-400">{activity.type}</span>
                        <StatusBadge status={activity.status} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Card>
          </div>
        )}

        {/* Server Processes Tab */}
        {activeTab === 'processes' && (
          <ServerProcesses />
        )}

        {/* Logs Tab */}
        {activeTab === 'logs' && (
          <LogViewer />
        )}

        {/* Queues Tab */}
        {activeTab === 'queues' && (
          <QueueMonitoring />
        )}

        {/* Retries Tab */}
        {activeTab === 'retries' && (
          <RetryMonitoring />
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <UserManagement />
        )}

        {/* Campaigns Tab */}
        {activeTab === 'campaigns' && (
          <CampaignMonitoring />
        )}

        {/* Accounts Tab */}
        {activeTab === 'accounts' && (
          <AccountManagement />
        )}

      </div>
    </div>
  );
}

// Server Processes Component
function ServerProcesses() {
  const [processes, setProcesses] = useState([]);
  const [systemInfo, setSystemInfo] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProcesses();
    const interval = setInterval(fetchProcesses, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchProcesses = async () => {
    try {
      const [processesData, systemData] = await Promise.all([
        adminApi.get('/admin/processes'),
        adminApi.get('/admin/system-info')
      ]);
      
      setProcesses(processesData);
      setSystemInfo(systemData);
    } catch (error) {
      console.error('Failed to fetch processes:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* System Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">CPU Usage</h4>
            <p className="text-2xl font-bold text-white">{systemInfo?.cpu?.usage}%</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Memory</h4>
            <p className="text-2xl font-bold text-white">{systemInfo?.memory?.percentage}%</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Active Processes</h4>
            <p className="text-2xl font-bold text-green-400">{processes.length}</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Load Average</h4>
            <p className="text-2xl font-bold text-white">{systemInfo?.loadAvg}</p>
          </div>
        </Card>
      </div>

      {/* Process List */}
      <Card className="bg-gray-800 border-gray-700">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Running Processes</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="text-left py-2 text-gray-400">Process</th>
                  <th className="text-left py-2 text-gray-400">PID</th>
                  <th className="text-left py-2 text-gray-400">Status</th>
                  <th className="text-left py-2 text-gray-400">CPU</th>
                  <th className="text-left py-2 text-gray-400">Memory</th>
                  <th className="text-left py-2 text-gray-400">Uptime</th>
                  <th className="text-left py-2 text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {processes.map((process: any) => (
                  <tr key={process.pid} className="border-b border-gray-700">
                    <td className="py-2 text-white">{process.name}</td>
                    <td className="py-2 text-gray-300">{process.pid}</td>
                    <td className="py-2">
                      <StatusBadge status={process.status} />
                    </td>
                    <td className="py-2 text-gray-300">{process.cpu}%</td>
                    <td className="py-2 text-gray-300">{process.memory}MB</td>
                    <td className="py-2 text-gray-400">{process.uptime}</td>
                    <td className="py-2">
                      <div className="flex space-x-2">
                        <Button size="sm" variant="outline">
                          Restart
                        </Button>
                        <Button size="sm" variant="destructive">
                          Kill
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
}

// Log Viewer Component
function LogViewer() {
  const [logs, setLogs] = useState([]);
  const [logLevel, setLogLevel] = useState('all');
  const [logService, setLogService] = useState('all');
  const [loading, setLoading] = useState(true);
  const [autoRefresh, setAutoRefresh] = useState(true);

  useEffect(() => {
    fetchLogs();
    let interval: NodeJS.Timeout;
    if (autoRefresh) {
      interval = setInterval(fetchLogs, 3000); // Refresh every 3 seconds
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [logLevel, logService, autoRefresh]);

  const fetchLogs = async () => {
    try {
      const data = await adminApi.get(`/admin/logs?level=${logLevel}&service=${logService}&limit=100`);
      setLogs(data);
    } catch (error) {
      console.error('Failed to fetch logs:', error);
    } finally {
      setLoading(false);
    }
  };

  const clearLogs = async () => {
    try {
      await adminApi.post('/admin/logs/clear');
      setLogs([]);
    } catch (error) {
      console.error('Failed to clear logs:', error);
    }
  };

  const getLogLevelColor = (level: string) => {
    switch (level.toLowerCase()) {
      case 'error': return 'text-red-400';
      case 'warn': return 'text-yellow-400';
      case 'info': return 'text-blue-400';
      case 'debug': return 'text-gray-400';
      default: return 'text-white';
    }
  };

  return (
    <div className="space-y-6">
      {/* Log Controls */}
      <Card className="bg-gray-800 border-gray-700">
        <div className="p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <div>
                <label className="text-sm text-gray-400">Log Level:</label>
                <select
                  value={logLevel}
                  onChange={(e) => setLogLevel(e.target.value)}
                  className="ml-2 bg-gray-700 text-white px-3 py-1 rounded border border-gray-600"
                >
                  <option value="all">All</option>
                  <option value="error">Error</option>
                  <option value="warn">Warning</option>
                  <option value="info">Info</option>
                  <option value="debug">Debug</option>
                </select>
              </div>
              <div>
                <label className="text-sm text-gray-400">Service:</label>
                <select
                  value={logService}
                  onChange={(e) => setLogService(e.target.value)}
                  className="ml-2 bg-gray-700 text-white px-3 py-1 rounded border border-gray-600"
                >
                  <option value="all">All Services</option>
                  <option value="instagram">Instagram</option>
                  <option value="twitter">Twitter</option>
                  <option value="scheduler">Scheduler</option>
                  <option value="warmup">Warmup</option>
                  <option value="api">API</option>
                </select>
              </div>
            </div>
            <div className="flex items-center space-x-4">
              <label className="flex items-center text-sm text-gray-400">
                <input
                  type="checkbox"
                  checked={autoRefresh}
                  onChange={(e) => setAutoRefresh(e.target.checked)}
                  className="mr-2"
                />
                Auto Refresh
              </label>
              <Button onClick={fetchLogs} size="sm">
                Refresh
              </Button>
              <Button onClick={clearLogs} size="sm" variant="destructive">
                Clear Logs
              </Button>
            </div>
          </div>
        </div>
      </Card>

      {/* Log Display */}
      <Card className="bg-gray-800 border-gray-700">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-white mb-4">System Logs</h3>
          <div className="bg-black rounded p-4 h-96 overflow-y-auto font-mono text-sm">
            {loading ? (
              <div className="flex justify-center items-center h-full">
                <LoadingSpinner />
              </div>
            ) : logs.length === 0 ? (
              <div className="text-gray-400 text-center">No logs found</div>
            ) : (
              logs.map((log: any, index) => (
                <div key={index} className="mb-1">
                  <span className="text-gray-500">{new Date(log.timestamp).toLocaleString()}</span>
                  {' '}
                  <span className={`font-semibold ${getLogLevelColor(log.level)}`}>[{log.level.toUpperCase()}]</span>
                  {' '}
                  <span className="text-purple-400">{log.service}:</span>
                  {' '}
                  <span className="text-white">{log.message}</span>
                  {log.metadata && (
                    <div className="text-gray-400 text-xs ml-4 mt-1">
                      {JSON.stringify(log.metadata, null, 2)}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

// Queue Monitoring Component
function QueueMonitoring() {
  const [queues, setQueues] = useState([]);
  const [queueStats, setQueueStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchQueueData();
    const interval = setInterval(fetchQueueData, 5000); // Refresh every 5 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchQueueData = async () => {
    try {
      const [queuesData, statsData] = await Promise.all([
        adminApi.get('/admin/queues'),
        adminApi.get('/admin/queue-stats')
      ]);
      
      setQueues(queuesData);
      setQueueStats(statsData);
    } catch (error) {
      console.error('Failed to fetch queue data:', error);
    } finally {
      setLoading(false);
    }
  };

  const pauseQueue = async (queueName: string) => {
    try {
      await adminApi.post(`/admin/queues/${queueName}/pause`);
      fetchQueueData();
    } catch (error) {
      console.error('Failed to pause queue:', error);
    }
  };

  const resumeQueue = async (queueName: string) => {
    try {
      await adminApi.post(`/admin/queues/${queueName}/resume`);
      fetchQueueData();
    } catch (error) {
      console.error('Failed to resume queue:', error);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Queue Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Total Jobs</h4>
            <p className="text-2xl font-bold text-white">{queueStats?.totalJobs || 0}</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Active Jobs</h4>
            <p className="text-2xl font-bold text-green-400">{queueStats?.activeJobs || 0}</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Failed Jobs</h4>
            <p className="text-2xl font-bold text-red-400">{queueStats?.failedJobs || 0}</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Jobs/Hour</h4>
            <p className="text-2xl font-bold text-blue-400">{queueStats?.jobsPerHour || 0}</p>
          </div>
        </Card>
      </div>

      {/* Queue Details */}
      <Card className="bg-gray-800 border-gray-700">
        <div className="p-6">
          <h3 className="text-lg font-semibold text-white mb-4">Queue Status</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="text-left py-2 text-gray-400">Queue Name</th>
                  <th className="text-left py-2 text-gray-400">Status</th>
                  <th className="text-left py-2 text-gray-400">Pending</th>
                  <th className="text-left py-2 text-gray-400">Active</th>
                  <th className="text-left py-2 text-gray-400">Completed</th>
                  <th className="text-left py-2 text-gray-400">Failed</th>
                  <th className="text-left py-2 text-gray-400">Retrying</th>
                  <th className="text-left py-2 text-gray-400">Rate</th>
                  <th className="text-left py-2 text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {queues.map((queue: any) => (
                  <tr key={queue.name} className="border-b border-gray-700">
                    <td className="py-2 text-white font-semibold">{queue.name}</td>
                    <td className="py-2">
                      <StatusBadge status={queue.status} />
                    </td>
                    <td className="py-2 text-yellow-400">{queue.pending}</td>
                    <td className="py-2 text-green-400">{queue.active}</td>
                    <td className="py-2 text-blue-400">{queue.completed}</td>
                    <td className="py-2 text-red-400">{queue.failed}</td>
                    <td className="py-2 text-orange-400">{queue.retrying || 0}</td>
                    <td className="py-2 text-gray-300">{queue.rate}/min</td>
                    <td className="py-2">
                      <div className="flex space-x-2">
                        {queue.status === 'paused' ? (
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => resumeQueue(queue.name)}
                          >
                            Resume
                          </Button>
                        ) : (
                          <Button 
                            size="sm" 
                            variant="outline"
                            onClick={() => pauseQueue(queue.name)}
                          >
                            Pause
                          </Button>
                        )}
                        <Button size="sm" variant="outline">
                          Details
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
}

// Retry Monitoring Component
function RetryMonitoring() {
  const [retries, setRetries] = useState([]);
  const [retryStats, setRetryStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchRetryData();
    const interval = setInterval(fetchRetryData, 10000); // Refresh every 10 seconds
    return () => clearInterval(interval);
  }, []);

  const fetchRetryData = async () => {
    try {
      const [retriesData, statsData] = await Promise.all([
        adminApi.get('/admin/retries'),
        adminApi.get('/admin/retry-stats')
      ]);
      
      setRetries(retriesData);
      setRetryStats(statsData);
    } catch (error) {
      console.error('Failed to fetch retry data:', error);
    } finally {
      setLoading(false);
    }
  };

  const retryJob = async (jobId: string) => {
    try {
      await adminApi.post(`/admin/retries/${jobId}/retry`);
      fetchRetryData();
    } catch (error) {
      console.error('Failed to retry job:', error);
    }
  };

  const deleteFailedJob = async (jobId: string) => {
    try {
      await adminApi.delete(`/admin/retries/${jobId}`);
      fetchRetryData();
    } catch (error) {
      console.error('Failed to delete job:', error);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="space-y-6">
      {/* Retry Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Failed Jobs</h4>
            <p className="text-2xl font-bold text-red-400">{retryStats?.failedJobs || 0}</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Retrying</h4>
            <p className="text-2xl font-bold text-yellow-400">{retryStats?.retryingJobs || 0}</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Max Retries Reached</h4>
            <p className="text-2xl font-bold text-red-600">{retryStats?.maxRetriesJobs || 0}</p>
          </div>
        </Card>
        <Card className="bg-gray-800 border-gray-700">
          <div className="p-4">
            <h4 className="text-sm text-gray-400">Success Rate</h4>
            <p className="text-2xl font-bold text-green-400">{retryStats?.successRate || 0}%</p>
          </div>
        </Card>
      </div>

      {/* Failed Jobs List */}
      <Card className="bg-gray-800 border-gray-700">
        <div className="p-6">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-lg font-semibold text-white">Failed Jobs</h3>
            <Button size="sm" onClick={fetchRetryData}>
              Refresh
            </Button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-700">
                  <th className="text-left py-2 text-gray-400">Job ID</th>
                  <th className="text-left py-2 text-gray-400">Type</th>
                  <th className="text-left py-2 text-gray-400">Queue</th>
                  <th className="text-left py-2 text-gray-400">Failed At</th>
                  <th className="text-left py-2 text-gray-400">Attempts</th>
                  <th className="text-left py-2 text-gray-400">Error</th>
                  <th className="text-left py-2 text-gray-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {retries.map((retry: any) => (
                  <tr key={retry.id} className="border-b border-gray-700">
                    <td className="py-2 text-white font-mono text-xs">{retry.id.slice(-8)}</td>
                    <td className="py-2 text-gray-300">{retry.jobType}</td>
                    <td className="py-2 text-gray-300">{retry.queue}</td>
                    <td className="py-2 text-gray-400">{new Date(retry.failedAt).toLocaleString()}</td>
                    <td className="py-2 text-yellow-400">{retry.attempts}/{retry.maxAttempts}</td>
                    <td className="py-2 text-red-400 max-w-xs truncate">{retry.error}</td>
                    <td className="py-2">
                      <div className="flex space-x-2">
                        <Button 
                          size="sm" 
                          variant="outline"
                          onClick={() => retryJob(retry.id)}
                          disabled={retry.attempts >= retry.maxAttempts}
                        >
                          Retry
                        </Button>
                        <Button 
                          size="sm" 
                          variant="destructive"
                          onClick={() => deleteFailedJob(retry.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>
    </div>
  );
}

// User Management Component
function UserManagement() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const data = await adminApi.get('/admin/users');
      setUsers(data);
    } catch (error) {
      console.error('Failed to fetch users:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <Card className="bg-gray-800 border-gray-700">
      <div className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">User Management</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2 text-gray-400">Email</th>
                <th className="text-left py-2 text-gray-400">Subscription</th>
                <th className="text-left py-2 text-gray-400">Accounts</th>
                <th className="text-left py-2 text-gray-400">Campaigns</th>
                <th className="text-left py-2 text-gray-400">Status</th>
                <th className="text-left py-2 text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user: any) => (
                <tr key={user.id} className="border-b border-gray-700">
                  <td className="py-2 text-white">{user.email}</td>
                  <td className="py-2">
                    <StatusBadge status={user.subscription_status} />
                  </td>
                  <td className="py-2 text-gray-300">{user.account_count}</td>
                  <td className="py-2 text-gray-300">{user.campaign_count}</td>
                  <td className="py-2">
                    <StatusBadge status={user.status} />
                  </td>
                  <td className="py-2">
                    <Button size="sm" variant="outline">
                      View Details
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}

// Campaign Monitoring Component
function CampaignMonitoring() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    try {
      const data = await adminApi.get('/admin/campaigns');
      setCampaigns(data);
    } catch (error) {
      console.error('Failed to fetch campaigns:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <Card className="bg-gray-800 border-gray-700">
      <div className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Campaign Monitoring</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2 text-gray-400">Campaign</th>
                <th className="text-left py-2 text-gray-400">User</th>
                <th className="text-left py-2 text-gray-400">Status</th>
                <th className="text-left py-2 text-gray-400">Messages</th>
                <th className="text-left py-2 text-gray-400">Responses</th>
                <th className="text-left py-2 text-gray-400">Started</th>
                <th className="text-left py-2 text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign: any) => (
                <tr key={campaign.id} className="border-b border-gray-700">
                  <td className="py-2 text-white">{campaign.name}</td>
                  <td className="py-2 text-gray-300">{campaign.user_email}</td>
                  <td className="py-2">
                    <StatusBadge status={campaign.status} />
                  </td>
                  <td className="py-2 text-gray-300">{campaign.messages_sent}/{campaign.target_count}</td>
                  <td className="py-2 text-gray-300">{campaign.response_count}</td>
                  <td className="py-2 text-gray-400">{new Date(campaign.started_at).toLocaleDateString()}</td>
                  <td className="py-2">
                    <Button size="sm" variant="outline">
                      Monitor
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}

// Account Management Component
function AccountManagement() {
  const [accounts, setAccounts] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const data = await adminApi.get('/admin/social-accounts');
      setAccounts(data);
    } catch (error) {
      console.error('Failed to fetch accounts:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <LoadingSpinner />;

  return (
    <Card className="bg-gray-800 border-gray-700">
      <div className="p-6">
        <h3 className="text-lg font-semibold text-white mb-4">Social Account Management</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-700">
                <th className="text-left py-2 text-gray-400">Username</th>
                <th className="text-left py-2 text-gray-400">Platform</th>
                <th className="text-left py-2 text-gray-400">User</th>
                <th className="text-left py-2 text-gray-400">Status</th>
                <th className="text-left py-2 text-gray-400">Warmup Phase</th>
                <th className="text-left py-2 text-gray-400">Trust Score</th>
                <th className="text-left py-2 text-gray-400">Last Login</th>
                <th className="text-left py-2 text-gray-400">Actions</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account: any) => (
                <tr key={account.id} className="border-b border-gray-700">
                  <td className="py-2 text-white">{account.username}</td>
                  <td className="py-2 text-gray-300">{account.platform_name}</td>
                  <td className="py-2 text-gray-300">{account.user_email}</td>
                  <td className="py-2">
                    <StatusBadge status={account.status} />
                  </td>
                  <td className="py-2 text-gray-300">Phase {account.warmup_phase}</td>
                  <td className="py-2 text-gray-300">{account.trust_score}</td>
                  <td className="py-2 text-gray-400">
                    {account.last_login ? new Date(account.last_login).toLocaleDateString() : 'Never'}
                  </td>
                  <td className="py-2">
                    <Button size="sm" variant="outline">
                      Manage
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </Card>
  );
}


