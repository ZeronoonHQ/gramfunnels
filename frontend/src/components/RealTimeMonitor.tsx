import React, { useState, useEffect, useRef } from 'react';
import {
    Activity,
    Zap,
    AlertTriangle,
    CheckCircle,
    XCircle,
    Clock,
    Users,
    MessageSquare,
    Target,
    TrendingUp,
    TrendingDown,
    Pause,
    Play,
    Square,
    RefreshCw,
    Eye,
    EyeOff,
    Volume2,
    VolumeX,
    Maximize2,
    Minimize2,
    Bell,
    BellOff,
    Settings,
    Filter,
    BarChart3,
    Wifi,
    WifiOff,
    Radio,
    AlertCircle
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import { API_BASE_URL } from '../config/api';

interface RealTimeEvent {
    id: string;
    type: 'campaign_started' | 'campaign_paused' | 'campaign_completed' | 'campaign_error' | 
          'message_sent' | 'message_failed' | 'reply_received' | 'lead_collected' | 
          'account_limited' | 'warmup_completed' | 'system_alert';
    campaign_id?: string;
    campaign_name?: string;
    account_id?: string;
    account_username?: string;
    platform?: string;
    message: string;
    severity: 'info' | 'success' | 'warning' | 'error' | 'critical';
    timestamp: string;
    metadata?: any;
}

interface LiveMetrics {
    active_campaigns: number;
    messages_sent_today: number;
    replies_received_today: number;
    leads_collected_today: number;
    error_rate: number;
    avg_response_time: number;
    accounts_active: number;
    accounts_limited: number;
    queue_health: number;
    system_load: number;
    last_updated: string;
}

interface CampaignActivity {
    campaign_id: string;
    campaign_name: string;
    account_username: string;
    platform: string;
    status: 'active' | 'paused' | 'completed' | 'error';
    messages_sent: number;
    replies_received: number;
    leads_collected: number;
    last_activity: string;
    daily_progress: {
        sent: number;
        limit: number;
        remaining: number;
    };
    recent_events: RealTimeEvent[];
}

const RealTimeMonitor = () => {
    const [events, setEvents] = useState<RealTimeEvent[]>([]);
    const [metrics, setMetrics] = useState<LiveMetrics | null>(null);
    const [campaignActivities, setCampaignActivities] = useState<CampaignActivity[]>([]);
    const [isConnected, setIsConnected] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [isMinimized, setIsMinimized] = useState(false);
    const [soundEnabled, setSoundEnabled] = useState(true);
    const [notificationsEnabled, setNotificationsEnabled] = useState(true);
    const [autoScroll, setAutoScroll] = useState(true);
    const [severityFilter, setSeverityFilter] = useState<string[]>(['info', 'success', 'warning', 'error', 'critical']);
    const [selectedCampaign, setSelectedCampaign] = useState<string | null>(null);
    
    const eventLogRef = useRef<HTMLDivElement>(null);
    const wsRef = useRef<WebSocket | null>(null);
    const audioRef = useRef<HTMLAudioElement | null>(null);

    useEffect(() => {
        connectWebSocket();
        fetchInitialData();
        
        // Request notification permission
        if ('Notification' in window) {
            Notification.requestPermission();
        }

        // Cleanup on unmount
        return () => {
            if (wsRef.current) {
                wsRef.current.close();
            }
        };
    }, []);

    useEffect(() => {
        // Auto-scroll to bottom when new events arrive
        if (autoScroll && eventLogRef.current) {
            eventLogRef.current.scrollTop = eventLogRef.current.scrollHeight;
        }
    }, [events, autoScroll]);

    const connectWebSocket = () => {
        const wsUrl = API_BASE_URL.replace('http', 'ws') + '/monitor/ws';
        const token = localStorage.getItem('access_token');
        
        wsRef.current = new WebSocket(`${wsUrl}?token=${token}`);

        wsRef.current.onopen = () => {
            console.log('WebSocket connected');
            setIsConnected(true);
        };

        wsRef.current.onmessage = (event) => {
            const data = JSON.parse(event.data);
            
            switch (data.type) {
                case 'event':
                    handleNewEvent(data.payload);
                    break;
                case 'metrics':
                    setMetrics(data.payload);
                    break;
                case 'campaign_activity':
                    setCampaignActivities(data.payload);
                    break;
                default:
                    break;
            }
        };

        wsRef.current.onclose = () => {
            console.log('WebSocket disconnected');
            setIsConnected(false);
            // Attempt to reconnect after 5 seconds
            setTimeout(connectWebSocket, 5000);
        };

        wsRef.current.onerror = (error) => {
            console.error('WebSocket error:', error);
        };
    };

    const fetchInitialData = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const [eventsRes, metricsRes, activitiesRes] = await Promise.all([
                fetch(`${API_BASE_URL}/monitor/events?limit=50`, { headers }),
                fetch(`${API_BASE_URL}/monitor/metrics`, { headers }),
                fetch(`${API_BASE_URL}/monitor/campaigns`, { headers })
            ]);

            if (eventsRes.ok) {
                const eventsData = await eventsRes.json();
                setEvents(eventsData);
            }

            if (metricsRes.ok) {
                const metricsData = await metricsRes.json();
                setMetrics(metricsData);
            }

            if (activitiesRes.ok) {
                const activitiesData = await activitiesRes.json();
                setCampaignActivities(activitiesData);
            }
        } catch (error) {
            console.error('Error fetching initial data:', error);
        }
    };

    const handleNewEvent = (event: RealTimeEvent) => {
        setEvents(prev => [event, ...prev].slice(0, 100)); // Keep last 100 events
        
        // Play sound for important events
        if (soundEnabled && ['warning', 'error', 'critical'].includes(event.severity)) {
            playNotificationSound(event.severity);
        }
        
        // Show desktop notification
        if (notificationsEnabled && ['error', 'critical'].includes(event.severity)) {
            showDesktopNotification(event);
        }
    };

    const playNotificationSound = (severity: string) => {
        if (!audioRef.current) {
            audioRef.current = new Audio();
        }
        
        // Different sounds for different severities
        const soundMap = {
            'warning': '/sounds/warning.mp3',
            'error': '/sounds/error.mp3',
            'critical': '/sounds/critical.mp3'
        };
        
        audioRef.current.src = soundMap[severity as keyof typeof soundMap] || '/sounds/notification.mp3';
        audioRef.current.play().catch(() => {
            // Ignore errors if sound can't play
        });
    };

    const showDesktopNotification = (event: RealTimeEvent) => {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification(`GramFunnels Alert`, {
                body: event.message,
                icon: '/logo.png',
                tag: event.id
            });
        }
    };

    const getEventIcon = (type: string, severity: string) => {
        const iconProps = { className: `h-4 w-4 ${getSeverityColor(severity)}` };
        
        switch (type) {
            case 'campaign_started':
                return <Play {...iconProps} />;
            case 'campaign_paused':
                return <Pause {...iconProps} />;
            case 'campaign_completed':
                return <CheckCircle {...iconProps} />;
            case 'campaign_error':
                return <XCircle {...iconProps} />;
            case 'message_sent':
                return <MessageSquare {...iconProps} />;
            case 'message_failed':
                return <XCircle {...iconProps} />;
            case 'reply_received':
                return <TrendingUp {...iconProps} />;
            case 'lead_collected':
                return <Users {...iconProps} />;
            case 'account_limited':
                return <AlertTriangle {...iconProps} />;
            case 'warmup_completed':
                return <Zap {...iconProps} />;
            case 'system_alert':
                return <AlertCircle {...iconProps} />;
            default:
                return <Activity {...iconProps} />;
        }
    };

    const getSeverityColor = (severity: string) => {
        switch (severity) {
            case 'info':
                return 'text-blue-600';
            case 'success':
                return 'text-green-600';
            case 'warning':
                return 'text-yellow-600';
            case 'error':
                return 'text-red-600';
            case 'critical':
                return 'text-red-800';
            default:
                return 'text-gray-600';
        }
    };

    const getSeverityBg = (severity: string) => {
        switch (severity) {
            case 'info':
                return 'bg-blue-50 border-blue-200';
            case 'success':
                return 'bg-green-50 border-green-200';
            case 'warning':
                return 'bg-yellow-50 border-yellow-200';
            case 'error':
                return 'bg-red-50 border-red-200';
            case 'critical':
                return 'bg-red-100 border-red-300';
            default:
                return 'bg-gray-50 border-gray-200';
        }
    };

    const formatTimestamp = (timestamp: string) => {
        return new Date(timestamp).toLocaleTimeString('en-US', {
            hour12: false,
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
        });
    };

    const formatDuration = (seconds: number) => {
        if (seconds < 60) return `${seconds}s`;
        if (seconds < 3600) return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
        return `${Math.floor(seconds / 3600)}h ${Math.floor((seconds % 3600) / 60)}m`;
    };

    const filteredEvents = events.filter(event => {
        const severityMatch = severityFilter.includes(event.severity);
        const campaignMatch = !selectedCampaign || event.campaign_id === selectedCampaign;
        return severityMatch && campaignMatch;
    });

    const toggleFullscreen = () => {
        setIsFullscreen(!isFullscreen);
        if (!isFullscreen) {
            setIsMinimized(false);
        }
    };

    const containerClass = isFullscreen 
        ? "fixed inset-0 z-50 bg-white"
        : isMinimized 
        ? "fixed bottom-4 right-4 w-80 h-16 bg-white border border-gray-200 rounded-lg shadow-lg z-40"
        : "space-y-6";

    if (isMinimized) {
        return (
            <div className={containerClass}>
                <div className="flex items-center justify-between p-4">
                    <div className="flex items-center space-x-2">
                        <div className={`h-2 w-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                        <span className="text-sm font-medium text-gray-900">Live Monitor</span>
                        {metrics && (
                            <span className="text-xs text-gray-500">
                                {metrics.active_campaigns} active
                            </span>
                        )}
                    </div>
                    <div className="flex items-center space-x-1">
                        <button
                            onClick={() => setIsMinimized(false)}
                            className="p-1 text-gray-400 hover:text-gray-600"
                        >
                            <Maximize2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={containerClass}>
            {/* Header */}
            <div className="bg-white p-6 rounded-lg border border-gray-200">
                <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-4">
                        <div className="flex items-center space-x-2">
                            <div className={`h-3 w-3 rounded-full ${isConnected ? 'bg-green-500 animate-pulse' : 'bg-red-500'}`}></div>
                            <h2 className="text-xl font-bold text-gray-900">Real-Time Monitor</h2>
                            {isConnected ? (
                                <span className="text-sm text-green-600 flex items-center">
                                    <Wifi className="h-4 w-4 mr-1" />
                                    Connected
                                </span>
                            ) : (
                                <span className="text-sm text-red-600 flex items-center">
                                    <WifiOff className="h-4 w-4 mr-1" />
                                    Disconnected
                                </span>
                            )}
                        </div>
                        
                        {metrics && (
                            <div className="flex items-center space-x-4 text-sm text-gray-600">
                                <span>{metrics.active_campaigns} active campaigns</span>
                                <span>{metrics.messages_sent_today} messages today</span>
                                <span className="text-xs">
                                    Last updated: {formatTimestamp(metrics.last_updated)}
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="flex items-center space-x-2">
                        <button
                            onClick={() => setSoundEnabled(!soundEnabled)}
                            className={`p-2 rounded ${soundEnabled ? 'text-blue-600 bg-blue-50' : 'text-gray-400'}`}
                        >
                            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                        </button>
                        
                        <button
                            onClick={() => setNotificationsEnabled(!notificationsEnabled)}
                            className={`p-2 rounded ${notificationsEnabled ? 'text-blue-600 bg-blue-50' : 'text-gray-400'}`}
                        >
                            {notificationsEnabled ? <Bell className="h-4 w-4" /> : <BellOff className="h-4 w-4" />}
                        </button>
                        
                        <button
                            onClick={() => setAutoScroll(!autoScroll)}
                            className={`p-2 rounded ${autoScroll ? 'text-blue-600 bg-blue-50' : 'text-gray-400'}`}
                        >
                            <Radio className="h-4 w-4" />
                        </button>
                        
                        <button
                            onClick={() => setIsMinimized(true)}
                            className="p-2 text-gray-400 hover:text-gray-600"
                        >
                            <Minimize2 className="h-4 w-4" />
                        </button>
                        
                        <button
                            onClick={toggleFullscreen}
                            className="p-2 text-gray-400 hover:text-gray-600"
                        >
                            <Maximize2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Live Metrics Dashboard */}
            {metrics && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
                    <div className="bg-gradient-to-r from-blue-500 to-blue-600 p-4 rounded-lg text-white">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-blue-100 text-sm">Active Campaigns</p>
                                <p className="text-2xl font-bold">{metrics.active_campaigns}</p>
                            </div>
                            <Target className="h-6 w-6 text-blue-200" />
                        </div>
                    </div>

                    <div className="bg-gradient-to-r from-green-500 to-green-600 p-4 rounded-lg text-white">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-green-100 text-sm">Messages Today</p>
                                <p className="text-2xl font-bold">{metrics.messages_sent_today}</p>
                            </div>
                            <MessageSquare className="h-6 w-6 text-green-200" />
                        </div>
                    </div>

                    <div className="bg-gradient-to-r from-purple-500 to-purple-600 p-4 rounded-lg text-white">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-purple-100 text-sm">Replies Today</p>
                                <p className="text-2xl font-bold">{metrics.replies_received_today}</p>
                            </div>
                            <TrendingUp className="h-6 w-6 text-purple-200" />
                        </div>
                    </div>

                    <div className="bg-gradient-to-r from-orange-500 to-orange-600 p-4 rounded-lg text-white">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-orange-100 text-sm">Leads Today</p>
                                <p className="text-2xl font-bold">{metrics.leads_collected_today}</p>
                            </div>
                            <Users className="h-6 w-6 text-orange-200" />
                        </div>
                    </div>

                    <div className="bg-gradient-to-r from-red-500 to-red-600 p-4 rounded-lg text-white">
                        <div className="flex items-center justify-between">
                            <div>
                                <p className="text-red-100 text-sm">Error Rate</p>
                                <p className="text-2xl font-bold">{metrics.error_rate.toFixed(1)}%</p>
                            </div>
                            <AlertTriangle className="h-6 w-6 text-red-200" />
                        </div>
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Campaign Activities */}
                <div className="lg:col-span-1">
                    <div className="bg-white rounded-lg border border-gray-200">
                        <div className="p-4 border-b border-gray-200">
                            <h3 className="text-lg font-medium text-gray-900">Active Campaigns</h3>
                        </div>
                        <div className="p-4 max-h-96 overflow-y-auto">
                            {campaignActivities.length === 0 ? (
                                <div className="text-center py-8 text-gray-500">
                                    <Target className="mx-auto h-8 w-8 mb-2" />
                                    <p className="text-sm">No active campaigns</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {campaignActivities.map((activity) => (
                                        <div
                                            key={activity.campaign_id}
                                            className={`p-3 border rounded-lg cursor-pointer transition-colors ${
                                                selectedCampaign === activity.campaign_id 
                                                    ? 'border-blue-500 bg-blue-50' 
                                                    : 'border-gray-200 hover:border-gray-300'
                                            }`}
                                            onClick={() => setSelectedCampaign(
                                                selectedCampaign === activity.campaign_id ? null : activity.campaign_id
                                            )}
                                        >
                                            <div className="flex items-center justify-between mb-2">
                                                <h4 className="font-medium text-sm text-gray-900 truncate">
                                                    {activity.campaign_name}
                                                </h4>
                                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                                                    activity.status === 'active' ? 'bg-green-100 text-green-800' :
                                                    activity.status === 'paused' ? 'bg-yellow-100 text-yellow-800' :
                                                    activity.status === 'error' ? 'bg-red-100 text-red-800' :
                                                    'bg-gray-100 text-gray-800'
                                                }`}>
                                                    {activity.status}
                                                </span>
                                            </div>
                                            
                                            <div className="text-xs text-gray-600 space-y-1">
                                                <div className="flex justify-between">
                                                    <span>@{activity.account_username}</span>
                                                    <span className="capitalize">{activity.platform}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Messages: {activity.messages_sent}</span>
                                                    <span>Replies: {activity.replies_received}</span>
                                                </div>
                                                <div className="flex justify-between">
                                                    <span>Leads: {activity.leads_collected}</span>
                                                    <span>{formatTimestamp(activity.last_activity)}</span>
                                                </div>
                                            </div>

                                            {activity.daily_progress && (
                                                <div className="mt-2">
                                                    <div className="flex justify-between text-xs text-gray-500 mb-1">
                                                        <span>Daily Progress</span>
                                                        <span>{activity.daily_progress.sent} / {activity.daily_progress.limit}</span>
                                                    </div>
                                                    <div className="w-full bg-gray-200 rounded-full h-1">
                                                        <div 
                                                            className="bg-blue-600 h-1 rounded-full" 
                                                            style={{ width: `${(activity.daily_progress.sent / activity.daily_progress.limit) * 100}%` }}
                                                        ></div>
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>

                {/* Event Log */}
                <div className="lg:col-span-2">
                    <div className="bg-white rounded-lg border border-gray-200">
                        <div className="p-4 border-b border-gray-200">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-medium text-gray-900">Live Event Log</h3>
                                
                                <div className="flex items-center space-x-2">
                                    <select
                                        multiple
                                        value={severityFilter}
                                        onChange={(e) => setSeverityFilter(Array.from(e.target.selectedOptions, option => option.value))}
                                        className="text-xs border border-gray-300 rounded px-2 py-1"
                                    >
                                        <option value="info">Info</option>
                                        <option value="success">Success</option>
                                        <option value="warning">Warning</option>
                                        <option value="error">Error</option>
                                        <option value="critical">Critical</option>
                                    </select>
                                    
                                    <button
                                        onClick={() => setEvents([])}
                                        className="text-xs text-gray-600 hover:text-gray-800"
                                    >
                                        Clear
                                    </button>
                                </div>
                            </div>
                        </div>
                        
                        <div ref={eventLogRef} className="p-4 max-h-96 overflow-y-auto font-mono text-sm">
                            {filteredEvents.length === 0 ? (
                                <div className="text-center py-8 text-gray-500">
                                    <Activity className="mx-auto h-8 w-8 mb-2" />
                                    <p className="text-sm">No events to display</p>
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    {filteredEvents.map((event) => (
                                        <div
                                            key={event.id}
                                            className={`p-3 rounded border ${getSeverityBg(event.severity)}`}
                                        >
                                            <div className="flex items-start space-x-2">
                                                <div className="flex-shrink-0 mt-0.5">
                                                    {getEventIcon(event.type, event.severity)}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center justify-between">
                                                        <span className="text-xs text-gray-500">
                                                            {formatTimestamp(event.timestamp)}
                                                        </span>
                                                        <div className="flex items-center space-x-2 text-xs">
                                                            {event.campaign_name && (
                                                                <span className="text-gray-600 truncate max-w-32">
                                                                    {event.campaign_name}
                                                                </span>
                                                            )}
                                                            {event.account_username && (
                                                                <span className="text-gray-600">
                                                                    @{event.account_username}
                                                                </span>
                                                            )}
                                                            {event.platform && (
                                                                <span className="text-gray-500 capitalize">
                                                                    {event.platform}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <p className={`text-sm mt-1 ${getSeverityColor(event.severity)}`}>
                                                        {event.message}
                                                    </p>
                                                    {event.metadata && Object.keys(event.metadata).length > 0 && (
                                                        <details className="mt-2">
                                                            <summary className="text-xs text-gray-500 cursor-pointer">
                                                                Show details
                                                            </summary>
                                                            <pre className="text-xs text-gray-600 mt-1 whitespace-pre-wrap">
                                                                {JSON.stringify(event.metadata, null, 2)}
                                                            </pre>
                                                        </details>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* System Health Bar */}
            {metrics && (
                <div className="bg-white p-4 rounded-lg border border-gray-200">
                    <div className="flex items-center justify-between mb-3">
                        <h3 className="text-sm font-medium text-gray-900">System Health</h3>
                        <span className="text-xs text-gray-500">
                            Updated {formatTimestamp(metrics.last_updated)}
                        </span>
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-xs text-gray-600">Queue Health</span>
                                <span className="text-xs font-medium">{metrics.queue_health}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                    className={`h-2 rounded-full ${
                                        metrics.queue_health >= 90 ? 'bg-green-500' :
                                        metrics.queue_health >= 70 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${metrics.queue_health}%` }}
                                ></div>
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-xs text-gray-600">System Load</span>
                                <span className="text-xs font-medium">{metrics.system_load}%</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                    className={`h-2 rounded-full ${
                                        metrics.system_load <= 70 ? 'bg-green-500' :
                                        metrics.system_load <= 85 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${metrics.system_load}%` }}
                                ></div>
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-xs text-gray-600">Active Accounts</span>
                                <span className="text-xs font-medium">
                                    {metrics.accounts_active} / {metrics.accounts_active + metrics.accounts_limited}
                                </span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                    className="bg-blue-500 h-2 rounded-full"
                                    style={{ width: `${(metrics.accounts_active / (metrics.accounts_active + metrics.accounts_limited)) * 100}%` }}
                                ></div>
                            </div>
                        </div>

                        <div>
                            <div className="flex justify-between items-center mb-1">
                                <span className="text-xs text-gray-600">Avg Response</span>
                                <span className="text-xs font-medium">{formatDuration(metrics.avg_response_time)}</span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                                <div 
                                    className={`h-2 rounded-full ${
                                        metrics.avg_response_time <= 300 ? 'bg-green-500' :
                                        metrics.avg_response_time <= 600 ? 'bg-yellow-500' : 'bg-red-500'
                                    }`}
                                    style={{ width: `${Math.min((metrics.avg_response_time / 1200) * 100, 100)}%` }}
                                ></div>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default RealTimeMonitor;