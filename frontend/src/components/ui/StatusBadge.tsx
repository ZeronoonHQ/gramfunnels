import React from 'react';
import { CheckCircle, XCircle, Clock, AlertCircle, Pause, Play } from 'lucide-react';
import { theme, getStatusColor } from '../../config/theme';

interface StatusBadgeProps {
  status: 'active' | 'inactive' | 'success' | 'error' | 'warning' | 'pending' | 'running' | 'paused' | 'completed' | 'failed';
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  showIcon?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({
  status,
  label,
  size = 'md',
  showIcon = true,
}) => {
  const getStatusIcon = () => {
    switch (status) {
      case 'active':
      case 'success':
      case 'running':
        return <CheckCircle size={iconSize} />;
      case 'completed':
        return <CheckCircle size={iconSize} />;
      case 'error':
      case 'inactive':
      case 'failed':
        return <XCircle size={iconSize} />;
      case 'warning':
        return <AlertCircle size={iconSize} />;
      case 'pending':
        return <Clock size={iconSize} />;
      case 'paused':
        return <Pause size={iconSize} />;
      default:
        return <Clock size={iconSize} />;
    }
  };

  const getStatusLabel = () => {
    if (label) return label;
    
    switch (status) {
      case 'active':
        return 'Active';
      case 'inactive':
        return 'Inactive';
      case 'success':
        return 'Success';
      case 'error':
        return 'Error';
      case 'failed':
        return 'Failed';
      case 'warning':
        return 'Warning';
      case 'pending':
        return 'Pending';
      case 'running':
        return 'Running';
      case 'paused':
        return 'Paused';
      case 'completed':
        return 'Completed';
      default:
        return 'Unknown';
    }
  };

  const sizeStyles = {
    sm: {
      padding: `4px ${theme.spacing.xs}`,
      fontSize: theme.typography.fontSize.xs,
      gap: '4px',
    },
    md: {
      padding: `6px ${theme.spacing.sm}`,
      fontSize: theme.typography.fontSize.sm,
      gap: theme.spacing.xs,
    },
    lg: {
      padding: `${theme.spacing.xs} ${theme.spacing.md}`,
      fontSize: theme.typography.fontSize.base,
      gap: theme.spacing.sm,
    },
  };

  const iconSizes = {
    sm: 12,
    md: 14,
    lg: 16,
  };

  const iconSize = iconSizes[size];
  const statusColor = getStatusColor(status);

  const badgeStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    borderRadius: theme.borderRadius.full,
    fontWeight: theme.typography.fontWeight.medium,
    border: `1px solid ${statusColor}`,
    background: `${statusColor}15`,
    color: statusColor,
    ...sizeStyles[size],
  };

  return (
    <span style={badgeStyle}>
      {showIcon && getStatusIcon()}
      {getStatusLabel()}
    </span>
  );
};

interface PlatformBadgeProps {
  platform: 'twitter' | 'instagram' | string;
  size?: 'sm' | 'md' | 'lg';
}

export const PlatformBadge: React.FC<PlatformBadgeProps> = ({ platform, size = 'md' }) => {
  const getPlatformInfo = () => {
    switch (platform) {
      case 'twitter':
        return {
          label: 'Twitter/X',
          color: theme.colors.twitterBlue,
          emoji: '𝕏',
        };
      case 'instagram':
        return {
          label: 'Instagram',
          color: '#E4405F',
          emoji: '📷',
        };
      default:
        return {
          label: platform.charAt(0).toUpperCase() + platform.slice(1),
          color: theme.colors.neutralGray,
          emoji: '🌐',
        };
    }
  };

  const sizeStyles = {
    sm: {
      padding: `4px ${theme.spacing.xs}`,
      fontSize: theme.typography.fontSize.xs,
      gap: '4px',
    },
    md: {
      padding: `6px ${theme.spacing.sm}`,
      fontSize: theme.typography.fontSize.sm,
      gap: theme.spacing.xs,
    },
    lg: {
      padding: `${theme.spacing.xs} ${theme.spacing.md}`,
      fontSize: theme.typography.fontSize.base,
      gap: theme.spacing.sm,
    },
  };

  const platformInfo = getPlatformInfo();

  const badgeStyle: React.CSSProperties = {
    display: 'inline-flex',
    alignItems: 'center',
    borderRadius: theme.borderRadius.full,
    fontWeight: theme.typography.fontWeight.medium,
    border: `1px solid ${platformInfo.color}`,
    background: `${platformInfo.color}15`,
    color: platformInfo.color,
    ...sizeStyles[size],
  };

  return (
    <span style={badgeStyle}>
      <span>{platformInfo.emoji}</span>
      {platformInfo.label}
    </span>
  );
};