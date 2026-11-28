// src/api/routes/sequences.js - Sequence Engine API Routes

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { authMiddleware } from '../middleware/auth.js';
import { sequenceExecutor } from '../../services/sequences/sequenceExecutor.js';
import { sequenceEnroller } from '../../services/sequences/sequenceEnroller.js';

const router = express.Router();

// ============================================================================
// SEQUENCE TEMPLATES ENDPOINTS
// ============================================================================

/**
 * GET /api/sequences/templates
 * List all available sequence templates
 */
router.get('/templates', authMiddleware, async (req, res) => {
    try {
        const { platform, category, is_active } = req.query;

        console.log(`[Sequences API] Fetching templates for user ${req.user.id}`);

        let query = supabase
            .from('sequence_templates')
            .select('*')
            .order('created_at', { ascending: false });

        // Apply filters
        if (platform) {
            query = query.eq('platform', platform);
        }
        if (category) {
            query = query.eq('category', category);
        }
        if (is_active !== undefined) {
            query = query.eq('is_active', is_active === 'true');
        }

        const { data: templates, error } = await query;

        if (error) {
            console.error('[Sequences API] Error fetching templates:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Sequences API] Found ${templates.length} templates`);

        res.json({
            templates,
            total: templates.length
        });

    } catch (error) {
        console.error('[Sequences API] Unexpected error fetching templates:', error);
        res.status(500).json({ error: 'Failed to fetch templates' });
    }
});

/**
 * GET /api/sequences/templates/:id
 * Get detailed information about a specific template
 */
router.get('/templates/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        const { data: template, error } = await supabase
            .from('sequence_templates')
            .select('*')
            .eq('id', id)
            .single();

        if (error || !template) {
            return res.status(404).json({ error: 'Template not found' });
        }

        res.json(template);

    } catch (error) {
        console.error('[Sequences API] Error fetching template:', error);
        res.status(500).json({ error: 'Failed to fetch template' });
    }
});

/**
 * POST /api/sequences/templates
 * Create a new sequence template (admin or user custom templates)
 */
