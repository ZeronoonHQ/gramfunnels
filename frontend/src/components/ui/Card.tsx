import React from 'react';
import { theme } from '../../config/theme';

interface CardProps {
  children: React.ReactNode;
  variant?: 'glass' | 'solid' | 'elevated';
  padding?: 'sm' | 'md' | 'lg';
  hover?: boolean;
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
}

export const Card: React.FC<CardProps> = ({
  children,
  variant = 'glass',
  padding = 'md',
  hover = false,
  onClick,
  className = '',
  style = {},
}) => {
  const baseStyles: React.CSSProperties = {
    borderRadius: theme.borderRadius.lg,
    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
    cursor: onClick ? 'pointer' : 'default',
  };

  const paddingStyles = {
    sm: { padding: theme.spacing.sm },
    md: { padding: theme.spacing.md },
    lg: { padding: theme.spacing.lg },
  };

  const variantStyles = {
    glass: {
      background: theme.glass.background,
      backdropFilter: theme.glass.backdrop,
      border: `1px solid ${theme.glass.border}`,
      boxShadow: theme.shadows.lg,
    },
    solid: {
      background: theme.colors.dark.surface,
      border: `1px solid ${theme.colors.dark.border}`,
      boxShadow: theme.shadows.sm,
    },
    elevated: {
      background: theme.colors.dark.surfaceElevated,
      border: `1px solid ${theme.colors.dark.border}`,
      boxShadow: theme.shadows.md,
    },
  };

  const hoverStyles = hover
    ? {
        transform: 'translateY(-2px)',
        boxShadow: theme.shadows.xl,
      }
    : {};

  const cardStyle = {
    ...baseStyles,
    ...variantStyles[variant],
    ...paddingStyles[padding],
    ...style,
  };

  const cardRef = React.useRef<HTMLDivElement>(null);

  const handleMouseEnter = () => {
    if (cardRef.current && (hover || onClick)) {
      Object.assign(cardRef.current.style, hoverStyles);
    }
  };

  const handleMouseLeave = () => {
    if (cardRef.current && (hover || onClick)) {
      Object.assign(cardRef.current.style, {
        transform: 'translateY(0)',
        boxShadow: variantStyles[variant].boxShadow,
      });
    }
  };

  return (
    <div
      ref={cardRef}
      style={cardStyle}
      className={className}
      onClick={onClick}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      {children}
    </div>
  );
};

interface StatsCardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: React.ReactNode;
  trend?: {
    value: string;
    positive: boolean;
  };
  color?: string;
  platform?: string;
}

export const StatsCard: React.FC<StatsCardProps> = ({
  title,
  value,
  subtitle,
  icon,
  trend,
  color = theme.colors.twitterBlue,
}) => {
  return (
    <Card variant="glass" hover>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: theme.spacing.xs }}>
            <div style={{ color, marginRight: theme.spacing.xs }}>{icon}</div>
            <p
              style={{
                fontSize: theme.typography.fontSize.sm,
                fontWeight: theme.typography.fontWeight.medium,
                color: theme.colors.dark.textSecondary,
              }}
            >
              {title}
            </p>
          </div>
          <p
            style={{
              fontSize: theme.typography.fontSize['2xl'],
              fontWeight: theme.typography.fontWeight.bold,
              color: theme.colors.dark.textPrimary,
              lineHeight: theme.typography.lineHeight.tight,
            }}
          >
            {value?.toLocaleString() || '0'}
          </p>
          {subtitle && (
            <p
              style={{
                fontSize: theme.typography.fontSize.xs,
                color: theme.colors.dark.textMuted,
                marginTop: '4px',
              }}
            >
              {subtitle}
            </p>
          )}
        </div>
        {trend && (
          <div style={{ textAlign: 'right' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                color: trend.positive ? theme.colors.successGreen : theme.colors.errorRed,
              }}
            >
              <span
                style={{
                  fontSize: theme.typography.fontSize.sm,
                  fontWeight: theme.typography.fontWeight.medium,
                }}
              >
                {trend.value}
              </span>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
};