// WorkflowCard.tsx - Individual workflow display card
import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
    Circle,
    Pause,
    Play,
    StopCircle,
    Eye,
    Edit,
    Users,
    Zap,
    Target,
    Calendar,
    TrendingUp,
    Loader2,
    Hash,
    Workflow as WorkflowIcon
} from 'lucide-react';
import WorkflowThumbnail from './WorkflowThumbnail';

interface Workflow {
    id: string;
    name: string;
    status: 'draft' | 'running' | 'paused' | 'completed' | 'stopped';
    type: string;
    total_leads_collected: number;
    total_campaigns_created: number;
    total_keywords_generated: number;
    current_active_keywords: string[];
    target_leads_min: number;
    target_leads_max: number;
    target_period: 'daily' | 'weekly';
    start_date: string;
    end_date: string | null;
    created_at: string;
    continuous_mode?: boolean;
    pool_current_size?: number;
    dm_sending_rate?: number;
    social_accounts?: {
        username: string;
        platforms: {
            name: string;
            display_name: string;
        };
    };
    canvas_data?: {
        nodes: any[];
        edges: any[];
    };
}

interface WorkflowCardProps {
    workflow: Workflow;
    onAction: (workflowId: string, action: 'start' | 'pause' | 'resume' | 'stop') => void;
    onViewDetails: (workflowId: string) => void;
    isLoading: boolean;
}

