-- Migration: Seed LinkedIn sequence templates
-- Description: Insert 3 pre-built LinkedIn outreach sequence templates
-- Part of: The Sequence Engine (Multi-Step Workflow Automation System)

-- Template 1: Connection Request + Follow-up (Simple, 3 steps, ~5 days)
INSERT INTO public.sequence_templates (
    id,
    name,
    description,
    platform,
    category,
    steps,
    is_active,
    estimated_duration_days,
    created_at
) VALUES (
    'a1b2c3d4-e5f6-7890-1234-567890abcdef'::uuid,
    'Connection Request + Follow-up',
    'Simple LinkedIn sequence: send connection request, wait 48 hours, check status, send follow-up message if accepted. Perfect for starting relationships with new prospects.',
    'linkedin',
    'connection_request',
    '[
      {
        "step_number": 1,
        "type": "send_connection_request",
        "config": {
          "message_template": "Hi {{first_name}}, I noticed we both work in {{industry}}. I''d love to connect and exchange ideas!"
        }
      },
      {
        "step_number": 2,
        "type": "wait",
        "config": {
          "duration_hours": 48
        }
      },
      {
        "step_number": 3,
        "type": "check_connection_status",
        "config": {
          "on_accepted": 4,
          "on_pending": "END",
          "on_rejected": "END"
        }
      },
      {
        "step_number": 4,
        "type": "send_message",
        "config": {
          "message_template": "Thanks for connecting, {{first_name}}! I saw your work at {{company}} and would love to learn more about what you''re building."
        }
      }
    ]'::jsonb,
    true,
    5,
    now()
) ON CONFLICT (id) DO NOTHING;

-- Template 2: Warm Outreach (Engagement first, 5 steps, ~7 days)
INSERT INTO public.sequence_templates (
    id,
    name,
    description,
    platform,
    category,
    steps,
    is_active,
    estimated_duration_days,
    created_at
) VALUES (
    'b2c3d4e5-f6a7-8901-2345-67890abcdef1'::uuid,
    'Warm Outreach',
    'Warm up prospects before connecting: view profile for visibility, wait 24 hours, send connection request, wait 48 hours, check status, send personalized message. Higher acceptance rate.',
    'linkedin',
    'warm_outreach',
    '[
      {
        "step_number": 1,
        "type": "view_profile",
        "config": {}
      },
      {
        "step_number": 2,
        "type": "wait",
        "config": {
          "duration_hours": 24
        }
      },
      {
        "step_number": 3,
        "type": "send_connection_request",
        "config": {
          "message_template": "Hi {{first_name}}, I came across your profile and was impressed by your experience in {{industry}}. Would love to connect!"
        }
      },
      {
        "step_number": 4,
        "type": "wait",
        "config": {
          "duration_hours": 48
        }
      },
      {
        "step_number": 5,
        "type": "check_connection_status",
        "config": {
          "on_accepted": 6,
          "on_pending": "END",
          "on_rejected": "END"
        }
      },
      {
        "step_number": 6,
        "type": "send_message",
        "config": {
          "message_template": "Thanks for accepting, {{first_name}}! I noticed you''re working on {{topic}} at {{company}}. I''m doing something similar and thought we could exchange insights."
        }
      }
    ]'::jsonb,
    true,
    7,
    now()
) ON CONFLICT (id) DO NOTHING;

-- Template 3: Persistent Follow-up (Multi-touch, 7 steps, ~14 days)
INSERT INTO public.sequence_templates (
    id,
    name,
    description,
    platform,
    category,
    steps,
    is_active,
    estimated_duration_days,
    created_at
) VALUES (
    'c3d4e5f6-a7b8-9012-3456-7890abcdef12'::uuid,
    'Persistent Follow-up',
    'Multi-touch LinkedIn sequence: connection request, 48h wait, first message, 72h wait, second message, 168h wait (1 week), final message. Best for high-value prospects who need multiple touchpoints.',
    'linkedin',
    'warm_outreach',
    '[
      {
        "step_number": 1,
        "type": "send_connection_request",
        "config": {
          "message_template": "Hi {{first_name}}, I see you''re leading {{title}} at {{company}}. I''d love to connect and share some insights about {{industry}}."
        }
      },
      {
        "step_number": 2,
        "type": "wait",
        "config": {
          "duration_hours": 48
        }
      },
      {
        "step_number": 3,
        "type": "check_connection_status",
        "config": {
          "on_accepted": 4,
          "on_pending": "END",
          "on_rejected": "END"
        }
      },
      {
        "step_number": 4,
        "type": "send_message",
        "config": {
          "message_template": "Hi {{first_name}}, thanks for connecting! I wanted to reach out because I''ve been following {{company}}''s growth in {{industry}} and think there might be some synergies with what we''re doing."
        }
      },
      {
        "step_number": 5,
        "type": "wait",
        "config": {
          "duration_hours": 72
        }
      },
      {
        "step_number": 6,
        "type": "send_message",
        "config": {
          "message_template": "{{first_name}}, following up on my previous message. I''d love to jump on a quick 15-minute call to share what we''re building. Does sometime this week work for you?"
        }
      },
      {
        "step_number": 7,
        "type": "wait",
        "config": {
          "duration_hours": 168
        }
      },
      {
        "step_number": 8,
        "type": "send_message",
        "config": {
          "message_template": "Hi {{first_name}}, I know you''re probably swamped, but I wanted to share one last resource that might be valuable for {{company}}. No pressure to respond - just wanted to make sure you had it!"
        }
      }
    ]'::jsonb,
    true,
    14,
    now()
) ON CONFLICT (id) DO NOTHING;

-- Comments
COMMENT ON TABLE public.sequence_templates IS 'Pre-built and custom sequence templates for multi-step outreach automation';

-- Note: These templates include placeholder variables that will be replaced during execution:
-- - {{first_name}}: Lead's first name (parsed from display_name or username)
-- - {{industry}}: Lead's industry (from profile data)
-- - {{company}}: Lead's current company
-- - {{title}}: Lead's job title
-- - {{topic}}: Extracted from recent posts/activity
--
-- The SequenceExecutor service will render these templates using data from:
-- 1. Lead pool record (username, display_name, platform_id)
-- 2. Unipile profile data (fetched during view_profile step)
-- 3. Enrollment context (stored in sequence_enrollments.context)
