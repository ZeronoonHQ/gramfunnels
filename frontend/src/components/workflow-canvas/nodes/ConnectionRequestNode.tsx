// ConnectionRequestNode.tsx - Send LinkedIn connection request node
import React from 'react';
import { UserPlus } from 'lucide-react';
import { BaseNode } from './BaseNode';
import { theme } from '../../../config/theme';

interface ConnectionRequestNodeProps {
    data: {
        label?: string;
        status?: 'idle' | 'running' | 'success' | 'error';
        withMessage?: boolean;
    };
    selected?: boolean;
}

const ConnectionRequestNode: React.FC<ConnectionRequestNodeProps> = ({ data, selected = false }) => {
    const subtitle = data.withMessage ? 'With custom message' : 'No message';

    return (
        <BaseNode
            data={{
                label: data.label || 'Send Connection',
                icon: <UserPlus className="w-6 h-6" />,
                color: '#0A66C2', // LinkedIn blue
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

export default ConnectionRequestNode;