const WorkflowCard: React.FC<WorkflowCardProps> = ({
    workflow,
    onAction,
    onViewDetails,
    isLoading
}) => {
    const navigate = useNavigate();

    // Status configuration
    const statusConfig = {
        running: {
            color: 'text-[#16A34A]',
            bgColor: 'bg-[#16A34A]/10',
            borderColor: 'border-[#16A34A]/20',
            icon: Circle,
            label: 'Running',
            fill: true
        },
        paused: {
            color: 'text-[#F59E0B]',
            bgColor: 'bg-[#F59E0B]/10',
            borderColor: 'border-[#F59E0B]/20',
            icon: Pause,
            label: 'Paused',
            fill: false
        },
        draft: {
            color: 'text-[#808080]',
            bgColor: 'bg-[#808080]/10',
            borderColor: 'border-[#808080]/20',
            icon: Circle,
            label: 'Draft',
            fill: false
        },
        completed: {
            color: 'text-[#808080]',
            bgColor: 'bg-[#808080]/10',
            borderColor: 'border-[#808080]/20',
            icon: Circle,
            label: 'Completed',
            fill: false
        },
        stopped: {
            color: 'text-[#D32F2F]',
            bgColor: 'bg-[#D32F2F]/10',
            borderColor: 'border-[#D32F2F]/20',
            icon: StopCircle,
            label: 'Stopped',
            fill: false
        }
    };

    const config = statusConfig[workflow.status as keyof typeof statusConfig];
    const StatusIcon = config.icon;

    // Format date
    const formatDate = (dateString: string | null) => {
        if (!dateString) return 'No end date';
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    };

    // Determine which action buttons to show
    const canStart = workflow.status === 'draft';
    const canPause = workflow.status === 'running';
    const canResume = workflow.status === 'paused';

    // Handle card click
    const handleCardClick = () => {
        navigate(`/workflows/${workflow.id}/edit`);
    };

    // Handle preview click - stop propagation to prevent card navigation
    const handlePreviewClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        onViewDetails(workflow.id);
    };

    // Handle action button click - stop propagation
    const handleActionClick = (e: React.MouseEvent, action: 'start' | 'pause' | 'resume' | 'stop') => {
        e.stopPropagation();
        onAction(workflow.id, action);
    };

    return (
        <div
            className="bg-[#1A1A1A] border border-[#333333] rounded-lg overflow-hidden hover:border-[#1D9BF0]/50 transition-all cursor-pointer group"
            onClick={handleCardClick}
        >
            {/* Workflow Canvas Thumbnail */}
            <div className="w-full h-40 bg-[#0A0A0A] border-b border-[#333333] relative overflow-hidden">
                <WorkflowThumbnail canvasData={workflow.canvas_data} />
            </div>

            {/* Card Content */}
            <div className="p-5">
            {/* Header */}
            <div className="flex items-start justify-between gap-3 mb-4">
                <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-2">
                        <Zap className="w-4 h-4 text-[#1D9BF0] flex-shrink-0" />
                        <h3 className="text-base font-semibold text-white line-clamp-2 group-hover:text-[#1D9BF0] transition-colors leading-tight">{workflow.name}</h3>
                    </div>
                    {workflow.social_accounts && (
                        <p className="text-xs text-[#808080]">
                            @{workflow.social_accounts.username} • {workflow.social_accounts.platforms.display_name}
                        </p>
                    )}
                </div>

                <div className={`px-2 py-1 rounded-full ${config.bgColor} border ${config.borderColor} flex items-center space-x-1 flex-shrink-0`}>
                    <StatusIcon
                        className={`w-3 h-3 ${config.color} ${config.fill ? 'fill-current' : ''}`}
                    />
                    <span className={`text-xs font-medium ${config.color}`}>{config.label}</span>
                </div>
            </div>

            {/* Timeline */}
            <div className="mb-4 pb-4 border-b border-[#333333]">
                <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center space-x-1 text-[#808080]">
                        <Calendar className="w-3 h-3" />
                        <span>Ends: {formatDate(workflow.end_date)}</span>
                    </div>
                    {workflow.status === 'running' && (
                        <div className="flex items-center space-x-1 text-[#16A34A]">
                            <Circle className="w-2 h-2 fill-current animate-pulse" />
                            <span>Active</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Continuous Mode Indicators */}
            {workflow.continuous_mode && (
                <div className="mb-4 pb-4 border-b border-[#333333]">
                    <div className="flex items-center justify-between gap-3">
                        {/* Continuous Mode Badge */}
                        <div className="flex items-center space-x-1.5 px-2 py-1 bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 rounded-md">
                            <Zap className="w-3 h-3 text-[#1D9BF0]" />
                            <span className="text-xs font-medium text-[#1D9BF0]">Continuous Mode</span>
                        </div>

                        {/* Pool Size Indicator */}
                        {workflow.pool_current_size !== undefined && (
                            <div className="flex items-center space-x-2">
                                <div className="flex items-center space-x-1">
                                    <div className={`w-2 h-2 rounded-full ${
                                        workflow.pool_current_size >= 100 ? 'bg-[#16A34A]' :
                                        workflow.pool_current_size >= 50 ? 'bg-[#F59E0B]' :
                                        'bg-[#D32F2F]'
                                    }`} />
                                    <span className="text-xs text-[#808080]">Pool:</span>
                                </div>
                                <div className="flex items-center space-x-1">
                                    <span className={`text-xs font-semibold ${
                                        workflow.pool_current_size >= 100 ? 'text-[#16A34A]' :
                                        workflow.pool_current_size >= 50 ? 'text-[#F59E0B]' :
                                        'text-[#D32F2F]'
                                    }`}>
                                        {workflow.pool_current_size}
                                    </span>
                                    <span className="text-xs text-[#606060]">/</span>
                                    <span className="text-xs text-[#808080]">150</span>
                                </div>
                            </div>
                        )}
                    </div>

                    {/* DM Sending Rate (if available) */}
                    {workflow.dm_sending_rate && workflow.dm_sending_rate > 0 && (
                        <div className="mt-2 flex items-center space-x-1 text-xs text-[#808080]">
                            <TrendingUp className="w-3 h-3" />
                            <span>Sending at {workflow.dm_sending_rate.toFixed(1)} DMs/hour</span>
                        </div>
                    )}
                </div>
            )}

            {/* Actions */}
            <div className="flex items-center space-x-2">
                <button
                    onClick={handlePreviewClick}
                    className="flex items-center justify-center space-x-2 px-4 py-2 bg-[#2A2A2A] hover:bg-[#333333] text-white rounded-lg transition-colors text-sm"
                >
                    <Eye className="w-4 h-4" />
                    <span>Preview</span>
                </button>

                {isLoading ? (
                    <button
                        disabled
                        className="flex-1 flex items-center justify-center space-x-2 px-3 py-2 bg-[#333333] text-[#808080] rounded-lg text-sm cursor-not-allowed"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <Loader2 className="w-4 h-4 animate-spin" />
                    </button>
                ) : (
                    <>
                        {canStart && (
                            <button
                                onClick={(e) => handleActionClick(e, 'start')}
                                className="flex-1 flex items-center justify-center space-x-2 px-3 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white rounded-lg transition-colors text-sm"
                            >
                                <Play className="w-4 h-4" />
                                <span>Start</span>
                            </button>
                        )}

                        {canPause && (
                            <button
                                onClick={(e) => handleActionClick(e, 'pause')}
                                className="flex-1 flex items-center justify-center space-x-2 px-3 py-2 bg-[#F59E0B] hover:bg-[#D97706] text-white rounded-lg transition-colors text-sm"
                            >
                                <Pause className="w-4 h-4" />
                                <span>Pause</span>
                            </button>
                        )}

                        {canResume && (
                            <button
                                onClick={(e) => handleActionClick(e, 'resume')}
                                className="flex-1 flex items-center justify-center space-x-2 px-3 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white rounded-lg transition-colors text-sm"
                            >
                                <Play className="w-4 h-4" />
                                <span>Resume</span>
                            </button>
                        )}
                    </>
                )}
            </div>
            </div>
        </div>
    );
};

export default WorkflowCard;
