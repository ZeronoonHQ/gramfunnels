/**
 * Internal Tasks - AI Natural Language Parsing API
 *
 * Parses natural language input into structured task data using OpenAI GPT-4.
 * Examples:
 *   - "five account outreach a day" → task with 5 subtasks
 *   - "post on YouTube every three days" → recurring task, every_x_days
 *   - "follow up Mondays and Wednesdays" → recurring task, weekdays [1, 3]
 *
 * Environment variables required:
 *   - OPENAI_API_KEY: Your OpenAI API key
 */

import OpenAI from 'openai';

const openai = new OpenAI({
    apiKey: process.env.OPENAI_API_KEY
});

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

export default async function handler(req, res) {
    // Only allow POST requests
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { input } = req.body;

        // Validate input
        if (!input || typeof input !== 'string' || input.trim().length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Input is required and must be a non-empty string'
            });
        }

        // Validate input length (reasonable limit)
        if (input.length > 500) {
            return res.status(400).json({
                success: false,
                error: 'Input too long (max 500 characters)'
            });
        }

        // Check for OpenAI API key
        if (!process.env.OPENAI_API_KEY) {
            console.error('[ParseTask] OPENAI_API_KEY not configured');
            return res.status(500).json({
                success: false,
                error: 'AI parsing service not configured'
            });
        }

        // Call OpenAI GPT-4
        console.log('[ParseTask] Parsing input:', input);

        const completion = await openai.chat.completions.create({
            model: 'gpt-4-turbo-preview',
            messages: [
                { role: 'system', content: SYSTEM_PROMPT },
                { role: 'user', content: input }
            ],
            response_format: { type: 'json_object' },
            temperature: 0.3, // Low temperature for consistent parsing
            max_tokens: 1000
        });

        const responseContent = completion.choices[0].message.content;
        const parsed = JSON.parse(responseContent);

        console.log('[ParseTask] Successfully parsed:', parsed);

        // Validate parsed structure
        if (!parsed.title || typeof parsed.title !== 'string') {
            throw new Error('Invalid parsed response: missing or invalid title');
        }

        if (!parsed.confidence_score || typeof parsed.confidence_score !== 'number') {
            parsed.confidence_score = 0.5; // Default to medium confidence
        }

        // Return success response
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

        // Handle OpenAI API errors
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

        // Handle JSON parse errors
        if (error instanceof SyntaxError) {
            return res.status(500).json({
                success: false,
                error: 'Failed to parse AI response'
            });
        }

        // Generic error
        return res.status(500).json({
            success: false,
            error: 'Failed to parse task input'
        });
    }
}
