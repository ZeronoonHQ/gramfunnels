// src/components/SequenceDashboard.tsx
// Dashboard component for monitoring sequence performance and enrollments

import React, { useState, useEffect } from 'react';
import { theme } from '../config/theme';
import { Card, StatsCard } from './ui/Card';
import {
    SequenceEnrollmentListItem,
    SequenceEnrollmentStatus,
    WorkflowSequenceStats
} from '../types/sequence';
import { apiClient } from '../utils/apiClient';

interface SequenceDashboardProps {
    workflowId: string;
}

export const SequenceDashboard: React.FC<SequenceDashboardProps> = ({ workflowId }) => {
    const [stats, setStats] = useState<WorkflowSequenceStats | null>(null);
    const [enrollments, setEnrollments] = useState<SequenceEnrollmentListItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedStatus, setSelectedStatus] = useState<SequenceEnrollmentStatus | 'all'>('all');
    const [refreshing, setRefreshing] = useState(false);

    useEffect(() => {
        fetchDashboardData();
        const interval = setInterval(() => {
            fetchDashboardData(true);
        }, 30000); // Refresh every 30 seconds

        return () => clearInterval(interval);
    }, [workflowId, selectedStatus]);

    const fetchDashboardData = async (silent = false) => {
        try {
            if (!silent) {
                setLoading(true);
            } else {
                setRefreshing(true);
            }
            setError(null);

            // Fetch stats and enrollments in parallel
            const [statsResponse, enrollmentsResponse] = await Promise.all([
                apiClient.getSequenceEnrollmentStats(workflowId),
                apiClient.getSequenceEnrollments({
                    workflow_id: workflowId,
                    status: selectedStatus === 'all' ? undefined : selectedStatus,
                    limit: 50
                })
            ]);

            setStats(statsResponse);
            setEnrollments(enrollmentsResponse.enrollments || []);
        } catch (err: any) {
            console.error('Error fetching sequence dashboard data:', err);
            setError(err.message || 'Failed to load dashboard data');
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    const handleEnrollmentAction = async (
        enrollmentId: string,
        action: 'pause' | 'resume' | 'cancel'
    ) => {
        try {
            if (action === 'pause') {
                await apiClient.pauseSequenceEnrollment(enrollmentId);
            } else if (action === 'resume') {
                await apiClient.resumeSequenceEnrollment(enrollmentId);
            } else if (action === 'cancel') {
                await apiClient.cancelSequenceEnrollment(enrollmentId);
            }

            // Refresh data
            await fetchDashboardData(true);
        } catch (err: any) {
            console.error(`Error ${action}ing enrollment:`, err);
            alert(`Failed to ${action} enrollment: ${err.message}`);
        }
    };

    const statusOptions: { value: SequenceEnrollmentStatus | 'all'; label: string; color: string }[] = [
        { value: 'all', label: 'All', color: theme.colors.dark.textSecondary },
        { value: 'active', label: 'Active', color: theme.colors.successGreen },
        { value: 'paused', label: 'Paused', color: theme.colors.warningYellow },
        { value: 'completed', label: 'Completed', color: theme.colors.twitterBlue },
        { value: 'replied', label: 'Replied', color: theme.colors.successGreen },
        { value: 'failed', label: 'Failed', color: theme.colors.errorRed },
        { value: 'rate_limited', label: 'Rate Limited', color: theme.colors.warningYellow }
    ];

    if (loading) {
        return (
            <div style={{
                padding: theme.spacing.lg,
                textAlign: 'center',
                color: theme.colors.dark.textSecondary
            }}>
                Loading sequence dashboard...
            </div>
        );
    }

    if (error) {
        return (
            <div style={{ padding: theme.spacing.lg }}>
                <Card variant="glass">
                    <div style={{
                        color: theme.colors.errorRed,
                        marginBottom: theme.spacing.sm,
                        textAlign: 'center'
                    }}>
                        {error}
                    </div>
                    <div style={{ textAlign: 'center' }}>
                        <button
                            onClick={() => fetchDashboardData()}
                            style={{
                                padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                                background: theme.colors.twitterBlue,
                                color: theme.colors.dark.textPrimary,
                                border: 'none',
                                borderRadius: theme.borderRadius.md,
                                cursor: 'pointer',
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium
                            }}
                        >
                            Retry
                        </button>
                    </div>
                </Card>
            </div>
        );
    }

    return (
        <div style={{ width: '100%' }}>
            {/* Header */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: theme.spacing.md
            }}>
                <div>
                    <h3 style={{
                        fontSize: theme.typography.fontSize.lg,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary,
                        marginBottom: '4px'
                    }}>
                        Sequence Performance
                    </h3>
                    <p style={{
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.dark.textSecondary
                    }}>
                        Monitor your multi-step automation sequences
                    </p>
                </div>
                <button
                    onClick={() => fetchDashboardData()}
                    disabled={refreshing}
                    style={{
                        padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                        background: theme.colors.dark.surface,
                        color: theme.colors.dark.textPrimary,
                        border: `1px solid ${theme.colors.dark.border}`,
                        borderRadius: theme.borderRadius.md,
                        cursor: refreshing ? 'not-allowed' : 'pointer',
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.medium,
                        opacity: refreshing ? 0.6 : 1
                    }}
                >
                    {refreshing ? 'Refreshing...' : 'Refresh'}
                </button>
            </div>

            {/* Stats Overview */}
            {stats && (
                <div style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                    gap: theme.spacing.md,
                    marginBottom: theme.spacing.lg
                }}>
                    <StatsCard
                        title="Total Enrollments"
                        value={stats.total}
                        icon={<span>👥</span>}
                        color={theme.colors.twitterBlue}
                    />
                    <StatsCard
                        title="Active"
                        value={stats.active}
                        icon={<span>▶️</span>}
                        color={theme.colors.successGreen}
                    />
                    <StatsCard
                        title="Completion Rate"
                        value={`${stats.completion_rate.toFixed(1)}%`}
                        subtitle={`${stats.completed} completed`}
                        icon={<span>✅</span>}
                        color={stats.completion_rate >= 50 ? theme.colors.successGreen : theme.colors.warningYellow}
                    />
                    <StatsCard
                        title="Reply Rate"
                        value={`${stats.reply_rate.toFixed(1)}%`}
                        subtitle={`${stats.replied} replies`}
                        icon={<span>💬</span>}
                        color={stats.reply_rate >= 10 ? theme.colors.successGreen : theme.colors.twitterBlue}
                    />
                </div>
            )}

            {/* Status Filter */}
            <div style={{
                display: 'flex',
                gap: theme.spacing.xs,
                marginBottom: theme.spacing.md,
                flexWrap: 'wrap'
            }}>
                {statusOptions.map(option => {
                    const count = stats ? (stats as any)[option.value] || 0 : 0;
                    const isActive = selectedStatus === option.value;

                    return (
                        <button
                            key={option.value}
                            onClick={() => setSelectedStatus(option.value)}
                            style={{
                                padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                                background: isActive ? option.color : theme.colors.dark.surface,
                                color: isActive ? '#000' : theme.colors.dark.textSecondary,
                                border: `1px solid ${isActive ? option.color : theme.colors.dark.border}`,
                                borderRadius: theme.borderRadius.full,
                                cursor: 'pointer',
                                fontSize: theme.typography.fontSize.sm,
                                fontWeight: theme.typography.fontWeight.medium,
                                transition: 'all 150ms'
                            }}
                        >
                            {option.label} {option.value !== 'all' && stats && `(${count})`}
                        </button>
                    );
                })}
            </div>

            {/* Enrollments List */}
            <Card variant="glass">
                <div style={{
                    fontSize: theme.typography.fontSize.base,
                    fontWeight: theme.typography.fontWeight.semibold,
                    color: theme.colors.dark.textPrimary,
                    marginBottom: theme.spacing.md
                }}>
                    Enrollments {selectedStatus !== 'all' && `(${statusOptions.find(o => o.value === selectedStatus)?.label})`}
                </div>

                {enrollments.length === 0 ? (
                    <div style={{
                        padding: theme.spacing.lg,
                        textAlign: 'center',
                        color: theme.colors.dark.textMuted
                    }}>
                        No enrollments found
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                        {enrollments.map(enrollment => (
                            <EnrollmentRow
                                key={enrollment.id}
                                enrollment={enrollment}
                                onAction={handleEnrollmentAction}
                            />
                        ))}
                    </div>
                )}
            </Card>
        </div>
    );
};

