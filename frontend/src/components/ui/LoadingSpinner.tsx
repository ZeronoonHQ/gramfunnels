import React from 'react';
import { Loader2 } from 'lucide-react';
import { theme } from '../../config/theme';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  color?: string;
  message?: string;
  fullScreen?: boolean;
}

export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'md',
  color = theme.colors.twitterBlue,
  message,
  fullScreen = false,
}) => {
  const sizes = {
    sm: 16,
    md: 24,
    lg: 32,
    xl: 48,
  };

  const containerStyle: React.CSSProperties = fullScreen
    ? {
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        background: theme.colors.charcoalBlack,
      }
    : {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'column',
        padding: theme.spacing.lg,
      };

  const messageStyle: React.CSSProperties = {
    marginTop: theme.spacing.sm,
    fontSize: theme.typography.fontSize.sm,
    color: theme.colors.dark.textSecondary,
    textAlign: 'center',
  };

  const spinnerStyle: React.CSSProperties = {
    animation: 'spin 1s linear infinite',
    color,
  };

  return (
    <div style={containerStyle}>
      <Loader2 size={sizes[size]} style={spinnerStyle} />
      {message && <p style={messageStyle}>{message}</p>}
    </div>
  );
};

interface SkeletonProps {
  width?: string | number;
  height?: string | number;
  borderRadius?: string;
  className?: string;
}

export const Skeleton: React.FC<SkeletonProps> = ({
  width = '100%',
  height = '20px',
  borderRadius = theme.borderRadius.sm,
  className = '',
}) => {
  const skeletonStyle: React.CSSProperties = {
    width,
    height,
    borderRadius,
    background: `linear-gradient(90deg, ${theme.colors.dark.surface} 25%, ${theme.colors.dark.surfaceElevated} 50%, ${theme.colors.dark.surface} 75%)`,
    backgroundSize: '200px 100%',
    animation: 'shimmer 1.5s infinite',
  };

  return <div style={skeletonStyle} className={className} />;
};

interface CardSkeletonProps {
  lines?: number;
  showHeader?: boolean;
}

export const CardSkeleton: React.FC<CardSkeletonProps> = ({
  lines = 3,
  showHeader = true,
}) => {
  const cardStyle: React.CSSProperties = {
    padding: theme.spacing.md,
    borderRadius: theme.borderRadius.lg,
    background: theme.colors.dark.surface,
    border: `1px solid ${theme.colors.dark.border}`,
  };

  const skeletonContainerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing.sm,
  };

  return (
    <div style={cardStyle}>
      <div style={skeletonContainerStyle}>
        {showHeader && <Skeleton height="24px" width="60%" />}
        {Array.from({ length: lines }).map((_, index) => (
          <Skeleton
            key={index}
            height="16px"
            width={index === lines - 1 ? '40%' : '100%'}
          />
        ))}
      </div>
    </div>
  );
};