import React from 'react';
import { CheckCircle, XCircle, Info, Instagram, Twitter, Users } from 'lucide-react';
import { Card } from './Card';
import { theme } from '../../config/theme';

interface Activity {
  type: 'success' | 'error' | 'info' | 'platform';
  title: string;
  description: string;
  time: string;
  platform?: string;
}

interface ActivityFeedProps {
  activities: Activity[];
  title?: string;
  maxItems?: number;
}

export const ActivityFeed: React.FC<ActivityFeedProps> = ({
  activities,
  title = 'Recent Activity',
  maxItems = 5,
}) => {
  const getActivityIcon = (activity: Activity) => {
    const iconProps = { size: 16 };
    
    switch (activity.type) {
      case 'success':
        return <CheckCircle {...iconProps} color={theme.colors.successGreen} />;
      case 'error':
        return <XCircle {...iconProps} color={theme.colors.errorRed} />;
      case 'info':
        return <Info {...iconProps} color={theme.colors.twitterBlue} />;
      case 'platform':
        return getPlatformIcon(activity.platform);
      default:
        return <Info {...iconProps} color={theme.colors.neutralGray} />;
    }
  };

  const getPlatformIcon = (platform?: string) => {
    const iconProps = { size: 16 };
    
    switch (platform) {
      case 'twitter':
        return <Twitter {...iconProps} color={theme.colors.twitterBlue} />;
      case 'instagram':
        return <Instagram {...iconProps} color="#E4405F" />;
      default:
        return <Users {...iconProps} color={theme.colors.neutralGray} />;
    }
  };

  const getIconBackgroundColor = (activity: Activity) => {
    switch (activity.type) {
      case 'success':
        return `${theme.colors.successGreen}20`;
      case 'error':
        return `${theme.colors.errorRed}20`;
      case 'info':
        return `${theme.colors.twitterBlue}20`;
      case 'platform':
        if (activity.platform === 'twitter') return `${theme.colors.twitterBlue}20`;
        if (activity.platform === 'instagram') return '#E4405F20';
        return `${theme.colors.neutralGray}20`;
      default:
        return `${theme.colors.neutralGray}20`;
    }
  };

  const titleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.lg,
    fontWeight: theme.typography.fontWeight.semibold,
    color: theme.colors.dark.textPrimary,
    marginBottom: theme.spacing.md,
  };

  const activityListStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing.sm,
  };

  const activityItemStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
  };

  const iconContainerStyle = (activity: Activity): React.CSSProperties => ({
    width: '32px',
    height: '32px',
    borderRadius: theme.borderRadius.full,
    backgroundColor: getIconBackgroundColor(activity),
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  });

  const activityContentStyle: React.CSSProperties = {
    flex: 1,
    minWidth: 0,
  };

  const activityTitleStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.dark.textPrimary,
    marginBottom: '2px',
    lineHeight: theme.typography.lineHeight.snug,
  };

  const activityDescriptionStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.dark.textSecondary,
    marginBottom: '4px',
    lineHeight: theme.typography.lineHeight.normal,
  };

  const activityTimeStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.dark.textMuted,
  };

  const emptyStateStyle: React.CSSProperties = {
    textAlign: 'center',
    padding: theme.spacing.lg,
    color: theme.colors.dark.textMuted,
    fontSize: theme.typography.fontSize.sm,
  };

  const displayActivities = activities?.slice(0, maxItems) || [];

  return (
    <Card variant="glass">
      <h3 style={titleStyle}>{title}</h3>
      <div style={activityListStyle}>
        {displayActivities.length > 0 ? (
          displayActivities.map((activity, index) => (
            <div key={index} style={activityItemStyle}>
              <div style={iconContainerStyle(activity)}>
                {getActivityIcon(activity)}
              </div>
              <div style={activityContentStyle}>
                <p style={activityTitleStyle}>{activity.title}</p>
                <p style={activityDescriptionStyle}>{activity.description}</p>
                <p style={activityTimeStyle}>{activity.time}</p>
              </div>
            </div>
          ))
        ) : (
          <div style={emptyStateStyle}>
            <p>No recent activity</p>
          </div>
        )}
      </div>
    </Card>
  );
};