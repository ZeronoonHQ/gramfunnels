// ViewProfileNode.tsx - View LinkedIn profile node
import React from 'react';
import { Eye } from 'lucide-react';
import { BaseNode } from './BaseNode';
import { theme } from '../../../config/theme';

interface ViewProfileNodeProps {
    data: {
        label?: string;
        status?: 'idle' | 'running' | 'success' | 'error';
    };
    selected?: boolean;
}

const ViewProfileNode: React.FC<ViewProfileNodeProps> = ({ data, selected = false }) => {
    return (
        <BaseNode
            data={{
                label: data.label || 'View Profile',
                icon: <Eye className="w-6 h-6" />,
                color: '#10B981', // Green
                category: 'action',
                status: data.status || 'idle',
                subtitle: 'Warm engagement'
            }}
            selected={selected}
            showTargetHandle={true}
            showSourceHandle={true}
        />
    );
};

export default ViewProfileNode;
