// ScrapeConfigNode.tsx - Professional scraping/lead collection node
import React from 'react';
import { Handle, Position } from 'reactflow';
import { Users, Settings } from 'lucide-react';
import { theme } from '../../../config/theme';

interface ScrapeConfigNodeProps {
    data: {
        label: string;
        actionType?: string;
        status?: 'idle' | 'running' | 'success' | 'error';
        config?: {
            keywords?: string[];
            dailyTarget?: number;
            minFollowers?: number;
            maxFollowers?: number | null;
            verifiedOnly?: boolean;
            hasBio?: boolean;
            excludeBusiness?: boolean;
        };
    };
    selected?: boolean;
}

const ScrapeConfigNode: React.FC<ScrapeConfigNodeProps> = ({ data, selected = false }) => {
    const config = data.config || {};
    const keywords = config.keywords || [];
    const dailyTarget = config.dailyTarget || 100;
    const status = data.status || 'idle';

    const hasFilters = config.minFollowers > 0 || config.verifiedOnly || config.hasBio;
    const filterCount = [
        config.minFollowers > 0,
        config.verifiedOnly,
        config.hasBio,
        config.excludeBusiness
    ].filter(Boolean).length;

    const nodeColor = '#FF6B35';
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
                minHeight: '160px',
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
                    <Users className="w-5 h-5" />
                </div>
                <div style={{ flex: 1 }}>
                    <div style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary
                    }}>
                        {data.label || 'Scrape Leads'}
                    </div>
                    <div style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted
                    }}>
                        Lead Collection
                    </div>
                </div>
                {selected && <Settings className="w-4 h-4 animate-pulse" style={{ color: nodeColor }} />}
            </div>

            {/* Configuration Summary */}
            <div style={{ fontSize: theme.typography.fontSize.xs, display: 'flex', flexDirection: 'column', gap: theme.spacing.xs }}>
                {/* Keywords */}
                {keywords.length > 0 ? (
                    <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                        {keywords.slice(0, 2).map((kw, idx) => (
                            <span
                                key={idx}
                                style={{
                                    padding: '2px 8px',
                                    background: `${nodeColor}20`,
                                    color: nodeColor,
                                    borderRadius: theme.borderRadius.full,
                                    fontSize: '10px'
                                }}
                            >
                                {kw}
                            </span>
                        ))}
                        {keywords.length > 2 && (
                            <span style={{
                                padding: '2px 8px',
                                background: theme.colors.dark.border,
                                color: theme.colors.dark.textMuted,
                                borderRadius: theme.borderRadius.full,
                                fontSize: '10px'
                            }}>
                                +{keywords.length - 2}
                            </span>
                        )}
                    </div>
                ) : (
                    <div style={{ color: theme.colors.dark.textMuted, fontSize: '11px' }}>
                        ⚠️ No keywords configured
                    </div>
                )}

                {/* Stats */}
                <div style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    paddingTop: theme.spacing.xs,
                    borderTop: `1px solid ${theme.colors.dark.border}`
                }}>
                    <span style={{ color: theme.colors.dark.textMuted }}>Target:</span>
                    <span style={{ color: theme.colors.dark.textPrimary, fontWeight: 500 }}>{dailyTarget}/day</span>
                </div>

                {hasFilters && (
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span style={{ color: theme.colors.dark.textMuted }}>Filters:</span>
                        <span style={{ color: theme.colors.twitterBlue, fontWeight: 500 }}>{filterCount} active</span>
                    </div>
                )}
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

export default ScrapeConfigNode;
