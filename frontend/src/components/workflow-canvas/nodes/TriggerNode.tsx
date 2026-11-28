// TriggerNode.tsx - Trigger node for workflow canvas
import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { Zap, Clock, Webhook, PlayCircle } from 'lucide-react';

interface TriggerNodeData {
    label: string;
    triggerType: 'schedule' | 'manual' | 'webhook' | 'event';
    config?: any;
}

const TriggerNode: React.FC<NodeProps<TriggerNodeData>> = ({ data, selected }) => {
    const getIcon = () => {
        switch (data.triggerType) {
            case 'schedule': return <Clock className="w-4 h-4" />;
            case 'manual': return <PlayCircle className="w-4 h-4" />;
            case 'webhook': return <Webhook className="w-4 h-4" />;
            default: return <Zap className="w-4 h-4" />;
        }
    };

    return (
        <div className={`
            px-4 py-3 rounded-xl border-2 bg-[#1A1A1A] shadow-lg transition-all
            ${selected ? 'border-[#1D9BF0] shadow-[#1D9BF0]/20' : 'border-[#1D9BF0]/30'}
        `}>
            <div className="flex items-center space-x-2">
                <div className="p-2 bg-[#1D9BF0]/10 rounded-lg text-[#1D9BF0]">
                    {getIcon()}
                </div>
                <div>
                    <div className="text-xs text-[#1D9BF0] font-medium uppercase">Trigger</div>
                    <div className="text-sm text-white font-medium">{data.label}</div>
                </div>
            </div>

            {/* Output handle */}
            <Handle
                type="source"
                position={Position.Bottom}
                className="!w-3 !h-3 !bg-[#1D9BF0] !border-2 !border-[#1A1A1A]"
            />
        </div>
    );
};

export default TriggerNode;
