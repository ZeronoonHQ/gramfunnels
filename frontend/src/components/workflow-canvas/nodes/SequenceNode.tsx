// SequenceNode.tsx - Multi-step sequence automation node
import React from 'react';
import { Repeat } from 'lucide-react';
import { BaseNode } from './BaseNode';
import { theme } from '../../../config/theme';

interface SequenceNodeProps {
    data: {
        label?: string;
        status?: 'idle' | 'running' | 'success' | 'error';
        templateName?: string;
        steps?: number;
    };
    selected?: boolean;
}

const SequenceNode: React.FC<SequenceNodeProps> = ({ data, selected = false }) => {
    const stepsCount = data.steps || 0;
    const subtitle = data.templateName
        ? `${data.templateName} (${stepsCount} steps)`
        : `${stepsCount} steps`;

    return (
        <BaseNode
            data={{
                label: data.label || 'Execute Sequence',
                icon: <Repeat className="w-6 h-6" />,
                color: '#A855F7', // Purple
                category: 'action',
                status: data.status || 'idle',
                subtitle: subtitle
            }}
            selected={selected}
            showTargetHandle={true}
            showSourceHandle={true}
        />
    );
};

export default SequenceNode;