router.post('/templates', authMiddleware, async (req, res) => {
    try {
        const { name, description, platform, category, steps, estimated_duration_days } = req.body;

        // Validate required fields
        if (!name || !platform || !category || !steps) {
            return res.status(400).json({ error: 'Missing required fields: name, platform, category, steps' });
        }

        // Validate steps is an array
        if (!Array.isArray(steps) || steps.length === 0) {
            return res.status(400).json({ error: 'Steps must be a non-empty array' });
        }

        const { data: template, error } = await supabase
            .from('sequence_templates')
            .insert({
                name,
                description,
                platform,
                category,
                steps,
                estimated_duration_days,
                created_by: req.user.id,
                is_active: true
            })
            .select()
            .single();

        if (error) {
            console.error('[Sequences API] Error creating template:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Sequences API] Created template ${template.id}: ${name}`);

        res.status(201).json(template);

    } catch (error) {
        console.error('[Sequences API] Unexpected error creating template:', error);
        res.status(500).json({ error: 'Failed to create template' });
    }
});

/**
 * PATCH /api/sequences/templates/:id
 * Update a sequence template
 */
router.patch('/templates/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;
        const { name, description, steps, is_active, estimated_duration_days } = req.body;

        // Verify ownership or admin
        const { data: template, error: fetchError } = await supabase
            .from('sequence_templates')
            .select('created_by')
            .eq('id', id)
            .single();

        if (fetchError || !template) {
            return res.status(404).json({ error: 'Template not found' });
        }

        // Only allow creator or admin to update
        if (template.created_by !== req.user.id && !req.user.is_admin) {
            return res.status(403).json({ error: 'Not authorized to update this template' });
        }

        const updates = {
            updated_at: new Date().toISOString()
        };

        if (name !== undefined) updates.name = name;
        if (description !== undefined) updates.description = description;
        if (steps !== undefined) updates.steps = steps;
        if (is_active !== undefined) updates.is_active = is_active;
        if (estimated_duration_days !== undefined) updates.estimated_duration_days = estimated_duration_days;

        const { data: updated, error } = await supabase
            .from('sequence_templates')
            .update(updates)
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('[Sequences API] Error updating template:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Sequences API] Updated template ${id}`);

        res.json(updated);

    } catch (error) {
        console.error('[Sequences API] Unexpected error updating template:', error);
        res.status(500).json({ error: 'Failed to update template' });
    }
});

// ============================================================================
// SEQUENCE ENROLLMENTS ENDPOINTS
// ============================================================================

/**
 * GET /api/sequences/enrollments
 * List enrollments with optional filters
 */
router.get('/enrollments', authMiddleware, async (req, res) => {
    try {
        const { workflow_id, status, limit = 50, offset = 0 } = req.query;

        console.log(`[Sequences API] Fetching enrollments for user ${req.user.id}`);

        // Build query with workflow ownership check
        let query = supabase
            .from('sequence_enrollments')
            .select(`
                *,
                sequence_templates (
                    id,
                    name,
                    platform
                ),
                workflows!inner (
                    id,
                    name,
                    user_id
                )
            `)
            .eq('workflows.user_id', req.user.id)
            .order('created_at', { ascending: false })
            .range(parseInt(offset), parseInt(offset) + parseInt(limit) - 1);

        // Apply filters
        if (workflow_id) {
            query = query.eq('workflow_id', workflow_id);
        }
        if (status) {
            query = query.eq('status', status);
        }

        const { data: enrollments, error } = await query;

        if (error) {
            console.error('[Sequences API] Error fetching enrollments:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Sequences API] Found ${enrollments.length} enrollments`);

        res.json({
            enrollments,
            total: enrollments.length,
            limit: parseInt(limit),
            offset: parseInt(offset)
        });

    } catch (error) {
        console.error('[Sequences API] Unexpected error fetching enrollments:', error);
        res.status(500).json({ error: 'Failed to fetch enrollments' });
    }
});

/**
 * GET /api/sequences/enrollments/stats
 * Get aggregated statistics for enrollments
 */
router.get('/enrollments/stats', authMiddleware, async (req, res) => {
    try {
        const { workflow_id } = req.query;

        if (!workflow_id) {
            return res.status(400).json({ error: 'workflow_id is required' });
        }

        // Verify workflow ownership
        const { data: workflow, error: workflowError } = await supabase
            .from('workflows')
            .select('id, user_id')
            .eq('id', workflow_id)
            .eq('user_id', req.user.id)
            .single();

        if (workflowError || !workflow) {
            return res.status(404).json({ error: 'Workflow not found' });
        }

        // Get status breakdown
        const { data: enrollments, error } = await supabase
            .from('sequence_enrollments')
            .select('status, created_at, completed_at')
            .eq('workflow_id', workflow_id);

        if (error) {
            console.error('[Sequences API] Error fetching enrollment stats:', error);
            return res.status(500).json({ error: error.message });
        }

        // Calculate statistics
        const stats = {
            total: enrollments.length,
            active: enrollments.filter(e => e.status === 'active').length,
            paused: enrollments.filter(e => e.status === 'paused').length,
            completed: enrollments.filter(e => e.status === 'completed').length,
            replied: enrollments.filter(e => e.status === 'replied').length,
            failed: enrollments.filter(e => e.status === 'failed').length,
            rate_limited: enrollments.filter(e => e.status === 'rate_limited').length,
        };

        // Calculate rates
        const finishedEnrollments = enrollments.filter(e => ['completed', 'replied'].includes(e.status));
        stats.completion_rate = stats.total > 0 ? (finishedEnrollments.length / stats.total * 100).toFixed(2) : 0;
        stats.reply_rate = stats.total > 0 ? (stats.replied / stats.total * 100).toFixed(2) : 0;

        // Calculate average time to completion
        const completedWithTime = finishedEnrollments.filter(e => e.completed_at && e.created_at);
        if (completedWithTime.length > 0) {
            const avgMs = completedWithTime.reduce((sum, e) => {
                return sum + (new Date(e.completed_at) - new Date(e.created_at));
            }, 0) / completedWithTime.length;
            stats.avg_completion_days = (avgMs / (1000 * 60 * 60 * 24)).toFixed(1);
        } else {
            stats.avg_completion_days = null;
        }

        res.json(stats);

    } catch (error) {
        console.error('[Sequences API] Unexpected error calculating stats:', error);
        res.status(500).json({ error: 'Failed to calculate statistics' });
    }
});

/**
 * GET /api/sequences/enrollments/:id
 * Get detailed enrollment information with execution history
 */
router.get('/enrollments/:id', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Get enrollment with ownership check
        const { data: enrollment, error: enrollmentError } = await supabase
            .from('sequence_enrollments')
            .select(`
                *,
                sequence_templates (
                    id,
                    name,
                    steps,
                    platform
                ),
                workflows!inner (
                    id,
                    name,
                    user_id
                )
            `)
            .eq('id', id)
            .eq('workflows.user_id', req.user.id)
            .single();

        if (enrollmentError || !enrollment) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        // Get execution history
        const { data: executions, error: executionsError } = await supabase
            .from('sequence_step_executions')
            .select('*')
            .eq('enrollment_id', id)
            .order('created_at', { ascending: true });

        if (executionsError) {
            console.error('[Sequences API] Error fetching executions:', executionsError);
        }

        res.json({
            ...enrollment,
            executions: executions || []
        });

    } catch (error) {
        console.error('[Sequences API] Unexpected error fetching enrollment:', error);
        res.status(500).json({ error: 'Failed to fetch enrollment' });
    }
});

/**
 * POST /api/sequences/enrollments/:id/pause
 * Pause an active enrollment
 */
router.post('/enrollments/:id/pause', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: enrollment, error: fetchError } = await supabase
            .from('sequence_enrollments')
            .select(`
                id,
                status,
                workflows!inner (user_id)
            `)
            .eq('id', id)
            .eq('workflows.user_id', req.user.id)
            .single();

        if (fetchError || !enrollment) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        if (enrollment.status !== 'active') {
            return res.status(400).json({ error: `Cannot pause enrollment with status: ${enrollment.status}` });
        }

        const { data: updated, error } = await supabase
            .from('sequence_enrollments')
            .update({
                status: 'paused',
                last_activity_at: new Date().toISOString()
            })
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('[Sequences API] Error pausing enrollment:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Sequences API] Paused enrollment ${id}`);

        res.json({ message: 'Enrollment paused', enrollment: updated });

    } catch (error) {
        console.error('[Sequences API] Unexpected error pausing enrollment:', error);
        res.status(500).json({ error: 'Failed to pause enrollment' });
    }
});

