// StartNode.tsx - Professional start/trigger node
import React from 'react';
import { Play } from 'lucide-react';
import { BaseNode } from './BaseNode';
import { theme } from '../../../config/theme';

interface StartNodeProps {
    data: {
        label?: string;
        description?: string;
        status?: 'idle' | 'running' | 'success' | 'error';
    };
    selected?: boolean;
}

const StartNode: React.FC<StartNodeProps> = ({ data, selected = false }) => {
    return (
        <BaseNode
            data={{
                label: data.label || 'Workflow Start',
                icon: <Play className="w-6 h-6" />,
                color: theme.colors.successGreen,
                category: 'trigger',
                status: data.status || 'idle',
                subtitle: data.description || 'Auto-scheduled'
            }}
            selected={selected}
            showTargetHandle={false}
            showSourceHandle={true}
        />
    );
};

export default StartNode;
