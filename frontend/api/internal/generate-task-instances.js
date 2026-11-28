/**
 * Internal Tasks - Recurring Task Instance Generator
 *
 * Generates task instances from recurring task templates.
 * Should be called by a daily cron job (midnight UTC).
 *
 * Process:
 * 1. Query all recurring tasks where next_instance_date <= today
 * 2. For each task, create an instance with subtask snapshot
 * 3. Update template's last_instance_date and next_instance_date
 *
 * Environment variables required:
 *   - SUPABASE_URL: Supabase project URL
 *   - SUPABASE_SERVICE_ROLE_KEY: Supabase service role key (for admin access)
 *   - CRON_SECRET: Secret token for cron job authentication (optional but recommended)
 */

import { createClient } from '@supabase/supabase-js';

// Initialize Supabase client with service role (bypass RLS)
const supabase = createClient(
    process.env.SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

/**
 * Calculate next instance date based on recurrence configuration
 */
function calculateNextInstanceDate(lastDate, recurrenceConfig) {
    const { recurrence_type, recurrence_interval, recurrence_weekdays, recurrence_end_date } = recurrenceConfig;

    const last = new Date(lastDate);
    const next = new Date(last);

    switch (recurrence_type) {
        case 'daily':
            next.setDate(next.getDate() + 1);
            break;

        case 'every_x_days':
            if (!recurrence_interval) return null;
            next.setDate(next.getDate() + recurrence_interval);
            break;

        case 'weekdays':
            if (!recurrence_weekdays || recurrence_weekdays.length === 0) return null;
            // Find next matching weekday
            let daysToAdd = 1;
            for (let i = 0; i < 7; i++) {
                const testDate = new Date(last);
                testDate.setDate(testDate.getDate() + daysToAdd);
                const weekday = testDate.getDay();
                if (recurrence_weekdays.includes(weekday)) {
                    next.setDate(next.getDate() + daysToAdd);
                    break;
                }
                daysToAdd++;
            }
            break;

        default:
            return null;
    }

    // Check if next date exceeds end date
    if (recurrence_end_date) {
        const endDate = new Date(recurrence_end_date);
        if (next > endDate) {
            return null;
        }
    }

    return next.toISOString().split('T')[0];
}

export default async function handler(req, res) {
    // Verify cron secret if configured
    if (process.env.CRON_SECRET) {
        const authHeader = req.headers.authorization;
        if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
            console.error('[GenerateInstances] Unauthorized: Invalid cron secret');
            return res.status(401).json({ error: 'Unauthorized' });
        }
    }

    // Only allow POST requests
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const today = new Date().toISOString().split('T')[0];

        console.log(`[GenerateInstances] Starting instance generation for ${today}`);

        // Step 1: Query all recurring tasks that need instances generated
        const { data: tasks, error: queryError } = await supabase
            .from('internal_tasks')
            .select('*')
            .eq('is_recurring', true)
            .lte('next_instance_date', today)
            .is('deleted_at', null);

        if (queryError) {
            console.error('[GenerateInstances] Error querying tasks:', queryError);
            throw new Error(queryError.message);
        }

        if (!tasks || tasks.length === 0) {
            console.log('[GenerateInstances] No tasks to process');
            return res.status(200).json({
                success: true,
                message: 'No recurring tasks to generate',
                generated_count: 0
            });
        }

        console.log(`[GenerateInstances] Found ${tasks.length} tasks to process`);

        let generatedCount = 0;
        let errors = [];

        // Step 2: Process each task
        for (const task of tasks) {
            try {
                // Fetch subtasks for this task
                const { data: subtasks, error: subtasksError } = await supabase
                    .from('internal_task_subtasks')
                    .select('*')
                    .eq('task_id', task.id)
                    .order('display_order', { ascending: true });

                if (subtasksError) {
                    throw new Error(`Failed to fetch subtasks: ${subtasksError.message}`);
                }

                // Create subtask snapshot
                const subtasksSnapshot = (subtasks || []).map(s => ({
                    id: s.id,
                    title: s.title,
                    notes: s.notes,
                    status: 'pending'
                }));

                // Create instance
                const instanceData = {
                    user_id: task.user_id,
                    template_task_id: task.id,
                    title: task.title,
                    notes: task.notes,
                    scheduled_date: task.next_instance_date,
                    status: 'pending',
                    subtasks: subtasksSnapshot
                };

                const { error: insertError } = await supabase
                    .from('internal_task_instances')
                    .insert([instanceData]);

                if (insertError) {
                    throw new Error(`Failed to create instance: ${insertError.message}`);
                }

                // Calculate next instance date
                const nextDate = calculateNextInstanceDate(task.next_instance_date, {
                    recurrence_type: task.recurrence_type,
                    recurrence_interval: task.recurrence_interval,
                    recurrence_weekdays: task.recurrence_weekdays,
                    recurrence_end_date: task.recurrence_end_date
                });

                // Update template task
                const { error: updateError } = await supabase
                    .from('internal_tasks')
                    .update({
                        last_instance_date: task.next_instance_date,
                        next_instance_date: nextDate
                    })
                    .eq('id', task.id);

                if (updateError) {
                    throw new Error(`Failed to update template: ${updateError.message}`);
                }

                generatedCount++;
                console.log(`[GenerateInstances] Generated instance for task ${task.id} (${task.title})`);

            } catch (taskError) {
                console.error(`[GenerateInstances] Error processing task ${task.id}:`, taskError);
                errors.push({
                    task_id: task.id,
                    task_title: task.title,
                    error: taskError.message
                });
            }
        }

        console.log(`[GenerateInstances] Completed: ${generatedCount} instances generated, ${errors.length} errors`);

        // Return success response
        return res.status(200).json({
            success: true,
            message: `Generated ${generatedCount} task instances`,
            generated_count: generatedCount,
            tasks_processed: tasks.length,
            errors: errors.length > 0 ? errors : undefined
        });

    } catch (error) {
        console.error('[GenerateInstances] Fatal error:', error);
        return res.status(500).json({
            success: false,
            error: 'Failed to generate task instances',
            details: error.message
        });
    }
}