/**
 * POST /api/sequences/enrollments/:id/resume
 * Resume a paused enrollment
 */
router.post('/enrollments/:id/resume', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: enrollment, error: fetchError } = await supabase
            .from('sequence_enrollments')
            .select(`
                id,
                status,
                workflows!inner (user_id)
            `)
            .eq('id', id)
            .eq('workflows.user_id', req.user.id)
            .single();

        if (fetchError || !enrollment) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        if (enrollment.status !== 'paused') {
            return res.status(400).json({ error: `Cannot resume enrollment with status: ${enrollment.status}` });
        }

        const { data: updated, error } = await supabase
            .from('sequence_enrollments')
            .update({
                status: 'active',
                next_action_at: new Date().toISOString(), // Execute immediately
                last_activity_at: new Date().toISOString()
            })
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('[Sequences API] Error resuming enrollment:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Sequences API] Resumed enrollment ${id}`);

        res.json({ message: 'Enrollment resumed', enrollment: updated });

    } catch (error) {
        console.error('[Sequences API] Unexpected error resuming enrollment:', error);
        res.status(500).json({ error: 'Failed to resume enrollment' });
    }
});

/**
 * POST /api/sequences/enrollments/:id/cancel
 * Cancel (stop) an enrollment
 */
router.post('/enrollments/:id/cancel', authMiddleware, async (req, res) => {
    try {
        const { id } = req.params;

        // Verify ownership
        const { data: enrollment, error: fetchError } = await supabase
            .from('sequence_enrollments')
            .select(`
                id,
                status,
                workflows!inner (user_id)
            `)
            .eq('id', id)
            .eq('workflows.user_id', req.user.id)
            .single();

        if (fetchError || !enrollment) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        if (['completed', 'replied', 'failed'].includes(enrollment.status)) {
            return res.status(400).json({ error: `Enrollment is already ${enrollment.status}` });
        }

        const { data: updated, error } = await supabase
            .from('sequence_enrollments')
            .update({
                status: 'failed',
                completed_at: new Date().toISOString(),
                last_activity_at: new Date().toISOString(),
                last_error_message: 'Manually cancelled by user'
            })
            .eq('id', id)
            .select()
            .single();

        if (error) {
            console.error('[Sequences API] Error cancelling enrollment:', error);
            return res.status(500).json({ error: error.message });
        }

        console.log(`[Sequences API] Cancelled enrollment ${id}`);

        res.json({ message: 'Enrollment cancelled', enrollment: updated });

    } catch (error) {
        console.error('[Sequences API] Unexpected error cancelling enrollment:', error);
        res.status(500).json({ error: 'Failed to cancel enrollment' });
    }
});

// ============================================================================
// STEP EXECUTIONS ENDPOINTS
// ============================================================================

/**
 * GET /api/sequences/executions
 * Get step execution history for an enrollment
 */
router.get('/executions', authMiddleware, async (req, res) => {
    try {
        const { enrollment_id } = req.query;

        if (!enrollment_id) {
            return res.status(400).json({ error: 'enrollment_id is required' });
        }

        // Verify ownership through enrollment
        const { data: enrollment, error: enrollmentError } = await supabase
            .from('sequence_enrollments')
            .select(`
                id,
                workflows!inner (user_id)
            `)
            .eq('id', enrollment_id)
            .eq('workflows.user_id', req.user.id)
            .single();

        if (enrollmentError || !enrollment) {
            return res.status(404).json({ error: 'Enrollment not found' });
        }

        // Get executions
        const { data: executions, error } = await supabase
            .from('sequence_step_executions')
            .select('*')
            .eq('enrollment_id', enrollment_id)
            .order('created_at', { ascending: true });

        if (error) {
            console.error('[Sequences API] Error fetching executions:', error);
            return res.status(500).json({ error: error.message });
        }

        res.json({
            executions,
            total: executions.length
        });

    } catch (error) {
        console.error('[Sequences API] Unexpected error fetching executions:', error);
        res.status(500).json({ error: 'Failed to fetch executions' });
    }
});

export default router;
