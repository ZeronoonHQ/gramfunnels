// TypeScript interfaces for Sequence Engine (Multi-Step Workflow Automation)

// ==========================================
// STEP DEFINITIONS
// ==========================================

/**
 * Common fields for all step types
 */
export interface BaseSequenceStep {
    step_number: number;
    name: string;
    type: SequenceStepType;
}

/**
 * All possible step types in a sequence
 */
export type SequenceStepType =
    | 'send_connection_request'
    | 'send_message'
    | 'wait'
    | 'check_connection_status'
    | 'view_profile';

/**
 * Send connection request step configuration
 */
export interface SendConnectionRequestStep extends BaseSequenceStep {
    type: 'send_connection_request';
    config: {
        message_template: string; // Template with {{variables}}
        max_retries?: number;
    };
}

/**
 * Send message step configuration
 */
export interface SendMessageStep extends BaseSequenceStep {
    type: 'send_message';
    config: {
        message_template: string; // Template with {{variables}}
        max_retries?: number;
    };
}

/**
 * Wait/delay step configuration
 */
export interface WaitStep extends BaseSequenceStep {
    type: 'wait';
    config: {
        delay_hours: number; // Delay in hours (e.g., 24, 48, 120)
        delay_minutes?: number; // Optional: additional delay in minutes
    };
}

/**
 * Check connection status step configuration
 */
export interface CheckConnectionStatusStep extends BaseSequenceStep {
    type: 'check_connection_status';
    config: {
        on_connected?: 'continue' | 'skip_to_step'; // What to do if connected
        on_not_connected?: 'continue' | 'skip_to_step' | 'end'; // What to do if not connected
        skip_to_step_number?: number; // Which step to skip to
    };
}

/**
 * View profile step configuration
 */
export interface ViewProfileStep extends BaseSequenceStep {
    type: 'view_profile';
    config: {
        max_retries?: number;
    };
}

/**
 * Union type for all step configurations
 */
export type SequenceStep =
    | SendConnectionRequestStep
    | SendMessageStep
    | WaitStep
    | CheckConnectionStatusStep
    | ViewProfileStep;

// ==========================================
// SEQUENCE TEMPLATES
// ==========================================

/**
 * Sequence template defining a reusable multi-step automation
 */
export interface SequenceTemplate {
    id: string;
    name: string;
    platform: 'linkedin' | 'instagram';
    category: 'connection_request' | 'warm_outreach' | 'content_engagement';
    description: string | null;

    // Steps array (JSONB)
    steps: SequenceStep[];

    // Performance metrics
    total_enrollments: number;
    active_enrollments: number;
    completion_rate: number; // Percentage
    reply_rate: number; // Percentage

    // Metadata
    is_active: boolean;
    is_default: boolean;
    created_by_user_id: string | null;

    // Timestamps
    created_at: string;
    updated_at: string;
}

/**
 * Template list item (lighter version for list views)
 */
export interface SequenceTemplateListItem {
    id: string;
    name: string;
    platform: 'linkedin' | 'instagram';
    category: string;
    description: string | null;
    total_enrollments: number;
    completion_rate: number;
    reply_rate: number;
    is_active: boolean;
}

// ==========================================
// SEQUENCE ENROLLMENTS
// ==========================================

/**
 * Status of a sequence enrollment
 */
export type SequenceEnrollmentStatus =
    | 'active'
    | 'paused'
    | 'completed'
    | 'replied'
    | 'failed'
    | 'rate_limited';

/**
 * Individual lead's enrollment in a sequence
 */
export interface SequenceEnrollment {
    id: string;
    sequence_template_id: string;
    workflow_id: string | null;
    lead_pool_id: string | null;
    account_id: string;

    // Lead information
    lead_username: string;
    lead_platform_id: string | null;
    lead_profile_url: string | null;

    // Progress tracking
    status: SequenceEnrollmentStatus;
    current_step: number;
    total_steps: number;

    // Scheduling
    next_action_at: string | null;

    // Context storage (JSONB) - includes variables, state, etc.
    context: {
        variables?: Record<string, string>; // e.g., { "firstName": "John", "company": "Acme" }
        lead_data?: Record<string, any>;
        last_chat_id?: string;
        [key: string]: any;
    };

    // Timestamps
    enrolled_at: string;
    completed_at: string | null;
    replied_at: string | null;
    failed_at: string | null;

    // Relations (optional, loaded via joins)
    sequence_template?: SequenceTemplate;
}

/**
 * Enrollment list item (lighter version for list views)
 */
export interface SequenceEnrollmentListItem {
    id: string;
    lead_username: string;
    status: SequenceEnrollmentStatus;
    current_step: number;
    total_steps: number;
    next_action_at: string | null;
    enrolled_at: string;
    template_name?: string;
}

/**
 * Enrollment with full details (for detail views)
 */
