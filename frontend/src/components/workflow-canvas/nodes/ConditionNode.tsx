// ConditionNode.tsx - Condition node for workflow canvas
import React from 'react';
import { Handle, Position } from 'reactflow';
import type { NodeProps } from 'reactflow';
import { GitBranch, RotateCw, Repeat } from 'lucide-react';

interface ConditionNodeData {
    label: string;
    conditionType: 'if-else' | 'switch' | 'loop';
    config?: any;
}

const ConditionNode: React.FC<NodeProps<ConditionNodeData>> = ({ data, selected }) => {
    const getIcon = () => {
        switch (data.conditionType) {
            case 'if-else': return <GitBranch className="w-4 h-4" />;
            case 'switch': return <RotateCw className="w-4 h-4" />;
            case 'loop': return <Repeat className="w-4 h-4" />;
            default: return <GitBranch className="w-4 h-4" />;
        }
    };

    return (
        <div className={`
            px-4 py-3 rounded-xl border-2 bg-[#1A1A1A] shadow-lg transition-all
            ${selected ? 'border-[#F59E0B] shadow-[#F59E0B]/20' : 'border-[#F59E0B]/30'}
        `}>
            {/* Input handle */}
            <Handle
                type="target"
                position={Position.Top}
                className="!w-3 !h-3 !bg-[#F59E0B] !border-2 !border-[#1A1A1A]"
            />

            <div className="flex items-center space-x-2">
                <div className="p-2 bg-[#F59E0B]/10 rounded-lg text-[#F59E0B]">
                    {getIcon()}
                </div>
                <div>
                    <div className="text-xs text-[#F59E0B] font-medium uppercase">Condition</div>
                    <div className="text-sm text-white font-medium">{data.label}</div>
                </div>
            </div>

            {/* Multiple output handles for branching */}
            <Handle
                type="source"
                position={Position.Bottom}
                id="true"
                style={{ left: '30%' }}
                className="!w-3 !h-3 !bg-[#16A34A] !border-2 !border-[#1A1A1A]"
            />
            <Handle
                type="source"
                position={Position.Bottom}
                id="false"
                style={{ left: '70%' }}
                className="!w-3 !h-3 !bg-[#D32F2F] !border-2 !border-[#1A1A1A]"
            />
        </div>
    );
};

export default ConditionNode;
