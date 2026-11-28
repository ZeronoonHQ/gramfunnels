// NodePalette.tsx - Professional draggable node palette with backend-supported nodes
import React, { useState } from 'react';
import {
    Zap, Clock, PlayCircle, Users, MessageCircle, Filter, GitBranch,
    Sparkles, Hash, FileText, TrendingUp, Database, Layers,
    Repeat, UserPlus, Eye, Play
} from 'lucide-react';
import TemplatesPanel from './TemplatesPanel';
import type { WorkflowTemplate } from './TemplatesPanel';

interface NodeTypeItem {
    type: string;
    label: string;
    icon: React.ReactNode;
    color: string;
    category: 'trigger' | 'action';
    subType: string;
    description?: string;
}

// All nodes have full backend support via Unipile, SequenceEngine, DMEngine, and ScraperIntegration
const nodeTypes: NodeTypeItem[] = [
    // Triggers
    {
        type: 'start',
        label: 'Workflow Start',
        icon: <Play className="w-4 h-4" />,
        color: '#16A34A',
        category: 'trigger',
        subType: 'start',
        description: 'Auto-scheduled workflow trigger'
    },

    // Lead Generation Actions
    {
        type: 'scrape',
        label: 'Scrape Leads',
        icon: <Users className="w-4 h-4" />,
        color: '#FF6B35',
        category: 'action',
        subType: 'scrape',
        description: 'Collect leads from LinkedIn'
    },

    // Engagement Actions
    {
        type: 'viewProfile',
        label: 'View Profile',
        icon: <Eye className="w-4 h-4" />,
        color: '#10B981',
        category: 'action',
        subType: 'viewProfile',
        description: 'Warm engagement via profile view'
    },
    {
        type: 'connectionRequest',
        label: 'Send Connection',
        icon: <UserPlus className="w-4 h-4" />,
        color: '#0A66C2',
        category: 'action',
        subType: 'connectionRequest',
        description: 'Send LinkedIn connection request'
    },

    // Messaging Actions
    {
        type: 'dm',
        label: 'Send DM',
        icon: <MessageCircle className="w-4 h-4" />,
        color: '#1D9BF0',
        category: 'action',
        subType: 'dm',
        description: 'Send direct message'
    },
    {
        type: 'sequence',
        label: 'Execute Sequence',
        icon: <Repeat className="w-4 h-4" />,
        color: '#A855F7',
        category: 'action',
        subType: 'sequence',
        description: 'Multi-step automation sequence'
    },
];

interface NodePaletteProps {
    onDragStart: (event: React.DragEvent, nodeType: string, subType: string, label: string) => void;
    onSelectTemplate: (template: WorkflowTemplate) => void;
}

const NodePalette: React.FC<NodePaletteProps> = ({ onDragStart, onSelectTemplate }) => {
    const [activeTab, setActiveTab] = useState<'nodes' | 'templates'>('templates');

    const categories = [
        { name: 'Triggers', key: 'trigger' },
        { name: 'Actions', key: 'action' },
    ];

    return (
        <div className="w-72 bg-[#1A1A1A] border-r border-[#2A2A2A] h-full flex flex-col">
            {/* Tabs */}
            <div className="flex border-b border-[#2A2A2A]">
                <button
                    onClick={() => setActiveTab('templates')}
                    className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                        activeTab === 'templates'
                            ? 'text-white bg-[#0D47A1] border-b-2 border-[#1D9BF0]'
                            : 'text-gray-400 hover:text-white hover:bg-[#2A2A2A]'
                    }`}
                >
                    <div className="flex items-center justify-center space-x-2">
                        <Layers className="w-4 h-4" />
                        <span>Templates</span>
                    </div>
                </button>
                <button
                    onClick={() => setActiveTab('nodes')}
                    className={`flex-1 px-4 py-3 text-sm font-medium transition-colors ${
                        activeTab === 'nodes'
                            ? 'text-white bg-[#0D47A1] border-b-2 border-[#1D9BF0]'
                            : 'text-gray-400 hover:text-white hover:bg-[#2A2A2A]'
                    }`}
                >
                    <div className="flex items-center justify-center space-x-2">
                        <Sparkles className="w-4 h-4" />
                        <span>Add Nodes</span>
                    </div>
                </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
                {activeTab === 'templates' ? (
                    <TemplatesPanel onSelectTemplate={onSelectTemplate} />
                ) : (
                    <div className="p-4">
                        <h3 className="text-white font-semibold mb-4">Add Nodes</h3>

                {categories.map((category) => (
                    <div key={category.key} className="mb-6">
                        <h4 className="text-xs text-gray-400 uppercase font-medium mb-2 tracking-wider">
                            {category.name}
                        </h4>
                        <div className="space-y-2">
                            {nodeTypes
                                .filter((node) => node.category === category.key)
                                .map((node, index) => (
                                    <div
                                        key={`${node.type}-${node.subType}-${index}`}
                                        draggable={true}
                                        onDragStart={(e) => {
                                            onDragStart(e, node.type, node.subType, node.label);
                                        }}
                                        className="relative flex items-center space-x-3 p-3 bg-[#121212] rounded-lg transition-all border border-transparent cursor-grab active:cursor-grabbing hover:bg-[#252525] hover:border-[#2A2A2A] hover:scale-[1.02]"
                                        style={{ borderLeftColor: node.color, borderLeftWidth: '3px' }}
                                    >
                                        <div
                                            className="p-2 rounded-lg"
                                            style={{ backgroundColor: `${node.color}15`, color: node.color }}
                                        >
                                            {node.icon}
                                        </div>
                                        <div className="flex-1">
                                            <div className="text-sm text-white font-medium">{node.label}</div>
                                            {node.description && (
                                                <div className="text-xs text-gray-400 mt-0.5">
                                                    {node.description}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ))}
                        </div>
                    </div>
                ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default NodePalette;
