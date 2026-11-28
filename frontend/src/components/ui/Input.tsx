import React, { useState } from 'react';
import { Eye, EyeOff, Search } from 'lucide-react';
import { theme } from '../../config/theme';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  variant?: 'default' | 'search';
  showPasswordToggle?: boolean;
  as?: 'input' | 'select';
  children?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  leftIcon,
  rightIcon,
  variant = 'default',
  showPasswordToggle = false,
  type = 'text',
  className = '',
  style = {},
  as = 'input',
  children,
  ...props
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const [isFocused, setIsFocused] = useState(false);

  const inputType = showPasswordToggle && type === 'password' 
    ? (showPassword ? 'text' : 'password') 
    : type;

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing.xs,
    width: '100%',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.dark.textSecondary,
  };

  const inputWrapperStyle: React.CSSProperties = {
    position: 'relative',
    display: 'flex',
    alignItems: 'center',
  };

  const inputStyle: React.CSSProperties = {
    width: '100%',
    padding: `${theme.spacing.sm} ${leftIcon ? '40px' : theme.spacing.sm}`,
    paddingRight: (rightIcon || showPasswordToggle) ? '40px' : theme.spacing.sm,
    fontSize: theme.typography.fontSize.sm,
    fontFamily: theme.typography.fontFamily.primary,
    color: theme.colors.dark.textPrimary,
    background: theme.colors.dark.surface,
    border: `2px solid ${error ? theme.colors.errorRed : (isFocused ? theme.colors.twitterBlue : theme.colors.dark.border)}`,
    borderRadius: theme.borderRadius.md,
    outline: 'none',
    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
    ...style,
  };

  const iconStyle: React.CSSProperties = {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    color: theme.colors.dark.textMuted,
    width: '16px',
    height: '16px',
  };

  const leftIconStyle = {
    ...iconStyle,
    left: theme.spacing.sm,
  };

  const rightIconStyle = {
    ...iconStyle,
    right: theme.spacing.sm,
    cursor: showPasswordToggle ? 'pointer' : 'default',
  };

  const errorStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.errorRed,
    marginTop: '4px',
  };

  const searchIconStyle = variant === 'search' && !leftIcon 
    ? { ...leftIconStyle }
    : {};

  const handleFocus = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
    setIsFocused(true);
    props.onFocus?.(e as any);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement | HTMLSelectElement>) => {
    setIsFocused(false);
    props.onBlur?.(e as any);
  };

  const focusStyle = isFocused ? {
    borderColor: theme.colors.twitterBlue,
    boxShadow: `0 0 0 3px rgba(29, 155, 240, 0.1)`,
  } : {};

  return (
    <div style={containerStyle}>
      {label && <label style={labelStyle}>{label}</label>}
      <div style={inputWrapperStyle}>
        {variant === 'search' && !leftIcon && (
          <Search style={searchIconStyle} />
        )}
        {leftIcon && (
          <div style={leftIconStyle}>
            {leftIcon}
          </div>
        )}
        {as === 'select' ? (
          <select
            style={{
              ...inputStyle,
              ...focusStyle,
            }}
            className={className}
            onFocus={handleFocus}
            onBlur={handleBlur}
            {...(props as any)}
          >
            {children}
          </select>
        ) : (
          <input
            type={inputType}
            style={{
              ...inputStyle,
              ...focusStyle,
            }}
            className={className}
            onFocus={handleFocus}
            onBlur={handleBlur}
            {...props}
          />
        )}
        {showPasswordToggle && type === 'password' && (
          <button
            type="button"
            style={rightIconStyle}
            onClick={() => setShowPassword(!showPassword)}
          >
            {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        )}
        {rightIcon && !showPasswordToggle && (
          <div style={rightIconStyle}>
            {rightIcon}
          </div>
        )}
      </div>
      {error && <span style={errorStyle}>{error}</span>}
    </div>
  );
};

interface TextAreaProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const TextArea: React.FC<TextAreaProps> = ({
  label,
  error,
  className = '',
  style = {},
  ...props
}) => {
  const [isFocused, setIsFocused] = useState(false);

  const containerStyle: React.CSSProperties = {
    display: 'flex',
    flexDirection: 'column',
    gap: theme.spacing.xs,
    width: '100%',
  };

  const labelStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.sm,
    fontWeight: theme.typography.fontWeight.medium,
    color: theme.colors.dark.textSecondary,
  };

  const textAreaStyle: React.CSSProperties = {
    width: '100%',
    padding: theme.spacing.sm,
    fontSize: theme.typography.fontSize.sm,
    fontFamily: theme.typography.fontFamily.primary,
    color: theme.colors.dark.textPrimary,
    background: theme.colors.dark.surface,
    border: `2px solid ${error ? theme.colors.errorRed : (isFocused ? theme.colors.twitterBlue : theme.colors.dark.border)}`,
    borderRadius: theme.borderRadius.md,
    outline: 'none',
    resize: 'vertical',
    minHeight: '100px',
    transition: `all ${theme.animation.duration.fast} ${theme.animation.easing.easeInOut}`,
    ...style,
  };

  const errorStyle: React.CSSProperties = {
    fontSize: theme.typography.fontSize.xs,
    color: theme.colors.errorRed,
    marginTop: '4px',
  };

  const handleFocus = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    setIsFocused(true);
    props.onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLTextAreaElement>) => {
    setIsFocused(false);
    props.onBlur?.(e);
  };

  const focusStyle = isFocused ? {
    borderColor: theme.colors.twitterBlue,
    boxShadow: `0 0 0 3px rgba(29, 155, 240, 0.1)`,
  } : {};

  return (
    <div style={containerStyle}>
      {label && <label style={labelStyle}>{label}</label>}
      <textarea
        style={{
          ...textAreaStyle,
          ...focusStyle,
        }}
        className={className}
        onFocus={handleFocus}
        onBlur={handleBlur}
        {...props}
      />
      {error && <span style={errorStyle}>{error}</span>}
    </div>
  );
};