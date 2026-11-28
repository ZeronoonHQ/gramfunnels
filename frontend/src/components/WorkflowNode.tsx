// WorkflowNode.tsx - Individual node in the workflow canvas
import React from 'react';
import {
    Users,
    MessageCircle,
    Hash,
    Target,
    Sparkles,
    Settings,
    ChevronDown,
    Plus
} from 'lucide-react';

export interface WorkflowNodeData {
    id: string;
    type: 'trigger' | 'action' | 'condition';
    title: string;
    subtitle?: string;
    icon?: React.ReactNode;
    configured: boolean;
    color?: string;
}

interface WorkflowNodeProps {
    node: WorkflowNodeData;
    onClick: () => void;
    onAddBelow?: () => void;
    showAddButton?: boolean;
}

const WorkflowNode: React.FC<WorkflowNodeProps> = ({
    node,
    onClick,
    onAddBelow,
    showAddButton = true
}) => {
    const getNodeStyle = () => {
        switch (node.type) {
            case 'trigger':
                return {
                    bgColor: 'bg-[#1D9BF0]/10',
                    borderColor: 'border-[#1D9BF0]/30',
                    accentColor: 'bg-[#1D9BF0]',
                    iconColor: 'text-[#1D9BF0]'
                };
            case 'action':
                return {
                    bgColor: 'bg-[#FF6B35]/10',
                    borderColor: 'border-[#FF6B35]/30',
                    accentColor: 'bg-[#FF6B35]',
                    iconColor: 'text-[#FF6B35]'
                };
            case 'condition':
                return {
                    bgColor: 'bg-[#F59E0B]/10',
                    borderColor: 'border-[#F59E0B]/30',
                    accentColor: 'bg-[#F59E0B]',
                    iconColor: 'text-[#F59E0B]'
                };
        }
    };

    const style = getNodeStyle();

    return (
        <div className="flex flex-col items-center">
            {/* Connection Line Above */}
            {node.type !== 'trigger' && (
                <div className="w-0.5 h-8 bg-[#333333]"></div>
            )}

            {/* Node Card */}
            <div
                onClick={onClick}
                className={`
                    relative w-80 rounded-xl border-2 transition-all cursor-pointer
                    hover:border-[#1D9BF0] hover:shadow-lg hover:shadow-[#1D9BF0]/20
                    ${style.bgColor} ${style.borderColor}
                    ${!node.configured ? 'border-dashed' : ''}
                `}
            >
                {/* Type Badge */}
                <div className="absolute -top-3 left-4">
                    <div className={`px-2 py-1 ${style.accentColor} rounded-full text-white text-xs font-medium flex items-center space-x-1`}>
                        {node.icon}
                        <span className="capitalize">{node.type}</span>
                    </div>
                </div>

                {/* Content */}
                <div className="p-5 pt-6">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <h3 className="text-base font-semibold text-white mb-1">
                                {node.title}
                            </h3>
                            {node.subtitle && (
                                <p className="text-sm text-[#808080]">{node.subtitle}</p>
                            )}
                        </div>
                        <Settings className="w-4 h-4 text-[#808080] ml-2 flex-shrink-0" />
                    </div>

                    {!node.configured && (
                        <div className="mt-3 pt-3 border-t border-[#333333]">
                            <p className="text-xs text-[#808080]">Click to configure this step</p>
                        </div>
                    )}
                </div>

                {/* Configured Indicator */}
                {node.configured && (
                    <div className="absolute top-4 right-4">
                        <div className="w-2 h-2 rounded-full bg-[#16A34A]"></div>
                    </div>
                )}
            </div>

            {/* Connection Line Below & Add Button */}
            {showAddButton && (
                <>
                    <div className="w-0.5 h-8 bg-[#333333]"></div>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onAddBelow?.();
                        }}
                        className="w-10 h-10 rounded-full border-2 border-[#333333] bg-[#1A1A1A] hover:border-[#1D9BF0] hover:bg-[#1D9BF0]/10 transition-all flex items-center justify-center group"
                    >
                        <Plus className="w-5 h-5 text-[#808080] group-hover:text-[#1D9BF0]" />
                    </button>
                </>
            )}
        </div>
    );
};

export default WorkflowNode;
