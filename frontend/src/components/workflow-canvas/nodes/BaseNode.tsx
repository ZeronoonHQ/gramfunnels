// src/components/workflow-canvas/nodes/BaseNode.tsx
// Professional base node component for all workflow nodes (n8n-style)

import React, { ReactNode } from 'react';
import { Handle, Position } from 'reactflow';
import { theme } from '../../../config/theme';

export type NodeCategory = 'trigger' | 'action' | 'logic' | 'transform';
export type NodeStatus = 'idle' | 'running' | 'success' | 'error';

export interface BaseNodeData {
    label: string;
    icon: ReactNode;
    color: string;
    category: NodeCategory;
    status?: NodeStatus;
    subtitle?: string;
}

interface BaseNodeProps {
    data: BaseNodeData;
    selected: boolean;
    children?: ReactNode;
    showTargetHandle?: boolean;
    showSourceHandle?: boolean;
}

const categoryLabels: Record<NodeCategory, string> = {
    trigger: 'Trigger',
    action: 'Action',
    logic: 'Logic',
    transform: 'Transform'
};

const statusColors: Record<NodeStatus, string> = {
    idle: theme.colors.dark.textMuted,
    running: theme.colors.warningYellow,
    success: theme.colors.successGreen,
    error: theme.colors.errorRed
};

export const BaseNode: React.FC<BaseNodeProps> = ({
    data,
    selected,
    children,
    showTargetHandle = true,
    showSourceHandle = true
}) => {
    const { label, icon, color, category, status = 'idle', subtitle } = data;

    return (
        <div
            style={{
                width: '180px',
                minHeight: '80px',
                background: selected
                    ? `linear-gradient(135deg, ${theme.colors.dark.surface} 0%, ${theme.colors.dark.backgroundSecondary} 100%)`
                    : theme.colors.dark.surface,
                border: `2px solid ${selected ? color : theme.colors.dark.border}`,
                borderRadius: theme.borderRadius.lg,
                padding: theme.spacing.sm,
                position: 'relative',
                transition: 'all 200ms cubic-bezier(0.4, 0, 0.2, 1)',
                boxShadow: selected
                    ? `0 0 0 3px ${color}20, 0 10px 20px rgba(0,0,0,0.3), 0 6px 6px rgba(0,0,0,0.23)`
                    : '0 3px 6px rgba(0,0,0,0.16), 0 3px 6px rgba(0,0,0,0.23)',
                cursor: 'pointer',
                transform: selected ? 'scale(1.02)' : 'scale(1)',
            }}
            className="base-node"
        >
            {/* Category Badge */}
            <div
                style={{
                    position: 'absolute',
                    top: '-8px',
                    right: theme.spacing.sm,
                    padding: '2px 8px',
                    background: color,
                    color: '#000',
                    fontSize: '10px',
                    fontWeight: theme.typography.fontWeight.bold,
                    borderRadius: theme.borderRadius.full,
                    textTransform: 'uppercase',
                    letterSpacing: '0.5px',
                    boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                }}
            >
                {categoryLabels[category]}
            </div>

            {/* Status Indicator LED */}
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

            {/* Main Content */}
            <div
                style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    gap: theme.spacing.xs,
                    paddingTop: '4px'
                }}
            >
                {/* Icon */}
                <div
                    style={{
                        width: '40px',
                        height: '40px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        background: `linear-gradient(135deg, ${color}30 0%, ${color}10 100%)`,
                        borderRadius: theme.borderRadius.md,
                        color: color,
                        fontSize: '24px',
                        marginBottom: '2px'
                    }}
                >
                    {icon}
                </div>

                {/* Label */}
                <div
                    style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary,
                        textAlign: 'center',
                        lineHeight: theme.typography.lineHeight.snug,
                        maxWidth: '100%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap'
                    }}
                >
                    {label}
                </div>

                {/* Subtitle */}
                {subtitle && (
                    <div
                        style={{
                            fontSize: theme.typography.fontSize.xs,
                            color: theme.colors.dark.textMuted,
                            textAlign: 'center',
                            lineHeight: theme.typography.lineHeight.tight,
                            maxWidth: '100%',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                        }}
                    >
                        {subtitle}
                    </div>
                )}

                {/* Additional children content */}
                {children}
            </div>

            {/* Connection Handles */}
            {showTargetHandle && (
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
                    onMouseEnter={(e) => {
                        e.currentTarget.style.background = color;
                        e.currentTarget.style.transform = 'scale(1.3)';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.background = theme.colors.dark.border;
                        e.currentTarget.style.transform = 'scale(1)';
                    }}
                />
            )}

            {showSourceHandle && (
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
                    onMouseEnter={(e) => {
                        e.currentTarget.style.background = color;
                        e.currentTarget.style.transform = 'scale(1.3)';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.background = theme.colors.dark.border;
                        e.currentTarget.style.transform = 'scale(1)';
                    }}
                />
            )}
        </div>
    );
};

// CSS for pulse animation (add to global styles or styled-components)
const styles = `
@keyframes pulse {
    0%, 100% {
        opacity: 1;
    }
    50% {
        opacity: 0.5;
    }
}
`;

// Inject styles
if (typeof document !== 'undefined') {
    const styleElement = document.createElement('style');
    styleElement.textContent = styles;
    document.head.appendChild(styleElement);
}

export default BaseNode;
