// src/components/SequenceTemplateSelector.tsx
// Component for selecting sequence templates when setting up workflows

import React, { useState, useEffect } from 'react';
import { theme } from '../config/theme';
import { Card } from './ui/Card';
import type { SequenceTemplate, SequenceTemplateListItem } from '../types/sequence';
import { apiClient } from '../utils/apiClient';

interface SequenceTemplateSelectorProps {
    platform: 'linkedin' | 'instagram';
    selectedTemplateId?: string | null;
    onSelect: (templateId: string, template: SequenceTemplate) => void;
    onCreateCustom?: () => void;
}

export const SequenceTemplateSelector: React.FC<SequenceTemplateSelectorProps> = ({
    platform,
    selectedTemplateId,
    onSelect,
    onCreateCustom
}) => {
    const [templates, setTemplates] = useState<SequenceTemplate[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [selectedCategory, setSelectedCategory] = useState<string>('all');

    useEffect(() => {
        fetchTemplates();
    }, [platform]);

    const fetchTemplates = async () => {
        try {
            setLoading(true);
            setError(null);

            const response = await apiClient.getSequenceTemplates({
                platform,
                is_active: true
            });

            setTemplates(response.templates || []);
        } catch (err: any) {
            console.error('Error fetching sequence templates:', err);
            setError(err.message || 'Failed to load templates');
        } finally {
            setLoading(false);
        }
    };

    const categories = [
        { value: 'all', label: 'All Templates' },
        { value: 'connection_request', label: 'Connection Request' },
        { value: 'warm_outreach', label: 'Warm Outreach' },
        { value: 'content_engagement', label: 'Content Engagement' }
    ];

    const filteredTemplates = selectedCategory === 'all'
        ? templates
        : templates.filter(t => t.category === selectedCategory);

    const platformColors = {
        linkedin: '#0A66C2',
        instagram: '#E4405F'
    };

    if (loading) {
        return (
            <div style={{
                padding: theme.spacing.lg,
                textAlign: 'center',
                color: theme.colors.dark.textSecondary
            }}>
                <div style={{ marginBottom: theme.spacing.sm }}>
                    Loading templates...
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div style={{
                padding: theme.spacing.lg,
                textAlign: 'center'
            }}>
                <div style={{
                    color: theme.colors.errorRed,
                    marginBottom: theme.spacing.sm
                }}>
                    {error}
                </div>
                <button
                    onClick={fetchTemplates}
                    style={{
                        padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                        background: theme.colors.twitterBlue,
                        color: theme.colors.dark.textPrimary,
                        border: 'none',
                        borderRadius: theme.borderRadius.md,
                        cursor: 'pointer',
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.medium
                    }}
                >
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div style={{ width: '100%' }}>
            {/* Header */}
            <div style={{ marginBottom: theme.spacing.md }}>
                <h3 style={{
                    fontSize: theme.typography.fontSize.lg,
                    fontWeight: theme.typography.fontWeight.semibold,
                    color: theme.colors.dark.textPrimary,
                    marginBottom: theme.spacing.xs
                }}>
                    Choose a Sequence Template
                </h3>
                <p style={{
                    fontSize: theme.typography.fontSize.sm,
                    color: theme.colors.dark.textSecondary
                }}>
                    Select a pre-built multi-step automation sequence for {platform === 'linkedin' ? 'LinkedIn' : 'Instagram'}
                </p>
            </div>

            {/* Category Filter */}
            <div style={{
                display: 'flex',
                gap: theme.spacing.xs,
                marginBottom: theme.spacing.md,
                flexWrap: 'wrap'
            }}>
                {categories.map(cat => (
                    <button
                        key={cat.value}
                        onClick={() => setSelectedCategory(cat.value)}
                        style={{
                            padding: `${theme.spacing.xs} ${theme.spacing.sm}`,
                            background: selectedCategory === cat.value
                                ? platformColors[platform]
                                : theme.colors.dark.surface,
                            color: selectedCategory === cat.value
                                ? theme.colors.dark.textPrimary
                                : theme.colors.dark.textSecondary,
                            border: `1px solid ${selectedCategory === cat.value
                                ? platformColors[platform]
                                : theme.colors.dark.border}`,
                            borderRadius: theme.borderRadius.full,
                            cursor: 'pointer',
                            fontSize: theme.typography.fontSize.sm,
                            fontWeight: theme.typography.fontWeight.medium,
                            transition: `all ${theme.animation?.duration?.fast || '150ms'}`,
                        }}
                        onMouseEnter={(e) => {
                            if (selectedCategory !== cat.value) {
                                e.currentTarget.style.borderColor = theme.colors.dark.textMuted;
                            }
                        }}
                        onMouseLeave={(e) => {
                            if (selectedCategory !== cat.value) {
                                e.currentTarget.style.borderColor = theme.colors.dark.border;
                            }
                        }}
                    >
                        {cat.label}
                    </button>
                ))}
            </div>

            {/* Templates Grid */}
            <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
                gap: theme.spacing.md,
                marginBottom: theme.spacing.md
            }}>
                {filteredTemplates.map(template => (
                    <TemplateCard
                        key={template.id}
                        template={template}
                        isSelected={template.id === selectedTemplateId}
                        platformColor={platformColors[platform]}
                        onSelect={() => onSelect(template.id, template)}
                    />
                ))}
            </div>

            {/* No templates message */}
            {filteredTemplates.length === 0 && (
                <div style={{
                    padding: theme.spacing.lg,
                    textAlign: 'center',
                    color: theme.colors.dark.textMuted
                }}>
                    No templates found for this category
                </div>
            )}

            {/* Custom Template Option */}
            {onCreateCustom && (
                <Card
                    variant="glass"
                    hover
                    onClick={onCreateCustom}
                    style={{
                        border: `2px dashed ${theme.colors.dark.border}`,
                        padding: theme.spacing.md,
                        textAlign: 'center'
                    }}
                >
                    <div style={{
                        color: theme.colors.twitterBlue,
                        fontSize: theme.typography.fontSize.lg,
                        marginBottom: theme.spacing.xs
                    }}>
                        +
                    </div>
                    <div style={{
                        fontSize: theme.typography.fontSize.sm,
                        fontWeight: theme.typography.fontWeight.medium,
                        color: theme.colors.dark.textPrimary,
                        marginBottom: '4px'
                    }}>
                        Create Custom Template
                    </div>
                    <div style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted
                    }}>
                        Build your own multi-step sequence
                    </div>
                </Card>
            )}
        </div>
    );
};

