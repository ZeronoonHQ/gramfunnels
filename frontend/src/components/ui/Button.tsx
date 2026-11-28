import React from 'react';
import { Loader2 } from 'lucide-react';
import { theme } from '../../config/theme';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  children: React.ReactNode;
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  loading = false,
  leftIcon,
  rightIcon,
  children,
  disabled,
  className = '',
  ...props
}) => {
  const baseStyles = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.xs,
    fontFamily: theme.typography.fontFamily.primary,
    fontWeight: theme.typography.fontWeight.semibold,
    border: 'none',
    borderRadius: theme.borderRadius.lg,
    cursor: disabled || loading ? 'not-allowed' : 'pointer',
    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
    textDecoration: 'none',
    outline: 'none',
    position: 'relative' as const,
  };

  const sizeStyles = {
    sm: {
      padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
      fontSize: theme.typography.fontSize.xs,
      minHeight: '32px',
    },
    md: {
      padding: `${theme.spacing.sm} ${theme.spacing.md}`,
      fontSize: theme.typography.fontSize.sm,
      minHeight: '40px',
    },
    lg: {
      padding: `${theme.spacing.md} ${theme.spacing.lg}`,
      fontSize: theme.typography.fontSize.base,
      minHeight: '48px',
    },
  };

  const variantStyles = {
    primary: {
      background: theme.colors.gradients.primary,
      color: 'white',
      boxShadow: theme.shadows.md,
    },
    secondary: {
      background: 'transparent',
      color: theme.colors.twitterBlue,
      border: `2px solid ${theme.colors.twitterBlue}`,
    },
    ghost: {
      background: 'transparent',
      color: theme.colors.dark.textPrimary,
      border: `1px solid transparent`,
    },
    danger: {
      background: theme.colors.errorRed,
      color: 'white',
    },
  };

  const hoverStyles = {
    primary: {
      background: theme.colors.gradients.primaryHover,
      transform: 'scale(1.02)',
      boxShadow: theme.shadows.lg,
    },
    secondary: {
      background: theme.colors.twitterBlue,
      color: 'white',
      boxShadow: theme.shadows.glow,
    },
    ghost: {
      background: theme.colors.dark.surfaceElevated,
      border: `1px solid transparent`,
    },
    danger: {
      background: '#DC2626',
      transform: 'scale(1.02)',
    },
  };

  const disabledStyles = {
    opacity: 0.6,
    cursor: 'not-allowed',
    pointerEvents: 'none' as const,
  };

  const buttonStyle = {
    ...baseStyles,
    ...sizeStyles[size],
    ...variantStyles[variant],
    ...(disabled || loading ? disabledStyles : {}),
  };

  const buttonRef = React.useRef<HTMLButtonElement>(null);

  const handleMouseEnter = () => {
    if (buttonRef.current && !disabled && !loading) {
      Object.assign(buttonRef.current.style, hoverStyles[variant]);
    }
  };

  const handleMouseLeave = () => {
    if (buttonRef.current && !disabled && !loading) {
      Object.assign(buttonRef.current.style, variantStyles[variant]);
    }
  };

  return (
    <button
      ref={buttonRef}
      style={buttonStyle}
      className={className}
      disabled={disabled || loading}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      {...props}
    >
      {loading ? (
        <Loader2 size={16} className="animate-spin" />
      ) : (
        leftIcon && <span>{leftIcon}</span>
      )}
      <span>{children}</span>
      {!loading && rightIcon && <span>{rightIcon}</span>}
    </button>
  );
};