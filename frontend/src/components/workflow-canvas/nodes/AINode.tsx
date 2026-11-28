// AINode.tsx - AI operation node for workflow canvas
import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { Sparkles, Hash, FileText, TrendingUp } from 'lucide-react';

interface AINodeData {
    label: string;
    aiType: 'keyword-gen' | 'content-gen' | 'lead-scoring' | 'sentiment';
    config?: any;
}

const AINode: React.FC<NodeProps<AINodeData>> = ({ data, selected }) => {
    const getIcon = () => {
        switch (data.aiType) {
            case 'keyword-gen': return <Hash className="w-4 h-4" />;
            case 'content-gen': return <FileText className="w-4 h-4" />;
            case 'lead-scoring': return <TrendingUp className="w-4 h-4" />;
            default: return <Sparkles className="w-4 h-4" />;
        }
    };

    return (
        <div className={`
            px-4 py-3 rounded-xl border-2 bg-[#1A1A1A] shadow-lg transition-all relative
            ${selected ? 'border-[#A855F7] shadow-[#A855F7]/20' : 'border-[#A855F7]/30'}
        `}>
            {/* AI Badge */}
            <div className="absolute -top-2 -right-2 px-2 py-0.5 bg-[#A855F7] rounded-full text-[10px] text-white font-bold flex items-center space-x-1">
                <Sparkles className="w-3 h-3" />
                <span>AI</span>
            </div>

            {/* Input handle */}
            <Handle
                type="target"
                position={Position.Top}
                className="!w-3 !h-3 !bg-[#A855F7] !border-2 !border-[#1A1A1A]"
            />

            <div className="flex items-center space-x-2">
                <div className="p-2 bg-[#A855F7]/10 rounded-lg text-[#A855F7]">
                    {getIcon()}
                </div>
                <div>
                    <div className="text-xs text-[#A855F7] font-medium uppercase">AI</div>
                    <div className="text-sm text-white font-medium">{data.label}</div>
                </div>
            </div>

            {/* Output handle */}
            <Handle
                type="source"
                position={Position.Bottom}
                className="!w-3 !h-3 !bg-[#A855F7] !border-2 !border-[#1A1A1A]"
            />
        </div>
    );
};

export default AINode;
