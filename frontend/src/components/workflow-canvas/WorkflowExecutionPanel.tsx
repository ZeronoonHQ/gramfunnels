// WorkflowExecutionPanel.tsx - Real-time workflow execution monitoring with control actions
import React, { useState, useEffect, useRef } from 'react';
import {
    Play, Pause, Clock, CheckCircle, XCircle, AlertCircle,
    Activity, TrendingUp, Users, MessageSquare, Eye, UserPlus,
    ChevronDown, ChevronRight, BarChart3, RefreshCw, Square, PlayCircle
} from 'lucide-react';
import { theme } from '../../config/theme';
import { apiClient } from '../../utils/apiClient';

interface ExecutionStep {
    id: string;
    nodeId: string;
    nodeType: string;
    nodeLabel: string;
    status: 'pending' | 'running' | 'success' | 'error';
    startTime?: string;
    endTime?: string;
    duration?: number;
    result?: {
        processed?: number;
        successful?: number;
        failed?: number;
        message?: string;
    };
    error?: string;
}

interface WorkflowExecution {
    id: string;
    workflowId: string;
    status: 'running' | 'completed' | 'failed' | 'paused';
    startTime: string;
    endTime?: string;
    duration?: number;
    steps: ExecutionStep[];
    stats: {
        totalLeads: number;
        leadsProcessed: number;
        messagesScheduled: number;
        connectionsRequested: number;
        profilesViewed: number;
    };
}

interface WorkflowExecutionPanelProps {
    workflowId: string;
    isOpen: boolean;
    onClose: () => void;
}

