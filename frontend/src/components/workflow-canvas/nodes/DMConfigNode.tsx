// DMConfigNode.tsx - Professional DM automation node
import React from 'react';
import { Handle, Position } from 'reactflow';
import { MessageSquare, Settings, Clock } from 'lucide-react';
import { theme } from '../../../config/theme';

interface DMConfigNodeProps {
    data: {
        label: string;
        actionType?: string;
        status?: 'idle' | 'running' | 'success' | 'error';
        config?: {
            messages?: string[];
            dailyLimit?: number;
            schedule?: {
                timeFrom?: string;
                timeTo?: string;
                activeDays?: string[];
            };
            startAfterLeads?: number;
            excludePrevious?: boolean;
        };
    };
    selected?: boolean;
}

const DMConfigNode: React.FC<DMConfigNodeProps> = ({ data, selected = false }) => {
    const config = data.config || {};
    const messages = config.messages || [];
    const dailyLimit = config.dailyLimit || 50;
    const schedule = config.schedule || { timeFrom: '09:00', timeTo: '17:00' };
    const status = data.status || 'idle';

    const configuredMessages = messages.filter(m => m && m.trim().length > 0).length;

    const nodeColor = theme.colors.twitterBlue;
    const statusColors = {
        idle: theme.colors.dark.textMuted,
        running: theme.colors.warningYellow,
        success: theme.colors.successGreen,
        error: theme.colors.errorRed
    };

    return (
        <div
            style={{
                width: '240px',
                minHeight: '180px',
                background: selected
                    ? `linear-gradient(135deg, ${theme.colors.dark.surface} 0%, ${theme.colors.dark.backgroundSecondary} 100%)`
                    : theme.colors.dark.surface,
                border: `2px solid ${selected ? nodeColor : theme.colors.dark.border}`,
                borderRadius: theme.borderRadius.lg,
                padding: theme.spacing.sm,
                position: 'relative',
                transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: selected
                    ? `0 0 0 3px ${nodeColor}20, 0 10px 20px rgba(0,0,0,0.3)`
                    : '0 3px 6px rgba(0,0,0,0.16)',
                cursor: 'pointer',
                transform: selected ? 'scale(1.02)' : 'scale(1)',
            }}
        >
            {/* Category Badge */}
            <div
                style={{
                    position: 'absolute',
                    top: '-8px',
                    right: theme.spacing.sm,
                    padding: '2px 8px',
                    background: nodeColor,
                    color: '#000',
                    fontSize: '10px',
                    fontWeight: theme.typography.fontWeight.bold,
                    borderRadius: theme.borderRadius.full,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                }}
            >
                ACTION
            </div>

            {/* Status Indicator */}
            {status !== 'idle' && (
                <div
                    style={{
                        position: 'absolute',
                        bottom: theme.spacing.xs,
                        left: theme.spacing.xs,
                        width: '8px',
                        height: '8px',
                        borderRadius: '50%',
                        background: statusColors[status],
                        boxShadow: `0 0 8px ${statusColors[status]}`,
                        animation: status === 'running' ? 'pulse 1.5s ease-in-out infinite' : 'none'
                    }}
                />
            )}

            {/* Header */}
            <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs, marginBottom: theme.spacing.sm }}>
                <div
                    style={{
                        width: '32px',
                        height: '32px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: `linear-gradient(135deg, ${nodeColor}30 0%, ${nodeColor}10 100%)`,
                        borderRadius: theme.borderRadius.md,
                        color: nodeColor
                    }}
                >
                    <MessageSquare className="w-5 h-5" />
                </div>
                <div style={{ flex: 1 }}>
                    <div style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary
                    }}>
                        {data.label || 'Send DMs'}
                    </div>
                    <div style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted
                    }}>
                        Auto-send Messages
                    </div>
                </div>
                {selected && <Settings className="w-4 h-4 animate-pulse" style={{ color: nodeColor }} />}
            </div>

            {/* Configuration Summary */}
            <div style={{ fontSize: theme.typography.fontSize.xs, display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>
                {/* Messages Count */}
                {configuredMessages > 0 ? (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: theme.colors.dark.textMuted }}>Messages:</span>
                        <span style={{ color: theme.colors.dark.textPrimary, fontWeight: 500 }}>
                            {configuredMessages} template{configuredMessages !== 1 ? 's' : ''}
                        </span>
                    </div>
                ) : (
                    <div style={{ color: theme.colors.dark.textMuted, fontSize: '11px' }}>
                        ⚠️ No messages configured
                    </div>
                )}

                {/* Message Preview */}
                {messages[0] && messages[0].trim().length > 0 && (
                    <div style={{
                        padding: theme.spacing.xs,
                        background: theme.colors.dark.border,
                        borderRadius: theme.borderRadius.sm,
                        color: theme.colors.dark.textSecondary,
                        fontStyle: 'italic',
                        fontSize: '10px'
                    }}>
                        "{messages[0].substring(0, 40)}{messages[0].length > 40 ? '...' : ''}"
                    </div>
                )}

                {/* Stats */}
                <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: theme.spacing.xs,
                    paddingTop: theme.spacing.xs,
                    borderTop: `1px solid ${theme.colors.dark.border}`
                }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: theme.colors.dark.textMuted }}>Daily Limit:</span>
                        <span style={{ color: theme.colors.dark.textPrimary, fontWeight: 500 }}>{dailyLimit} DMs</span>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Clock className="w-3 h-3" style={{ color: theme.colors.dark.textMuted }} />
                            <span style={{ color: theme.colors.dark.textMuted }}>Hours:</span>
                        </div>
                        <span style={{ color: theme.colors.dark.textPrimary, fontWeight: 500 }}>
                            {schedule.timeFrom} - {schedule.timeTo}
                        </span>
                    </div>

                    {config.startAfterLeads && (
                        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span style={{ color: theme.colors.dark.textMuted }}>Starts after:</span>
                            <span style={{ color: theme.colors.successGreen, fontWeight: 500 }}>
                                {config.startAfterLeads}+ leads
                            </span>
                        </div>
                    )}
                </div>
            </div>

            {/* Handles */}
            <Handle
                type="target"
                position={Position.Left}
                style={{
                    width: '12px',
                    height: '12px',
                    background: theme.colors.dark.border,
                    border: `2px solid ${theme.colors.dark.surface}`,
                    transition: 'all 150ms',
                }}
            />
            <Handle
                type="source"
                position={Position.Right}
                style={{
                    width: '12px',
                    height: '12px',
                    background: theme.colors.dark.border,
                    border: `2px solid ${theme.colors.dark.surface}`,
                    transition: 'all 150ms',
                }}
            />
        </div>
    );
};

export default DMConfigNode;
