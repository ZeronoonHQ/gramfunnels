// ActionNode.tsx - Action node for workflow canvas
import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { Users, MessageCircle, Clock, Filter, Database } from 'lucide-react';

interface ActionNodeData {
    label: string;
    actionType: 'scrape' | 'dm' | 'wait' | 'filter' | 'enrich';
    config?: any;
}

const ActionNode: React.FC<NodeProps<ActionNodeData>> = ({ data, selected }) => {
    const getIcon = () => {
        switch (data.actionType) {
            case 'scrape': return <Users className="w-4 h-4" />;
            case 'dm': return <MessageCircle className="w-4 h-4" />;
            case 'wait': return <Clock className="w-4 h-4" />;
            case 'filter': return <Filter className="w-4 h-4" />;
            case 'enrich': return <Database className="w-4 h-4" />;
            default: return <Users className="w-4 h-4" />;
        }
    };

    return (
        <div className={`
            px-4 py-3 rounded-xl border-2 bg-[#1A1A1A] shadow-lg transition-all
            ${selected ? 'border-[#FF6B35] shadow-[#FF6B35]/20' : 'border-[#FF6B35]/30'}
        `}>
            {/* Input handle */}
            <Handle
                type="target"
                position={Position.Top}
                className="!w-3 !h-3 !bg-[#FF6B35] !border-2 !border-[#1A1A1A]"
            />

            <div className="flex items-center space-x-2">
                <div className="p-2 bg-[#FF6B35]/10 rounded-lg text-[#FF6B35]">
                    {getIcon()}
                </div>
                <div>
                    <div className="text-xs text-[#FF6B35] font-medium uppercase">Action</div>
                    <div className="text-sm text-white font-medium">{data.label}</div>
                </div>
            </div>

            {/* Output handle */}
            <Handle
                type="source"
                position={Position.Bottom}
                className="!w-3 !h-3 !bg-[#FF6B35] !border-2 !border-[#1A1A1A]"
            />
        </div>
    );
};

export default ActionNode;