const WorkflowExecutionPanel: React.FC<WorkflowExecutionPanelProps> = ({
    workflowId,
    isOpen,
    onClose
}) => {
    const [currentExecution, setCurrentExecution] = useState<WorkflowExecution | null>(null);
    const [executionHistory, setExecutionHistory] = useState<WorkflowExecution[]>([]);
    const [expandedSteps, setExpandedSteps] = useState<Set<string>>(new Set());
    const [activeTab, setActiveTab] = useState<'current' | 'history' | 'stats'>('current');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [actionSuccess, setActionSuccess] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const pollingInterval = useRef<NodeJS.Timeout | null>(null);

    // Fetch live stats from backend
    const fetchLiveStats = async () => {
        try {
            setError(null);
            const liveStats = await apiClient.getWorkflowLiveStats(workflowId);

            // Map API response to current execution format
            const execution: WorkflowExecution = {
                id: 'current',
                workflowId,
                status: liveStats.status === 'running' ? 'running' :
                        liveStats.status === 'paused' ? 'paused' : 'completed',
                startTime: liveStats.updated_at || new Date().toISOString(),
                steps: [],
                stats: {
                    totalLeads: liveStats.pool?.total_size || 0,
                    leadsProcessed: liveStats.pool?.current_size || 0,
                    messagesScheduled: liveStats.dm_engine?.messages_scheduled || 0,
                    connectionsRequested: 0, // Not in current API
                    profilesViewed: 0, // Not in current API
                }
            };

            // Add scraper step if active
            if (liveStats.scraper && liveStats.scraper.status !== 'inactive') {
                execution.steps.push({
                    id: 'scraper',
                    nodeId: 'scrape-1',
                    nodeType: 'scrape',
                    nodeLabel: 'Scrape Leads',
                    status: liveStats.scraper.status === 'running' ? 'running' :
                           liveStats.scraper.status === 'completed' ? 'success' : 'pending',
                    result: {
                        processed: liveStats.scraper.leads_collected || 0,
                        successful: liveStats.scraper.leads_collected || 0,
                        failed: 0,
                    }
                });
            }

            // Add DM engine step if active
            if (liveStats.dm_engine && liveStats.dm_engine.status !== 'inactive') {
                execution.steps.push({
                    id: 'dm-engine',
                    nodeId: 'dm-1',
                    nodeType: 'dm',
                    nodeLabel: 'Send DMs',
                    status: liveStats.dm_engine.status === 'running' ? 'running' :
                           liveStats.dm_engine.status === 'paused' ? 'pending' : 'success',
                    result: {
                        processed: liveStats.dm_engine.messages_sent || 0,
                        successful: liveStats.dm_engine.messages_sent || 0,
                        failed: 0,
                    }
                });
            }

            setCurrentExecution(execution);
        } catch (err: any) {
            console.error('Error fetching live stats:', err);
            setError(err.message || 'Failed to fetch execution data');
        }
    };

    // Fetch execution history
    const fetchExecutionHistory = async () => {
        try {
            const executions = await apiClient.getWorkflowExecutions(workflowId, 10);

            const mapped = executions.map((exec: any) => ({
                id: exec.id,
                workflowId,
                status: exec.status === 'completed' ? 'completed' : 'failed',
                startTime: exec.started_at,
                endTime: exec.completed_at,
                duration: exec.completed_at ?
                    new Date(exec.completed_at).getTime() - new Date(exec.started_at).getTime() :
                    undefined,
                steps: [],
                stats: {
                    totalLeads: exec.scraping_campaigns?.[0]?.target_count || 0,
                    leadsProcessed: exec.scraping_campaigns?.[0]?.leads_collected || 0,
                    messagesScheduled: 0,
                    connectionsRequested: 0,
                    profilesViewed: 0,
                }
            }));

            setExecutionHistory(mapped);
        } catch (err: any) {
            console.error('Error fetching execution history:', err);
        }
    };

    // Workflow control handlers
    const handleStartWorkflow = async () => {
        try {
            setActionLoading('start');
            setActionError(null);
            setActionSuccess(null);

            await apiClient.startWorkflow(workflowId);

            setActionSuccess('Workflow started successfully');
            setTimeout(() => setActionSuccess(null), 3000);

            // Immediately refresh to show new status
            await fetchLiveStats();
        } catch (err: any) {
            console.error('Error starting workflow:', err);
            setActionError(err.message || 'Failed to start workflow');
            setTimeout(() => setActionError(null), 5000);
        } finally {
            setActionLoading(null);
        }
    };

    const handlePauseWorkflow = async () => {
        try {
            setActionLoading('pause');
            setActionError(null);
            setActionSuccess(null);

            await apiClient.pauseWorkflow(workflowId);

            setActionSuccess('Workflow paused');
            setTimeout(() => setActionSuccess(null), 3000);

            await fetchLiveStats();
        } catch (err: any) {
            console.error('Error pausing workflow:', err);
            setActionError(err.message || 'Failed to pause workflow');
            setTimeout(() => setActionError(null), 5000);
        } finally {
            setActionLoading(null);
        }
    };

    const handleResumeWorkflow = async () => {
        try {
            setActionLoading('resume');
            setActionError(null);
            setActionSuccess(null);

            await apiClient.resumeWorkflow(workflowId);

            setActionSuccess('Workflow resumed');
            setTimeout(() => setActionSuccess(null), 3000);

            await fetchLiveStats();
        } catch (err: any) {
            console.error('Error resuming workflow:', err);
            setActionError(err.message || 'Failed to resume workflow');
            setTimeout(() => setActionError(null), 5000);
        } finally {
            setActionLoading(null);
        }
    };

    const handleStopWorkflow = async () => {
        if (!window.confirm('Are you sure you want to stop this workflow? This action cannot be undone.')) {
            return;
        }

        try {
            setActionLoading('stop');
            setActionError(null);
            setActionSuccess(null);

            await apiClient.stopWorkflow(workflowId);

            setActionSuccess('Workflow stopped');
            setTimeout(() => setActionSuccess(null), 3000);

            await fetchLiveStats();
        } catch (err: any) {
            console.error('Error stopping workflow:', err);
            setActionError(err.message || 'Failed to stop workflow');
            setTimeout(() => setActionError(null), 5000);
        } finally {
            setActionLoading(null);
        }
    };

    // Initial fetch and polling
    useEffect(() => {
        if (!isOpen) {
            // Clear polling when panel closes
            if (pollingInterval.current) {
                clearInterval(pollingInterval.current);
                pollingInterval.current = null;
            }
            return;
        }

        // Initial fetch
        setLoading(true);
        Promise.all([
            fetchLiveStats(),
            fetchExecutionHistory()
        ]).finally(() => setLoading(false));

        // Start polling for live updates (every 3 seconds)
        pollingInterval.current = setInterval(() => {
            fetchLiveStats();
        }, 3000);

        // Cleanup on unmount or close
        return () => {
            if (pollingInterval.current) {
                clearInterval(pollingInterval.current);
                pollingInterval.current = null;
            }
        };
    }, [isOpen, workflowId]);

    const toggleStep = (stepId: string) => {
        const newExpanded = new Set(expandedSteps);
        if (newExpanded.has(stepId)) {
            newExpanded.delete(stepId);
        } else {
            newExpanded.add(stepId);
        }
        setExpandedSteps(newExpanded);
    };

    const getStatusIcon = (status: ExecutionStep['status']) => {
        switch (status) {
            case 'running':
                return <Activity className="w-4 h-4 text-blue-400 animate-pulse" />;
            case 'success':
                return <CheckCircle className="w-4 h-4 text-green-400" />;
            case 'error':
                return <XCircle className="w-4 h-4 text-red-400" />;
            case 'pending':
                return <Clock className="w-4 h-4 text-gray-500" />;
        }
    };

    const getNodeIcon = (nodeType: string) => {
        switch (nodeType) {
            case 'scrape': return <Users className="w-4 h-4" />;
            case 'dm': return <MessageSquare className="w-4 h-4" />;
            case 'viewProfile': return <Eye className="w-4 h-4" />;
            case 'connectionRequest': return <UserPlus className="w-4 h-4" />;
            default: return <Activity className="w-4 h-4" />;
        }
    };

    const formatDuration = (ms?: number) => {
        if (!ms) return '-';
        const seconds = Math.floor(ms / 1000);
        const minutes = Math.floor(seconds / 60);
        if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
        return `${seconds}s`;
    };

    if (!isOpen) return null;

    return (
        <div
            style={{
                position: 'fixed',
                top: 0,
                right: 0,
                width: '400px',
                height: '100vh',
                background: theme.colors.dark.background,
                borderLeft: `1px solid ${theme.colors.dark.border}`,
                zIndex: 1000,
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '-4px 0 20px rgba(0,0,0,0.3)'
            }}
        >
            {/* Header */}
            <div
                style={{
                    padding: theme.spacing.md,
                    borderBottom: `1px solid ${theme.colors.dark.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}
            >
                <div>
                    <h3 style={{
                        fontSize: theme.typography.fontSize.lg,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary,
                        marginBottom: '4px'
                    }}>
                        Execution Monitor
                    </h3>
                    <p style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted
                    }}>
                        Real-time workflow status
                    </p>
                </div>
                <button
                    onClick={onClose}
                    style={{
                        padding: theme.spacing.xs,
                        background: 'transparent',
                        border: 'none',
                        color: theme.colors.dark.textMuted,
                        cursor: 'pointer',
                        fontSize: theme.typography.fontSize.xl
                    }}
                >
                    ×
                </button>
            </div>

            {/* Control Actions Bar */}
            <div
                style={{
                    padding: theme.spacing.sm,
                    borderBottom: `1px solid ${theme.colors.dark.border}`,
                    display: 'flex',
                    gap: theme.spacing.xs,
                    flexWrap: 'wrap',
                    background: theme.colors.dark.surface
                }}
            >
                {/* Action Buttons based on workflow status */}
                {currentExecution?.status === 'running' && (
                    <>
                        <button
                            onClick={handlePauseWorkflow}
                            disabled={actionLoading === 'pause'}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: theme.spacing.xs,
                                padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                                background: theme.colors.warningYellow,
                                color: '#000',
                                border: 'none',
                                borderRadius: theme.borderRadius.md,
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                cursor: actionLoading === 'pause' ? 'not-allowed' : 'pointer',
                                opacity: actionLoading === 'pause' ? 0.6 : 1,
                                transition: 'all 150ms'
                            }}
                        >
                            {actionLoading === 'pause' ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                                <Pause className="w-4 h-4" />
                            )}
                            Pause
                        </button>
                        <button
                            onClick={handleStopWorkflow}
                            disabled={actionLoading === 'stop'}
                            style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: theme.spacing.xs,
                                padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                                background: theme.colors.errorRed,
                                color: '#fff',
                                border: 'none',
                                borderRadius: theme.borderRadius.md,
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                cursor: actionLoading === 'stop' ? 'not-allowed' : 'pointer',
                                opacity: actionLoading === 'stop' ? 0.6 : 1,
                                transition: 'all 150ms'
                            }}
                        >
                            {actionLoading === 'stop' ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                                <Square className="w-4 h-4" />
                            )}
                            Stop
                        </button>
                    </>
                )}

                {currentExecution?.status === 'paused' && (
                    <button
                        onClick={handleResumeWorkflow}
                        disabled={actionLoading === 'resume'}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: theme.spacing.xs,
                            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                            background: theme.colors.successGreen,
                            color: '#fff',
                            border: 'none',
                            borderRadius: theme.borderRadius.md,
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            cursor: actionLoading === 'resume' ? 'not-allowed' : 'pointer',
                            opacity: actionLoading === 'resume' ? 0.6 : 1,
                            transition: 'all 150ms'
                        }}
                    >
                        {actionLoading === 'resume' ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                            <Play className="w-4 h-4" />
                        )}
                        Resume
                    </button>
                )}

                {(!currentExecution || (currentExecution.status !== 'running' && currentExecution.status !== 'paused')) && (
                    <button
                        onClick={handleStartWorkflow}
                        disabled={actionLoading === 'start'}
                        style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: theme.spacing.xs,
                            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                            background: theme.colors.twitterBlue,
                            color: '#fff',
                            border: 'none',
                            borderRadius: theme.borderRadius.md,
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            cursor: actionLoading === 'start' ? 'not-allowed' : 'pointer',
                            opacity: actionLoading === 'start' ? 0.6 : 1,
                            transition: 'all 150ms'
                        }}
                    >
                        {actionLoading === 'start' ? (
                            <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                            <PlayCircle className="w-4 h-4" />
                        )}
                        Start Workflow
                    </button>
                )}
            </div>

            {/* Action Feedback Messages */}
            {(actionSuccess || actionError) && (
                <div
                    style={{
                        padding: theme.spacing.sm,
                        background: actionSuccess
                            ? `${theme.colors.successGreen}20`
                            : `${theme.colors.errorRed}20`,
                        borderBottom: `1px solid ${
                            actionSuccess ? theme.colors.successGreen : theme.colors.errorRed
                        }`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: theme.spacing.xs
                    }}
                >
                    {actionSuccess ? (
                        <CheckCircle className="w-4 h-4" style={{ color: theme.colors.successGreen }} />
                    ) : (
                        <XCircle className="w-4 h-4" style={{ color: theme.colors.errorRed }} />
                    )}
                    <span style={{
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.dark.textPrimary,
                        fontWeight: theme.typography.fontWeight.medium
                    }}>
                        {actionSuccess || actionError}
                    </span>
                </div>
            )}

            {/* Tabs */}
            <div
                style={{
                    display: 'flex',
                    borderBottom: `1px solid ${theme.colors.dark.border}`,
                    background: theme.colors.dark.surface
                }}
            >
                {(['current', 'history', 'stats'] as const).map(tab => (
                    <button
                        key={tab}
                        onClick={() => setActiveTab(tab)}
                        style={{
                            flex: 1,
                            padding: theme.spacing.sm,
                            background: activeTab === tab ? theme.colors.dark.background : 'transparent',
                            border: 'none',
                            borderBottom: activeTab === tab ? `2px solid ${theme.colors.primary}` : 'none',
                            color: activeTab === tab ? theme.colors.dark.textPrimary : theme.colors.dark.textMuted,
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            cursor: 'pointer',
                            textTransform: 'capitalize'
                        }}
                    >
                        {tab}
                    </button>
                ))}
            </div>

            {/* Content */}
            <div style={{ flex: 1, overflowY: 'auto', padding: theme.spacing.md }}>
                {/* Loading State */}
                {loading && !currentExecution && (
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '200px',
                        gap: theme.spacing.sm
                    }}>
                        <RefreshCw className="w-8 h-8 animate-spin" style={{ color: theme.colors.twitterBlue }} />
                        <p style={{ color: theme.colors.dark.textMuted, fontSize: theme.typography.fontSize.sm }}>
                            Loading execution data...
                        </p>
                    </div>
                )}

                {/* Error State */}
                {error && !currentExecution && (
                    <div style={{
                        padding: theme.spacing.md,
                        background: `${theme.colors.errorRed}20`,
                        border: `1px solid ${theme.colors.errorRed}`,
                        borderRadius: theme.borderRadius.md,
                        display: 'flex',
                        alignItems: 'center',
                        gap: theme.spacing.sm
                    }}>
                        <AlertCircle className="w-5 h-5" style={{ color: theme.colors.errorRed }} />
                        <div>
                            <p style={{
                                color: theme.colors.dark.textPrimary,
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.semibold
                            }}>
                                Failed to load execution data
                            </p>
                            <p style={{
                                color: theme.colors.dark.textMuted,
                                fontSize: theme.typography.fontSize.xs,
                                marginTop: '4px'
                            }}>
                                {error}
                            </p>
                        </div>
                    </div>
                )}

                {activeTab === 'current' && currentExecution && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.md }}>
                        {/* Status Badge */}
                        <div
                            style={{
                                padding: theme.spacing.sm,
                                background: currentExecution.status === 'running'
                                    ? `${theme.colors.twitterBlue}20`
                                    : currentExecution.status === 'completed'
                                    ? `${theme.colors.successGreen}20`
                                    : `${theme.colors.errorRed}20`,
                                borderRadius: theme.borderRadius.md,
                                border: `1px solid ${
                                    currentExecution.status === 'running'
                                        ? theme.colors.twitterBlue
                                        : currentExecution.status === 'completed'
                                        ? theme.colors.successGreen
                                        : theme.colors.errorRed
                                }`,
                                display: 'flex',
                                alignItems: 'center',
                                gap: theme.spacing.xs
                            }}
                        >
                            {currentExecution.status === 'running' && (
                                <Play className="w-4 h-4" style={{ color: theme.colors.twitterBlue }} />
                            )}
                            <span style={{
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.semibold,
                                color: theme.colors.dark.textPrimary,
                                textTransform: 'capitalize'
                            }}>
                                {currentExecution.status}
                            </span>
                            <span style={{
                                marginLeft: 'auto',
                                fontSize: theme.typography.fontSize.xs,
                                color: theme.colors.dark.textMuted
                            }}>
                                {formatDuration(Date.now() - new Date(currentExecution.startTime).getTime())}
                            </span>
                        </div>

                        {/* Stats Grid */}
                        <div style={{
                            display: 'grid',
                            gridTemplateColumns: '1fr 1fr',
                            gap: theme.spacing.xs
                        }}>
                            <StatCard
                                label="Leads"
                                value={currentExecution.stats.leadsProcessed}
                                total={currentExecution.stats.totalLeads}
                                icon={<Users className="w-4 h-4" />}
                                color={theme.colors.primary}
                            />
                            <StatCard
                                label="Messages"
                                value={currentExecution.stats.messagesScheduled}
                                icon={<MessageSquare className="w-4 h-4" />}
                                color={theme.colors.twitterBlue}
                            />
                            <StatCard
                                label="Connections"
                                value={currentExecution.stats.connectionsRequested}
                                icon={<UserPlus className="w-4 h-4" />}
                                color={theme.colors.successGreen}
                            />
                            <StatCard
                                label="Views"
                                value={currentExecution.stats.profilesViewed}
                                icon={<Eye className="w-4 h-4" />}
                                color={theme.colors.warningYellow}
                            />
                        </div>

                        {/* Execution Steps */}
                        <div>
                            <h4 style={{
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.semibold,
                                color: theme.colors.dark.textPrimary,
                                marginBottom: theme.spacing.sm
                            }}>
                                Execution Steps
                            </h4>
                            <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>
                                {currentExecution.steps.map((step, index) => (
                                    <div
                                        key={step.id}
                                        style={{
                                            background: theme.colors.dark.surface,
                                            borderRadius: theme.borderRadius.md,
                                            border: `1px solid ${theme.colors.dark.border}`,
                                            overflow: 'hidden'
                                        }}
                                    >
                                        <div
                                            onClick={() => toggleStep(step.id)}
                                            style={{
                                                padding: theme.spacing.sm,
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: theme.spacing.xs,
                                                cursor: 'pointer'
                                            }}
                                        >
                                            {expandedSteps.has(step.id) ? (
                                                <ChevronDown className="w-4 h-4" style={{ color: theme.colors.dark.textMuted }} />
                                            ) : (
                                                <ChevronRight className="w-4 h-4" style={{ color: theme.colors.dark.textMuted }} />
                                            )}
                                            {getStatusIcon(step.status)}
                                            <div style={{ flex: 1 }}>
                                                <div style={{
                                                    fontSize: theme.typography.fontSize.sm,
                                                    color: theme.colors.dark.textPrimary,
                                                    fontWeight: theme.typography.fontWeight.medium
                                                }}>
                                                    {step.nodeLabel}
                                                </div>
                                                {step.duration && (
                                                    <div style={{
                                                        fontSize: theme.typography.fontSize.xs,
                                                        color: theme.colors.dark.textMuted
                                                    }}>
                                                        {formatDuration(step.duration)}
                                                    </div>
                                                )}
                                            </div>
                                            {getNodeIcon(step.nodeType)}
                                        </div>

                                        {expandedSteps.has(step.id) && step.result && (
                                            <div
                                                style={{
                                                    padding: theme.spacing.sm,
                                                    borderTop: `1px solid ${theme.colors.dark.border}`,
                                                    background: theme.colors.dark.background,
                                                    fontSize: theme.typography.fontSize.xs
                                                }}
                                            >
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                                    <span style={{ color: theme.colors.dark.textMuted }}>Processed:</span>
                                                    <span style={{ color: theme.colors.dark.textPrimary }}>{step.result.processed}</span>
                                                </div>
                                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                                                    <span style={{ color: theme.colors.dark.textMuted }}>Successful:</span>
                                                    <span style={{ color: theme.colors.successGreen }}>{step.result.successful}</span>
                                                </div>
                                                {step.result.failed > 0 && (
                                                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                                                        <span style={{ color: theme.colors.dark.textMuted }}>Failed:</span>
                                                        <span style={{ color: theme.colors.errorRed }}>{step.result.failed}</span>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'history' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                        {executionHistory.map(exec => (
                            <div
                                key={exec.id}
                                style={{
                                    padding: theme.spacing.sm,
                                    background: theme.colors.dark.surface,
                                    borderRadius: theme.borderRadius.md,
                                    border: `1px solid ${theme.colors.dark.border}`
                                }}
                            >
                                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: theme.spacing.xs }}>
                                    <span style={{
                                        fontSize: theme.typography.fontSize.sm,
                                        fontWeight: theme.typography.fontWeight.medium,
                                        color: theme.colors.dark.textPrimary
                                    }}>
                                        {new Date(exec.startTime).toLocaleDateString()}
                                    </span>
                                    <span style={{
                                        fontSize: theme.typography.fontSize.xs,
                                        color: exec.status === 'completed' ? theme.colors.successGreen : theme.colors.errorRed
                                    }}>
                                        {exec.status}
                                    </span>
                                </div>
                                <div style={{
                                    fontSize: theme.typography.fontSize.xs,
                                    color: theme.colors.dark.textMuted,
                                    display: 'grid',
                                    gridTemplateColumns: '1fr 1fr',
                                    gap: '4px'
                                }}>
                                    <div>Leads: {exec.stats.leadsProcessed}</div>
                                    <div>Messages: {exec.stats.messagesScheduled}</div>
                                    <div>Connections: {exec.stats.connectionsRequested}</div>
                                    <div>Duration: {formatDuration(exec.duration)}</div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {activeTab === 'stats' && (
                    <div style={{
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        height: '100%',
                        gap: theme.spacing.md
                    }}>
                        <BarChart3 className="w-12 h-12" style={{ color: theme.colors.dark.textMuted }} />
                        <p style={{
                            fontSize: theme.typography.fontSize.sm,
                            color: theme.colors.dark.textMuted,
                            textAlign: 'center'
                        }}>
                            Detailed analytics coming soon
                        </p>
                    </div>
                )}
            </div>
        </div>
    );
};

// Helper component for stat cards
const StatCard: React.FC<{
    label: string;
    value: number;
    total?: number;
    icon: React.ReactNode;
    color: string;
}> = ({ label, value, total, icon, color }) => (
    <div
        style={{
            padding: theme.spacing.sm,
            background: theme.colors.dark.surface,
            borderRadius: theme.borderRadius.md,
            border: `1px solid ${theme.colors.dark.border}`,
            display: 'flex',
            flexDirection: 'column',
            gap: '4px'
        }}
    >
        <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
            <div style={{ color }}>{icon}</div>
            <span style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.dark.textMuted
            }}>
                {label}
            </span>
        </div>
        <div style={{
            fontSize: theme.typography.fontSize.lg,
            fontWeight: theme.typography.fontWeight.bold,
            color: theme.colors.dark.textPrimary
        }}>
            {value}{total ? `/${total}` : ''}
        </div>
    </div>
);

export default WorkflowExecutionPanel;
