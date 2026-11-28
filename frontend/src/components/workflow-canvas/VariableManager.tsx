// VariableManager.tsx - Workflow variable and expression management
import React, { useState, useEffect } from 'react';
import {
    Variable, Plus, Trash2, Eye, EyeOff, Save, X,
    AlertCircle, Code, Database, Key
} from 'lucide-react';
import { theme } from '../../config/theme';

interface WorkflowVariable {
    id: string;
    key: string;
    value: string;
    type: 'text' | 'number' | 'secret' | 'expression';
    description?: string;
}

interface VariableManagerProps {
    workflowId: string;
    variables: WorkflowVariable[];
    onChange: (variables: WorkflowVariable[]) => void;
    onSave?: () => void;
}

const VariableManager: React.FC<VariableManagerProps> = ({
    workflowId,
    variables,
    onChange,
    onSave
}) => {
    const [localVariables, setLocalVariables] = useState<WorkflowVariable[]>(variables);
    const [editingId, setEditingId] = useState<string | null>(null);
    const [showSecrets, setShowSecrets] = useState<Set<string>>(new Set());
    const [hasChanges, setHasChanges] = useState(false);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        setLocalVariables(variables);
        setHasChanges(false);
    }, [variables]);

    const handleAddVariable = () => {
        const newVar: WorkflowVariable = {
            id: `var-${Date.now()}`,
            key: '',
            value: '',
            type: 'text',
            description: ''
        };
        const updated = [...localVariables, newVar];
        setLocalVariables(updated);
        setEditingId(newVar.id);
        setHasChanges(true);
    };

    const handleUpdateVariable = (id: string, updates: Partial<WorkflowVariable>) => {
        const updated = localVariables.map(v =>
            v.id === id ? { ...v, ...updates } : v
        );
        setLocalVariables(updated);
        setHasChanges(true);
    };

    const handleDeleteVariable = (id: string) => {
        if (window.confirm('Delete this variable? This may break nodes that reference it.')) {
            const updated = localVariables.filter(v => v.id !== id);
            setLocalVariables(updated);
            onChange(updated);
            setHasChanges(true);
        }
    };

    const handleSaveChanges = () => {
        // Validate variables
        const invalidVars = localVariables.filter(v => !v.key.trim());
        if (invalidVars.length > 0) {
            setError('All variables must have a key name');
            return;
        }

        // Check for duplicate keys
        const keys = localVariables.map(v => v.key);
        const duplicates = keys.filter((key, index) => keys.indexOf(key) !== index);
        if (duplicates.length > 0) {
            setError(`Duplicate variable keys: ${duplicates.join(', ')}`);
            return;
        }

        setError(null);
        onChange(localVariables);
        setHasChanges(false);
        setEditingId(null);

        if (onSave) {
            onSave();
        }
    };

    const handleDiscardChanges = () => {
        if (window.confirm('Discard unsaved changes?')) {
            setLocalVariables(variables);
            setHasChanges(false);
            setEditingId(null);
            setError(null);
        }
    };

    const toggleSecretVisibility = (id: string) => {
        const updated = new Set(showSecrets);
        if (updated.has(id)) {
            updated.delete(id);
        } else {
            updated.add(id);
        }
        setShowSecrets(updated);
    };

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'secret': return <Key className="w-4 h-4" />;
            case 'expression': return <Code className="w-4 h-4" />;
            case 'number': return <Database className="w-4 h-4" />;
            default: return <Variable className="w-4 h-4" />;
        }
    };

    return (
        <div
            style={{
                display: 'flex',
                flexDirection: 'column',
                height: '100%',
                background: theme.colors.dark.background
            }}
        >
            {/* Header */}
            <div
                style={{
                    padding: theme.spacing.md,
                    borderBottom: `1px solid ${theme.colors.dark.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between'
                }}
            >
                <div>
                    <h3 style={{
                        fontSize: theme.typography.fontSize.lg,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary,
                        marginBottom: '4px'
                    }}>
                        Workflow Variables
                    </h3>
                    <p style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted
                    }}>
                        Define reusable values and expressions
                    </p>
                </div>
                <button
                    onClick={handleAddVariable}
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: theme.spacing.xs,
                        padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                        background: theme.colors.twitterBlue,
                        color: '#fff',
                        border: 'none',
                        borderRadius: theme.borderRadius.md,
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.medium,
                        cursor: 'pointer',
                        transition: 'all 150ms'
                    }}
                    onMouseEnter={(e) => {
                        e.currentTarget.style.background = '#1a8cd8';
                    }}
                    onMouseLeave={(e) => {
                        e.currentTarget.style.background = theme.colors.twitterBlue;
                    }}
                >
                    <Plus className="w-4 h-4" />
                    Add Variable
                </button>
            </div>

            {/* Error Message */}
            {error && (
                <div
                    style={{
                        padding: theme.spacing.sm,
                        background: `${theme.colors.errorRed}20`,
                        borderBottom: `1px solid ${theme.colors.errorRed}`,
                        display: 'flex',
                        alignItems: 'center',
                        gap: theme.spacing.xs
                    }}
                >
                    <AlertCircle className="w-4 h-4" style={{ color: theme.colors.errorRed }} />
                    <span style={{
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.dark.textPrimary
                    }}>
                        {error}
                    </span>
                </div>
            )}

            {/* Variables List */}
            <div
                style={{
                    flex: 1,
                    overflowY: 'auto',
                    padding: theme.spacing.md
                }}
            >
                {localVariables.length === 0 ? (
                    <div
                        style={{
                            textAlign: 'center',
                            padding: theme.spacing.xl,
                            color: theme.colors.dark.textMuted
                        }}
                    >
                        <Variable className="w-12 h-12 mx-auto mb-3 opacity-50" />
                        <p style={{ fontSize: theme.typography.fontSize.sm }}>
                            No variables defined yet
                        </p>
                        <p style={{ fontSize: theme.typography.fontSize.xs, marginTop: '8px' }}>
                            Click "Add Variable" to create your first variable
                        </p>
                    </div>
                ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: theme.spacing.sm }}>
                        {localVariables.map((variable) => (
                            <div
                                key={variable.id}
                                style={{
                                    padding: theme.spacing.sm,
                                    background: theme.colors.dark.surface,
                                    border: `1px solid ${editingId === variable.id ? theme.colors.twitterBlue : theme.colors.dark.border}`,
                                    borderRadius: theme.borderRadius.md,
                                    transition: 'all 150ms'
                                }}
                            >
                                <div style={{ display: 'flex', alignItems: 'flex-start', gap: theme.spacing.sm }}>
                                    {/* Type Icon */}
                                    <div style={{
                                        padding: theme.spacing.xs,
                                        background: theme.colors.dark.background,
                                        borderRadius: theme.borderRadius.sm,
                                        color: theme.colors.dark.textMuted,
                                        marginTop: '4px'
                                    }}>
                                        {getTypeIcon(variable.type)}
                                    </div>

                                    {/* Variable Details */}
                                    <div style={{ flex: 1 }}>
                                        {/* Key Name */}
                                        <div style={{ marginBottom: theme.spacing.xs }}>
                                            <label style={{
                                                fontSize: theme.typography.fontSize.xs,
                                                color: theme.colors.dark.textMuted,
                                                marginBottom: '4px',
                                                display: 'block'
                                            }}>
                                                Variable Key
                                            </label>
                                            <input
                                                type="text"
                                                value={variable.key}
                                                onChange={(e) => handleUpdateVariable(variable.id, { key: e.target.value })}
                                                onFocus={() => setEditingId(variable.id)}
                                                placeholder="e.g., apiKey, maxLeads, webhookUrl"
                                                style={{
                                                    width: '100%',
                                                    padding: theme.spacing.xs,
                                                    background: theme.colors.dark.background,
                                                    border: `1px solid ${theme.colors.dark.border}`,
                                                    borderRadius: theme.borderRadius.sm,
                                                    color: theme.colors.dark.textPrimary,
                                                    fontSize: theme.typography.fontSize.sm,
                                                    fontFamily: 'monospace'
                                                }}
                                            />
                                        </div>

                                        {/* Type Selector */}
                                        <div style={{ marginBottom: theme.spacing.xs }}>
                                            <label style={{
                                                fontSize: theme.typography.fontSize.xs,
                                                color: theme.colors.dark.textMuted,
                                                marginBottom: '4px',
                                                display: 'block'
                                            }}>
                                                Type
                                            </label>
                                            <select
                                                value={variable.type}
                                                onChange={(e) => handleUpdateVariable(variable.id, {
                                                    type: e.target.value as WorkflowVariable['type']
                                                })}
                                                style={{
                                                    width: '100%',
                                                    padding: theme.spacing.xs,
                                                    background: theme.colors.dark.background,
                                                    border: `1px solid ${theme.colors.dark.border}`,
                                                    borderRadius: theme.borderRadius.sm,
                                                    color: theme.colors.dark.textPrimary,
                                                    fontSize: theme.typography.fontSize.sm
                                                }}
                                            >
                                                <option value="text">Text</option>
                                                <option value="number">Number</option>
                                                <option value="secret">Secret</option>
                                                <option value="expression">Expression</option>
                                            </select>
                                        </div>

                                        {/* Value Input */}
                                        <div style={{ marginBottom: theme.spacing.xs }}>
                                            <label style={{
                                                fontSize: theme.typography.fontSize.xs,
                                                color: theme.colors.dark.textMuted,
                                                marginBottom: '4px',
                                                display: 'block'
                                            }}>
                                                Value
                                            </label>
                                            <div style={{ position: 'relative' }}>
                                                <input
                                                    type={variable.type === 'secret' && !showSecrets.has(variable.id) ? 'password' : 'text'}
                                                    value={variable.value}
                                                    onChange={(e) => handleUpdateVariable(variable.id, { value: e.target.value })}
                                                    onFocus={() => setEditingId(variable.id)}
                                                    placeholder={
                                                        variable.type === 'expression'
                                                            ? '{{ $json.field }}'
                                                            : variable.type === 'secret'
                                                            ? '••••••••'
                                                            : 'Enter value...'
                                                    }
                                                    style={{
                                                        width: '100%',
                                                        padding: theme.spacing.xs,
                                                        paddingRight: variable.type === 'secret' ? '36px' : theme.spacing.xs,
                                                        background: theme.colors.dark.background,
                                                        border: `1px solid ${theme.colors.dark.border}`,
                                                        borderRadius: theme.borderRadius.sm,
                                                        color: theme.colors.dark.textPrimary,
                                                        fontSize: theme.typography.fontSize.sm,
                                                        fontFamily: variable.type === 'expression' ? 'monospace' : 'inherit'
                                                    }}
                                                />
                                                {variable.type === 'secret' && (
                                                    <button
                                                        onClick={() => toggleSecretVisibility(variable.id)}
                                                        style={{
                                                            position: 'absolute',
                                                            right: '8px',
                                                            top: '50%',
                                                            transform: 'translateY(-50%)',
                                                            background: 'transparent',
                                                            border: 'none',
                                                            color: theme.colors.dark.textMuted,
                                                            cursor: 'pointer',
                                                            padding: '4px'
                                                        }}
                                                    >
                                                        {showSecrets.has(variable.id) ? (
                                                            <EyeOff className="w-4 h-4" />
                                                        ) : (
                                                            <Eye className="w-4 h-4" />
                                                        )}
                                                    </button>
                                                )}
                                            </div>
                                        </div>

                                        {/* Description */}
                                        <div>
                                            <label style={{
                                                fontSize: theme.typography.fontSize.xs,
                                                color: theme.colors.dark.textMuted,
                                                marginBottom: '4px',
                                                display: 'block'
                                            }}>
                                                Description (optional)
                                            </label>
                                            <input
                                                type="text"
                                                value={variable.description || ''}
                                                onChange={(e) => handleUpdateVariable(variable.id, { description: e.target.value })}
                                                onFocus={() => setEditingId(variable.id)}
                                                placeholder="What is this variable for?"
                                                style={{
                                                    width: '100%',
                                                    padding: theme.spacing.xs,
                                                    background: theme.colors.dark.background,
                                                    border: `1px solid ${theme.colors.dark.border}`,
                                                    borderRadius: theme.borderRadius.sm,
                                                    color: theme.colors.dark.textPrimary,
                                                    fontSize: theme.typography.fontSize.sm
                                                }}
                                            />
                                        </div>
                                    </div>

                                    {/* Delete Button */}
                                    <button
                                        onClick={() => handleDeleteVariable(variable.id)}
                                        style={{
                                            padding: theme.spacing.xs,
                                            background: 'transparent',
                                            border: 'none',
                                            color: theme.colors.dark.textMuted,
                                            cursor: 'pointer',
                                            marginTop: '4px'
                                        }}
                                        onMouseEnter={(e) => {
                                            e.currentTarget.style.color = theme.colors.errorRed;
                                        }}
                                        onMouseLeave={(e) => {
                                            e.currentTarget.style.color = theme.colors.dark.textMuted;
                                        }}
                                    >
                                        <Trash2 className="w-4 h-4" />
                                    </button>
                                </div>

                                {/* Reference Hint */}
                                {variable.key && (
                                    <div
                                        style={{
                                            marginTop: theme.spacing.xs,
                                            padding: theme.spacing.xs,
                                            background: `${theme.colors.twitterBlue}15`,
                                            borderRadius: theme.borderRadius.sm,
                                            fontSize: theme.typography.fontSize.xs,
                                            color: theme.colors.dark.textMuted,
                                            fontFamily: 'monospace'
                                        }}
                                    >
                                        Reference: <span style={{ color: theme.colors.twitterBlue }}>
                                            {'{{ $var.' + variable.key + ' }}'}
                                        </span>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Save Actions */}
            {hasChanges && (
                <div
                    style={{
                        padding: theme.spacing.md,
                        borderTop: `1px solid ${theme.colors.dark.border}`,
                        background: theme.colors.dark.surface,
                        display: 'flex',
                        gap: theme.spacing.sm
                    }}
                >
                    <button
                        onClick={handleSaveChanges}
                        style={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: theme.spacing.xs,
                            padding: theme.spacing.sm,
                            background: theme.colors.successGreen,
                            color: '#fff',
                            border: 'none',
                            borderRadius: theme.borderRadius.md,
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            cursor: 'pointer'
                        }}
                    >
                        <Save className="w-4 h-4" />
                        Save Variables
                    </button>
                    <button
                        onClick={handleDiscardChanges}
                        style={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: theme.spacing.xs,
                            padding: theme.spacing.sm,
                            background: 'transparent',
                            color: theme.colors.dark.textMuted,
                            border: `1px solid ${theme.colors.dark.border}`,
                            borderRadius: theme.borderRadius.md,
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            cursor: 'pointer'
                        }}
                    >
                        <X className="w-4 h-4" />
                        Discard
                    </button>
                </div>
            )}
        </div>
    );
};

export default VariableManager;
export type { WorkflowVariable };