// Sub-component for enrollment row
interface EnrollmentRowProps {
    enrollment: SequenceEnrollmentListItem;
    onAction: (id: string, action: 'pause' | 'resume' | 'cancel') => void;
}

const EnrollmentRow: React.FC<EnrollmentRowProps> = ({ enrollment, onAction }) => {
    const statusColors: Record<SequenceEnrollmentStatus, string> = {
        active: theme.colors.successGreen,
        paused: theme.colors.warningYellow,
        completed: theme.colors.twitterBlue,
        replied: theme.colors.successGreen,
        failed: theme.colors.errorRed,
        rate_limited: theme.colors.warningYellow
    };

    const progress = (enrollment.current_step / enrollment.total_steps) * 100;
    const nextAction = enrollment.next_action_at
        ? new Date(enrollment.next_action_at)
        : null;

    const formatNextAction = (date: Date) => {
        const now = new Date();
        const diffMs = date.getTime() - now.getTime();
        const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
        const diffMins = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60));

        if (diffMs < 0) return 'Now';
        if (diffHours > 24) return `in ${Math.floor(diffHours / 24)}d`;
        if (diffHours > 0) return `in ${diffHours}h`;
        return `in ${diffMins}m`;
    };

    return (
        <div style={{
            padding: theme.spacing.sm,
            background: theme.colors.dark.surface,
            borderRadius: theme.borderRadius.md,
            border: `1px solid ${theme.colors.dark.border}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: theme.spacing.sm
        }}>
            {/* Lead Info */}
            <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{
                    fontSize: theme.typography.fontSize.sm,
                    fontWeight: theme.typography.fontWeight.medium,
                    color: theme.colors.dark.textPrimary,
                    marginBottom: '4px'
                }}>
                    @{enrollment.lead_username}
                </div>
                {enrollment.template_name && (
                    <div style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted
                    }}>
                        {enrollment.template_name}
                    </div>
                )}
            </div>

            {/* Progress */}
            <div style={{ flex: 1, minWidth: '120px' }}>
                <div style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.dark.textMuted,
                    marginBottom: '4px'
                }}>
                    Step {enrollment.current_step} / {enrollment.total_steps}
                </div>
                <div style={{
                    width: '100%',
                    height: '6px',
                    background: theme.colors.dark.border,
                    borderRadius: theme.borderRadius.full,
                    overflow: 'hidden'
                }}>
                    <div style={{
                        width: `${progress}%`,
                        height: '100%',
                        background: statusColors[enrollment.status],
                        transition: 'width 300ms'
                    }} />
                </div>
            </div>

            {/* Status */}
            <div style={{ minWidth: '100px' }}>
                <div style={{
                    display: 'inline-block',
                    padding: '4px 8px',
                    background: `${statusColors[enrollment.status]}20`,
                    color: statusColors[enrollment.status],
                    borderRadius: theme.borderRadius.sm,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.medium
                }}>
                    {enrollment.status.toUpperCase()}
                </div>
            </div>

            {/* Next Action */}
            {nextAction && enrollment.status === 'active' && (
                <div style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.dark.textMuted,
                    minWidth: '60px',
                    textAlign: 'right'
                }}>
                    {formatNextAction(nextAction)}
                </div>
            )}

            {/* Actions */}
            <div style={{ display: 'flex', gap: theme.spacing.xs }}>
                {enrollment.status === 'active' && (
                    <button
                        onClick={() => onAction(enrollment.id, 'pause')}
                        style={{
                            padding: '4px 8px',
                            background: 'transparent',
                            color: theme.colors.dark.textSecondary,
                            border: `1px solid ${theme.colors.dark.border}`,
                            borderRadius: theme.borderRadius.sm,
                            cursor: 'pointer',
                            fontSize: theme.typography.fontSize.xs,
                            fontWeight: theme.typography.fontWeight.medium
                        }}
                    >
                        Pause
                    </button>
                )}
                {enrollment.status === 'paused' && (
                    <button
                        onClick={() => onAction(enrollment.id, 'resume')}
                        style={{
                            padding: '4px 8px',
                            background: theme.colors.successGreen,
                            color: '#000',
                            border: 'none',
                            borderRadius: theme.borderRadius.sm,
                            cursor: 'pointer',
                            fontSize: theme.typography.fontSize.xs,
                            fontWeight: theme.typography.fontWeight.medium
                        }}
                    >
                        Resume
                    </button>
                )}
                {(enrollment.status === 'active' || enrollment.status === 'paused') && (
                    <button
                        onClick={() => {
                            if (confirm(`Cancel enrollment for @${enrollment.lead_username}?`)) {
                                onAction(enrollment.id, 'cancel');
                            }
                        }}
                        style={{
                            padding: '4px 8px',
                            background: 'transparent',
                            color: theme.colors.errorRed,
                            border: `1px solid ${theme.colors.errorRed}`,
                            borderRadius: theme.borderRadius.sm,
                            cursor: 'pointer',
                            fontSize: theme.typography.fontSize.xs,
                            fontWeight: theme.typography.fontWeight.medium
                        }}
                    >
                        Cancel
                    </button>
                )}
            </div>
        </div>
    );
};

export default SequenceDashboard;
