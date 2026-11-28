/**
 * Local Development API Server
 * Runs the /api serverless functions locally without Vercel CLI
 *
 * Usage: node api-dev-server.js
 */

import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import OpenAI from 'openai';
import { createClient } from '@supabase/supabase-js';

// Load environment variables
dotenv.config();

const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize OpenAI
const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

// Initialize Supabase
const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY
);

// System prompt for task parsing
const SYSTEM_PROMPT = `You are an expert task parser. Your job is to parse natural language input into structured task data.

**Examples:**

Input: "five account outreach a day"
Output: {
  "title": "Account outreach",
  "notes": null,
  "subtasks": [
    {"title": "Account outreach 1"},
    {"title": "Account outreach 2"},
    {"title": "Account outreach 3"},
    {"title": "Account outreach 4"},
    {"title": "Account outreach 5"}
  ],
  "recurrence": null,
  "confidence_score": 0.95
}

Input: "post on YouTube every three days"
Output: {
  "title": "Post on YouTube",
  "notes": null,
  "subtasks": [],
  "recurrence": {
    "type": "every_x_days",
    "interval": 3
  },
  "confidence_score": 0.92
}

Input: "follow up Mondays and Wednesdays"
Output: {
  "title": "Follow up",
  "notes": null,
  "subtasks": [],
  "recurrence": {
    "type": "weekdays",
    "weekdays": [1, 3]
  },
  "confidence_score": 0.88
}

Input: "call John tomorrow about the project"
Output: {
  "title": "Call John about the project",
  "notes": null,
  "subtasks": [],
  "recurrence": null,
  "confidence_score": 0.85
}

Input: "research competitors daily until end of March"
Output: {
  "title": "Research competitors",
  "notes": null,
  "subtasks": [],
  "recurrence": {
    "type": "daily",
    "end_date": "2026-03-31"
  },
  "confidence_score": 0.80
}

**Rules:**
- Always return valid JSON
- Extract the core action as the title
- If the input mentions a specific number (e.g., "five outreach"), create that many subtasks with numbered variations
- For recurrence, detect patterns:
  - "daily", "every day" → type: "daily"
  - "every X days", "every three days" → type: "every_x_days", interval: X
  - Specific weekdays (Monday, Tuesday, etc.) → type: "weekdays", weekdays: [0-6] (0=Sunday, 6=Saturday)
- Confidence score (0.0-1.0):
  - 0.9-1.0: Very clear, unambiguous input
  - 0.8-0.9: Clear with minor ambiguity
  - 0.7-0.8: Somewhat ambiguous but parseable
  - Below 0.7: Highly ambiguous
- If end date is mentioned, parse it and include in recurrence
- Keep titles concise (under 100 characters)

**Response format:**
{
  "title": string (required),
  "notes": string | null,
  "subtasks": Array<{title: string, notes?: string}>,
  "recurrence": {
    "type": "daily" | "every_x_days" | "weekdays",
    "interval"?: number,
    "weekdays"?: number[],
    "end_date"?: string (ISO date YYYY-MM-DD)
  } | null,
  "confidence_score": number (0.0-1.0),
  "parsing_metadata"?: object
}`;

// Calculate next instance date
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

    if (recurrence_end_date) {
        const endDate = new Date(recurrence_end_date);
        if (next > endDate) {
            return null;
        }
    }

    return next.toISOString().split('T')[0];
}

// API Routes

// POST /api/internal/parse-task
app.post('/api/internal/parse-task', async (req, res) => {
    try {
        const { input } = req.body;

        if (!input || typeof input !== 'string' || input.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Input is required and must be a non-empty string'
            });
        }

        if (input.length > 500) {
            return res.status(400).json({
                success: false,
                error: 'Input too long (max 500 characters)'
            });
        }

        if (!process.env.OPENAI_API_KEY) {
            console.error('[ParseTask] OPENAI_API_KEY not configured');
            return res.status(500).json({
                success: false,
                error: 'AI parsing service not configured'
            });
        }

        console.log('[ParseTask] Parsing input:', input);

        const completion = await openai.chat.completions.create({
            model: 'gpt-4-turbo-preview',
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: input }
            ],
            response_format: { type: 'json_object' },
            temperature: 0.3,
            max_tokens: 1000
        });

        const responseContent = completion.choices[0].message.content;
        const parsed = JSON.parse(responseContent);

        console.log('[ParseTask] Successfully parsed:', parsed);

        if (!parsed.title || typeof parsed.title !== 'string') {
            throw new Error('Invalid parsed response: missing or invalid title');
        }

        if (!parsed.confidence_score || typeof parsed.confidence_score !== 'number') {
            parsed.confidence_score = 0.5;
        }

        return res.status(200).json({
            success: true,
            parsed: {
                title: parsed.title,
                notes: parsed.notes || undefined,
                subtasks: parsed.subtasks || [],
                recurrence: parsed.recurrence || undefined,
                confidence_score: parsed.confidence_score,
                parsing_metadata: parsed.parsing_metadata || {}
            }
        });

    } catch (error) {
        console.error('[ParseTask] Error:', error);

        if (error.code === 'insufficient_quota') {
            return res.status(503).json({
                success: false,
                error: 'AI parsing service temporarily unavailable'
            });
        }

        if (error.code === 'invalid_api_key') {
            return res.status(500).json({
                success: false,
                error: 'AI parsing service misconfigured'
            });
        }

        if (error instanceof SyntaxError) {
            return res.status(500).json({
                success: false,
                error: 'Failed to parse AI response'
            });
        }

        return res.status(500).json({
            success: false,
            error: 'Failed to parse task input'
        });
    }
});

// POST /api/internal/generate-task-instances
app.post('/api/internal/generate-task-instances', async (req, res) => {
    try {
        if (process.env.CRON_SECRET) {
            const authHeader = req.headers.authorization;
            if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
                console.error('[GenerateInstances] Unauthorized: Invalid cron secret');
                return res.status(401).json({ error: 'Unauthorized' });
            }
        }

        const today = new Date().toISOString().split('T')[0];

        console.log(`[GenerateInstances] Starting instance generation for ${today}`);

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

        for (const task of tasks) {
            try {
                const { data: subtasks, error: subtasksError } = await supabase
                    .from('internal_task_subtasks')
                    .select('*')
                    .eq('task_id', task.id)
                    .order('display_order', { ascending: true });

                if (subtasksError) {
                    throw new Error(`Failed to fetch subtasks: ${subtasksError.message}`);
                }

                const subtasksSnapshot = (subtasks || []).map(s => ({
                    id: s.id,
                    title: s.title,
                    notes: s.notes,
                    status: 'pending'
                }));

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

                const nextDate = calculateNextInstanceDate(task.next_instance_date, {
                    recurrence_type: task.recurrence_type,
                    recurrence_interval: task.recurrence_interval,
                    recurrence_weekdays: task.recurrence_weekdays,
                    recurrence_end_date: task.recurrence_end_date
                });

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
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', message: 'Local API server running' });
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚀 Local API server running on http://localhost:${PORT}`);
    console.log(`📡 Ready to handle /api requests\n`);
});
