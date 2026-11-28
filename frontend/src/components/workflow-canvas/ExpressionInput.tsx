// ExpressionInput.tsx - Input field with variable/expression support
import React, { useState, useRef, useEffect } from 'react';
import { Code, Variable, ChevronDown, Check } from 'lucide-react';
import { theme } from '../../config/theme';
import type { WorkflowVariable } from './VariableManager';

interface ExpressionInputProps {
    value: string;
    onChange: (value: string) => void;
    placeholder?: string;
    type?: 'text' | 'number' | 'textarea';
    variables?: WorkflowVariable[];
    allowExpressions?: boolean;
    label?: string;
    description?: string;
}

const ExpressionInput: React.FC<ExpressionInputProps> = ({
    value,
    onChange,
    placeholder = 'Enter value...',
    type = 'text',
    variables = [],
    allowExpressions = true,
    label,
    description
}) => {
    const [showVariableMenu, setShowVariableMenu] = useState(false);
    const [cursorPosition, setCursorPosition] = useState(0);
    const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const isExpression = value.includes('{{') || value.includes('$');

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
                setShowVariableMenu(false);
            }
        };

        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleInsertVariable = (varKey: string) => {
        const expression = `{{ $var.${varKey} }}`;
        const beforeCursor = value.substring(0, cursorPosition);
        const afterCursor = value.substring(cursorPosition);
        const newValue = beforeCursor + expression + afterCursor;

        onChange(newValue);
        setShowVariableMenu(false);

        // Focus input and set cursor after inserted variable
        setTimeout(() => {
            if (inputRef.current) {
                const newCursorPos = beforeCursor.length + expression.length;
                inputRef.current.focus();
                inputRef.current.setSelectionRange(newCursorPos, newCursorPos);
            }
        }, 0);
    };

    const handleInsertExpression = (expr: string) => {
        const beforeCursor = value.substring(0, cursorPosition);
        const afterCursor = value.substring(cursorPosition);
        const newValue = beforeCursor + expr + afterCursor;

        onChange(newValue);
        setShowVariableMenu(false);

        setTimeout(() => {
            if (inputRef.current) {
                const newCursorPos = beforeCursor.length + expr.length;
                inputRef.current.focus();
                inputRef.current.setSelectionRange(newCursorPos, newCursorPos);
            }
        }, 0);
    };

    const handleKeyDown = (e: React.KeyboardEvent) => {
        // Track cursor position
        if (inputRef.current) {
            setCursorPosition(inputRef.current.selectionStart || 0);
        }

        // Open variable menu with Ctrl+Space
        if (e.key === ' ' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            setShowVariableMenu(true);
        }
    };

    const handleClick = () => {
        if (inputRef.current) {
            setCursorPosition(inputRef.current.selectionStart || 0);
        }
    };

    const commonExpressions = [
        { label: 'Current Date', value: '{{ $now() }}' },
        { label: 'Current Timestamp', value: '{{ $timestamp() }}' },
        { label: 'Random Number', value: '{{ $randomInt(1, 100) }}' },
        { label: 'Random String', value: '{{ $randomString(10) }}' },
    ];

    const InputComponent = type === 'textarea' ? 'textarea' : 'input';

    return (
        <div style={{ marginBottom: theme.spacing.sm }}>
            {/* Label */}
            {label && (
                <label style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: theme.colors.dark.textPrimary,
                    marginBottom: '4px',
                    display: 'block',
                    fontWeight: theme.typography.fontWeight.medium
                }}>
                    {label}
                </label>
            )}

            {/* Description */}
            {description && (
                <p style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.dark.textMuted,
                    marginBottom: theme.spacing.xs
                }}>
                    {description}
                </p>
            )}

            {/* Input Container */}
            <div style={{ position: 'relative' }}>
                {/* Input Field */}
                <InputComponent
                    ref={inputRef as any}
                    type={type === 'textarea' ? undefined : type}
                    value={value}
                    onChange={(e) => onChange(e.target.value)}
                    onKeyDown={handleKeyDown}
                    onClick={handleClick}
                    placeholder={placeholder}
                    rows={type === 'textarea' ? 4 : undefined}
                    style={{
                        width: '100%',
                        padding: `${theme.spacing.xs} ${allowExpressions ? '80px' : theme.spacing.xs} ${theme.spacing.xs} ${theme.spacing.xs}`,
                        background: theme.colors.dark.background,
                        border: `1px solid ${isExpression ? theme.colors.purple : theme.colors.dark.border}`,
                        borderRadius: theme.borderRadius.md,
                        color: theme.colors.dark.textPrimary,
                        fontSize: theme.typography.fontSize.sm,
                        fontFamily: isExpression ? 'monospace' : 'inherit',
                        resize: type === 'textarea' ? 'vertical' : undefined,
                        minHeight: type === 'textarea' ? '80px' : undefined
                    }}
                />

                {/* Variable/Expression Buttons */}
                {allowExpressions && (
                    <div
                        style={{
                            position: 'absolute',
                            right: '8px',
                            top: type === 'textarea' ? '8px' : '50%',
                            transform: type === 'textarea' ? 'none' : 'translateY(-50%)',
                            display: 'flex',
                            gap: '4px'
                        }}
                    >
                        {/* Variable Menu Button */}
                        {variables.length > 0 && (
                            <button
                                onClick={() => setShowVariableMenu(!showVariableMenu)}
                                title="Insert variable (Ctrl+Space)"
                                style={{
                                    padding: '4px 8px',
                                    background: showVariableMenu ? theme.colors.twitterBlue : theme.colors.dark.surface,
                                    border: `1px solid ${theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.sm,
                                    color: showVariableMenu ? '#fff' : theme.colors.dark.textMuted,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    fontSize: theme.typography.fontSize.xs,
                                    transition: 'all 150ms'
                                }}
                                onMouseEnter={(e) => {
                                    if (!showVariableMenu) {
                                        e.currentTarget.style.background = theme.colors.dark.border;
                                    }
                                }}
                                onMouseLeave={(e) => {
                                    if (!showVariableMenu) {
                                        e.currentTarget.style.background = theme.colors.dark.surface;
                                    }
                                }}
                            >
                                <Variable className="w-3 h-3" />
                                {isExpression && <Check className="w-3 h-3" />}
                            </button>
                        )}

                        {/* Expression Indicator */}
                        {isExpression && (
                            <div
                                style={{
                                    padding: '4px 8px',
                                    background: `${theme.colors.purple}20`,
                                    border: `1px solid ${theme.colors.purple}`,
                                    borderRadius: theme.borderRadius.sm,
                                    color: theme.colors.purple,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    fontSize: theme.typography.fontSize.xs
                                }}
                            >
                                <Code className="w-3 h-3" />
                                <span>Expr</span>
                            </div>
                        )}
                    </div>
                )}

                {/* Variable/Expression Menu */}
                {showVariableMenu && (
                    <div
                        ref={menuRef}
                        style={{
                            position: 'absolute',
                            top: '100%',
                            right: 0,
                            marginTop: '4px',
                            width: '280px',
                            maxHeight: '300px',
                            overflowY: 'auto',
                            background: theme.colors.dark.surface,
                            border: `1px solid ${theme.colors.dark.border}`,
                            borderRadius: theme.borderRadius.md,
                            boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
                            zIndex: 1000
                        }}
                    >
                        {/* Workflow Variables Section */}
                        {variables.length > 0 && (
                            <div style={{ padding: theme.spacing.xs }}>
                                <div style={{
                                    fontSize: theme.typography.fontSize.xs,
                                    color: theme.colors.dark.textMuted,
                                    padding: theme.spacing.xs,
                                    fontWeight: theme.typography.fontWeight.semibold,
                                    textTransform: 'uppercase',
                                    letterSpacing: '0.5px'
                                }}>
                                    Workflow Variables
                                </div>
                                {variables.map((variable) => (
                                    <button
                                        key={variable.id}
                                        onClick={() => handleInsertVariable(variable.key)}
                                        style={{
                                            width: '100%',
                                            padding: theme.spacing.xs,
                                            background: 'transparent',
                                            border: 'none',
                                            borderRadius: theme.borderRadius.sm,
                                            color: theme.colors.dark.textPrimary,
                                            cursor: 'pointer',
                                            textAlign: 'left',
                                            transition: 'all 150ms'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.background = theme.colors.dark.background;
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.background = 'transparent';
                                        }}
                                    >
                                        <div style={{
                                            fontSize: theme.typography.fontSize.sm,
                                            fontWeight: theme.typography.fontWeight.medium,
                                            marginBottom: '2px',
                                            fontFamily: 'monospace'
                                        }}>
                                            {variable.key}
                                        </div>
                                        {variable.description && (
                                            <div style={{
                                                fontSize: theme.typography.fontSize.xs,
                                                color: theme.colors.dark.textMuted
                                            }}>
                                                {variable.description}
                                            </div>
                                        )}
                                        <div style={{
                                            fontSize: theme.typography.fontSize.xs,
                                            color: theme.colors.dark.textMuted,
                                            marginTop: '2px',
                                            fontFamily: 'monospace'
                                        }}>
                                            {variable.type === 'secret' ? '••••••' : variable.value || 'No value'}
                                        </div>
                                    </button>
                                ))}
                            </div>
                        )}

                        {/* Common Expressions Section */}
                        {variables.length > 0 && (
                            <div style={{
                                borderTop: `1px solid ${theme.colors.dark.border}`,
                                marginTop: theme.spacing.xs
                            }} />
                        )}
                        <div style={{ padding: theme.spacing.xs }}>
                            <div style={{
                                fontSize: theme.typography.fontSize.xs,
                                color: theme.colors.dark.textMuted,
                                padding: theme.spacing.xs,
                                fontWeight: theme.typography.fontWeight.semibold,
                                textTransform: 'uppercase',
                                letterSpacing: '0.5px'
                            }}>
                                Common Expressions
                            </div>
                            {commonExpressions.map((expr, index) => (
                                <button
                                    key={index}
                                    onClick={() => handleInsertExpression(expr.value)}
                                    style={{
                                        width: '100%',
                                        padding: theme.spacing.xs,
                                        background: 'transparent',
                                        border: 'none',
                                        borderRadius: theme.borderRadius.sm,
                                        color: theme.colors.dark.textPrimary,
                                        cursor: 'pointer',
                                        textAlign: 'left',
                                        transition: 'all 150ms'
                                    }}
                                    onMouseEnter={(e) => {
                                        e.currentTarget.style.background = theme.colors.dark.background;
                                    }}
                                    onMouseLeave={(e) => {
                                        e.currentTarget.style.background = 'transparent';
                                    }}
                                >
                                    <div style={{
                                        fontSize: theme.typography.fontSize.sm,
                                        fontWeight: theme.typography.fontWeight.medium,
                                        marginBottom: '2px'
                                    }}>
                                        {expr.label}
                                    </div>
                                    <div style={{
                                        fontSize: theme.typography.fontSize.xs,
                                        color: theme.colors.dark.textMuted,
                                        fontFamily: 'monospace'
                                    }}>
                                        {expr.value}
                                    </div>
                                </button>
                            ))}
                        </div>

                        {/* Keyboard Hint */}
                        <div style={{
                            borderTop: `1px solid ${theme.colors.dark.border}`,
                            padding: theme.spacing.xs,
                            fontSize: theme.typography.fontSize.xs,
                            color: theme.colors.dark.textMuted,
                            textAlign: 'center'
                        }}>
                            Press Ctrl+Space to open this menu
                        </div>
                    </div>
                )}
            </div>

            {/* Expression Hint */}
            {isExpression && (
                <div style={{
                    marginTop: '4px',
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.purple,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px'
                }}>
                    <Code className="w-3 h-3" />
                    <span>This field will be evaluated at runtime</span>
                </div>
            )}
        </div>
    );
};

export default ExpressionInput;
