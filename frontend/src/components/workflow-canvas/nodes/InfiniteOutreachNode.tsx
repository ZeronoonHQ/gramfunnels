// InfiniteOutreachNode.tsx - Professional unified workflow monitoring node
import React from 'react';
import { Handle, Position } from 'reactflow';
import { Activity, Settings, Users, MessageSquare } from 'lucide-react';
import { theme } from '../../../config/theme';

interface InfiniteOutreachNodeData {
    workflowName: string;
    accountUsername: string;
    platform: string;
    healthIndicator: string;
    poolSize: number;
    targetPoolSize: number;
    dmSendingRate: number;
    status: string;
    onConfigure?: () => void;
}

interface InfiniteOutreachNodeProps {
    data: InfiniteOutreachNodeData;
    selected: boolean;
}

const InfiniteOutreachNode: React.FC<InfiniteOutreachNodeProps> = ({ data, selected }) => {
    const {
        workflowName,
        accountUsername,
        platform,
        healthIndicator,
        poolSize,
        targetPoolSize,
        dmSendingRate,
        status
    } = data;

    const poolHealthPct = Math.round((poolSize / targetPoolSize) * 100);

    // Determine pool color
    let poolColor = theme.colors.errorRed;
    if (poolHealthPct >= 75) poolColor = theme.colors.successGreen;
    else if (poolHealthPct >= 40) poolColor = theme.colors.warningYellow;

    const nodeColor = '#8B5CF6'; // Purple for workflow

    return (
        <div
            style={{
                width: '320px',
                minHeight: '200px',
                background: selected
                    ? `linear-gradient(135deg, ${theme.colors.dark.surface} 0%, ${theme.colors.dark.backgroundSecondary} 100%)`
                    : theme.colors.dark.surface,
                border: `2px solid ${selected ? nodeColor : theme.colors.dark.border}`,
                borderRadius: theme.borderRadius.lg,
                position: 'relative',
                transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: selected
                    ? `0 0 0 3px ${nodeColor}20, 0 10px 20px rgba(0,0,0,0.3)`
                    : '0 3px 6px rgba(0,0,0,0.16)',
                cursor: 'pointer',
                transform: selected ? 'scale(1.02)' : 'scale(1)',
                overflow: 'hidden'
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
                WORKFLOW
            </div>

            {/* Header */}
            <div style={{
                padding: theme.spacing.sm,
                borderBottom: `1px solid ${theme.colors.dark.border}`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
            }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
                    <div style={{
                        width: '28px',
                        height: '28px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: `linear-gradient(135deg, ${nodeColor}30 0%, ${nodeColor}10 100%)`,
                        borderRadius: theme.borderRadius.md,
                        color: nodeColor
                    }}>
                        <Activity className="w-4 h-4" />
                    </div>
                    <span style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary
                    }}>
                        Infinite Outreach
                    </span>
                    {/* Live indicator */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', marginLeft: theme.spacing.xs }}>
                        <span style={{ position: 'relative', display: 'flex', height: '8px', width: '8px' }}>
                            <span style={{
                                animation: 'ping 1.5s cubic-bezier(0, 0, 0.2, 1) infinite',
                                position: 'absolute',
                                display: 'inline-flex',
                                height: '100%',
                                width: '100%',
                                borderRadius: '50%',
                                background: theme.colors.successGreen,
                                opacity: 0.75
                            }}></span>
                            <span style={{
                                position: 'relative',
                                display: 'inline-flex',
                                borderRadius: '50%',
                                height: '8px',
                                width: '8px',
                                background: theme.colors.successGreen
                            }}></span>
                        </span>
                        <span style={{
                            fontSize: '10px',
                            color: theme.colors.successGreen,
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            fontWeight: 600
                        }}>
                            LIVE
                        </span>
                    </div>
                </div>
                {selected && (
                    <Settings className="w-4 h-4 animate-pulse" style={{ color: nodeColor }} />
                )}
            </div>

            {/* Content */}
            <div style={{ padding: theme.spacing.sm, display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                {/* Workflow Name */}
                <div>
                    <h3 style={{
                        fontSize: theme.typography.fontSize.base,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}>
                        {workflowName}
                    </h3>
                    <p style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted
                    }}>
                        @{accountUsername} · {platform}
                    </p>
                </div>

                {/* Health Indicator */}
                <div style={{ display: 'flex', alignItems: 'center', gap: theme.spacing.xs }}>
                    <span style={{ fontSize: '24px' }}>{healthIndicator}</span>
                    <span style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textSecondary,
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px'
                    }}>
                        {status}
                    </span>
                </div>

                {/* Pool Health Bar */}
                <div>
                    <div style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        marginBottom: '4px'
                    }}>
                        <span style={{
                            fontSize: theme.typography.fontSize.xs,
                            color: theme.colors.dark.textMuted,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                        }}>
                            <Users className="w-3 h-3" />
                            Lead Pool
                        </span>
                        <span style={{
                            fontSize: theme.typography.fontSize.xs,
                            fontFamily: 'monospace',
                            color: theme.colors.dark.textPrimary,
                            fontWeight: 500
                        }}>
                            {poolSize}
                        </span>
                    </div>
                    <div style={{
                        width: '100%',
                        background: theme.colors.dark.border,
                        borderRadius: theme.borderRadius.full,
                        height: '6px',
                        overflow: 'hidden'
                    }}>
                        <div
                            style={{
                                height: '100%',
                                background: poolColor,
                                width: `${Math.min(poolHealthPct, 100)}%`,
                                transition: 'width 300ms'
                            }}
                        />
                    </div>
                </div>

                {/* DM Sending Rate */}
                <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingTop: theme.spacing.xs,
                    borderTop: `1px solid ${theme.colors.dark.border}`
                }}>
                    <span style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px'
                    }}>
                        <MessageSquare className="w-3 h-3" />
                        Sending Rate
                    </span>
                    <span style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontFamily: 'monospace',
                        color: theme.colors.dark.textPrimary,
                        fontWeight: 500
                    }}>
                        {dmSendingRate?.toFixed(1) || '0.0'} msgs/hr
                    </span>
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

export default InfiniteOutreachNode;