// Sub-component for individual template cards
interface TemplateCardProps {
    template: SequenceTemplate;
    isSelected: boolean;
    platformColor: string;
    onSelect: () => void;
}

const TemplateCard: React.FC<TemplateCardProps> = ({
    template,
    isSelected,
    platformColor,
    onSelect
}) => {
    const stepsCount = template.steps?.length || 0;
    const completionRate = template.completion_rate || 0;
    const replyRate = template.reply_rate || 0;

    const categoryLabels: Record<string, string> = {
        connection_request: 'Connection Request',
        warm_outreach: 'Warm Outreach',
        content_engagement: 'Content Engagement'
    };

    return (
        <Card
            variant={isSelected ? 'elevated' : 'glass'}
            hover
            onClick={onSelect}
            style={{
                border: isSelected
                    ? `2px solid ${platformColor}`
                    : `1px solid ${theme.colors.dark.border}`,
                position: 'relative',
                overflow: 'hidden'
            }}
        >
            {/* Selected Indicator */}
            {isSelected && (
                <div style={{
                    position: 'absolute',
                    top: theme.spacing.xs,
                    right: theme.spacing.xs,
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    background: platformColor,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'white',
                    fontSize: '12px',
                    fontWeight: theme.typography.fontWeight.bold
                }}>
                    ✓
                </div>
            )}

            {/* Template Header */}
            <div style={{ marginBottom: theme.spacing.sm }}>
                <div style={{
                    display: 'inline-block',
                    padding: '4px 8px',
                    background: `${platformColor}20`,
                    color: platformColor,
                    borderRadius: theme.borderRadius.sm,
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.medium,
                    marginBottom: theme.spacing.xs
                }}>
                    {categoryLabels[template.category] || template.category}
                </div>

                <h4 style={{
                    fontSize: theme.typography.fontSize.base,
                    fontWeight: theme.typography.fontWeight.semibold,
                    color: theme.colors.dark.textPrimary,
                    marginBottom: '4px',
                    lineHeight: theme.typography.lineHeight.snug
                }}>
                    {template.name}
                </h4>

                {template.description && (
                    <p style={{
                        fontSize: theme.typography.fontSize.sm,
                        color: theme.colors.dark.textMuted,
                        lineHeight: theme.typography.lineHeight.normal,
                        marginBottom: theme.spacing.sm
                    }}>
                        {template.description}
                    </p>
                )}
            </div>

            {/* Template Stats */}
            <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: theme.spacing.sm,
                paddingTop: theme.spacing.sm,
                borderTop: `1px solid ${theme.colors.dark.border}`
            }}>
                <div>
                    <div style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted,
                        marginBottom: '2px'
                    }}>
                        Steps
                    </div>
                    <div style={{
                        fontSize: theme.typography.fontSize.base,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: theme.colors.dark.textPrimary
                    }}>
                        {stepsCount}
                    </div>
                </div>

                <div>
                    <div style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted,
                        marginBottom: '2px'
                    }}>
                        Completion
                    </div>
                    <div style={{
                        fontSize: theme.typography.fontSize.base,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: completionRate >= 50 ? theme.colors.successGreen : theme.colors.warningYellow
                    }}>
                        {completionRate.toFixed(0)}%
                    </div>
                </div>

                <div>
                    <div style={{
                        fontSize: theme.typography.fontSize.xs,
                        color: theme.colors.dark.textMuted,
                        marginBottom: '2px'
                    }}>
                        Reply Rate
                    </div>
                    <div style={{
                        fontSize: theme.typography.fontSize.base,
                        fontWeight: theme.typography.fontWeight.semibold,
                        color: replyRate >= 10 ? theme.colors.successGreen : theme.colors.dark.textSecondary
                    }}>
                        {replyRate.toFixed(0)}%
                    </div>
                </div>
            </div>

            {/* Enrollments count */}
            {template.total_enrollments > 0 && (
                <div style={{
                    fontSize: theme.typography.fontSize.xs,
                    color: theme.colors.dark.textMuted,
                    textAlign: 'center'
                }}>
                    {template.total_enrollments.toLocaleString()} {template.total_enrollments === 1 ? 'enrollment' : 'enrollments'}
                </div>
            )}

            {/* Default badge */}
            {template.is_default && (
                <div style={{
                    position: 'absolute',
                    top: 0,
                    left: 0,
                    padding: '4px 12px',
                    background: theme.colors.successGreen,
                    color: 'white',
                    fontSize: theme.typography.fontSize.xs,
                    fontWeight: theme.typography.fontWeight.bold,
                    borderBottomRightRadius: theme.borderRadius.md
                }}>
                    RECOMMENDED
                </div>
            )}
        </Card>
    );
};

export default SequenceTemplateSelector;