export interface SequenceEnrollmentDetail extends SequenceEnrollment {
    sequence_template: SequenceTemplate;
    step_executions: SequenceStepExecution[];
}

// ==========================================
// STEP EXECUTIONS
// ==========================================

/**
 * Status of a single step execution
 */
export type StepExecutionStatus =
    | 'pending'
    | 'running'
    | 'completed'
    | 'failed'
    | 'skipped';

/**
 * Error type classification for step execution failures
 */
export type StepExecutionErrorType =
    | 'transient' // Temporary error, can retry
    | 'permanent' // Permanent error, cannot retry
    | 'conditional' // Conditional error (e.g., not connected yet)
    | 'rate_limit'; // Rate limit error

/**
 * Execution log for a single step
 */
export interface SequenceStepExecution {
    id: string;
    enrollment_id: string;

    // Step identification
    step_number: number;
    step_type: SequenceStepType;

    // Execution status
    status: StepExecutionStatus;

    // Result data (JSONB) - stores step-specific results
    result_data: Record<string, any> | null;

    // External references
    unipile_message_id: string | null;

    // Error handling
    error_message: string | null;
    error_type: StepExecutionErrorType | null;
    retry_count: number;

    // Timestamps
    started_at: string;
    completed_at: string | null;
    failed_at: string | null;

    // Relations (optional)
    enrollment?: SequenceEnrollment;
}

// ==========================================
// STATS AND ANALYTICS
// ==========================================

/**
 * Aggregated statistics for a sequence template
 */
export interface SequenceTemplateStats {
    total_enrollments: number;
    active_enrollments: number;
    completed_enrollments: number;
    replied_enrollments: number;
    failed_enrollments: number;
    completion_rate: number; // Percentage
    reply_rate: number; // Percentage
    avg_completion_time_hours: number;
}

/**
 * Enrollment statistics for a workflow
 */
export interface WorkflowSequenceStats {
    total: number;
    active: number;
    paused: number;
    completed: number;
    replied: number;
    failed: number;
    rate_limited: number;
    completion_rate: number;
    reply_rate: number;
}

// ==========================================
// API REQUEST/RESPONSE TYPES
// ==========================================

/**
 * Request body for creating a custom sequence template
 */
export interface CreateSequenceTemplateRequest {
    name: string;
    platform: 'linkedin' | 'instagram';
    category: 'connection_request' | 'warm_outreach' | 'content_engagement';
    description?: string;
    steps: SequenceStep[];
}

/**
 * Request body for updating a sequence template
 */
export interface UpdateSequenceTemplateRequest {
    name?: string;
    description?: string;
    steps?: SequenceStep[];
    is_active?: boolean;
}

/**
 * API response for template list
 */
export interface SequenceTemplatesResponse {
    templates: SequenceTemplate[];
    total: number;
}

/**
 * API response for enrollment list
 */
export interface SequenceEnrollmentsResponse {
    enrollments: SequenceEnrollmentListItem[];
    total: number;
    stats?: WorkflowSequenceStats;
}

/**
 * API response for step executions
 */
export interface SequenceExecutionsResponse {
    executions: SequenceStepExecution[];
    total: number;
}

// ==========================================
// WORKFLOW INTEGRATION
// ==========================================

/**
 * Workflow extension for sequence support
 */
export interface WorkflowSequenceConfig {
    sequence_enabled: boolean;
    sequence_template_id: string | null;
    auto_enroll_enabled: boolean;
}

/**
 * Workflow with sequence configuration
 */
export interface WorkflowWithSequences {
    id: string;
    name: string;
    sequence_enabled: boolean;
    sequence_template_id: string | null;
    auto_enroll_enabled: boolean;
    sequence_template?: SequenceTemplate;
}

// ==========================================
// UI COMPONENT PROPS
// ==========================================

/**
 * Props for SequenceTemplateSelector component
 */
export interface SequenceTemplateSelectorProps {
    platform: 'linkedin' | 'instagram';
    selectedTemplateId?: string | null;
    onSelect: (templateId: string) => void;
    onCreateCustom?: () => void;
}

/**
 * Props for SequenceCustomizer component
 */
export interface SequenceCustomizerProps {
    template: SequenceTemplate;
    onSave: (steps: SequenceStep[]) => void;
    onCancel: () => void;
}

/**
 * Props for SequenceDashboard component
 */
export interface SequenceDashboardProps {
    workflowId: string;
}

// ==========================================
// FORM TYPES
// ==========================================

/**
 * Form values for creating/editing a sequence step
 */
export interface SequenceStepFormValues {
    step_number: number;
    name: string;
    type: SequenceStepType;
    config: Record<string, any>;
}

/**
 * Form values for sequence template
 */
export interface SequenceTemplateFormValues {
    name: string;
    platform: 'linkedin' | 'instagram';
    category: 'connection_request' | 'warm_outreach' | 'content_engagement';
    description?: string;
    steps: SequenceStepFormValues[];
}
