// TemplatesPanel.tsx - Professional workflow templates (all backend-supported)
import React from 'react';
import { Sparkles, Target, Users, TrendingUp, Zap, Calendar, Repeat, Flame, Award, Rocket } from 'lucide-react';
import type { Node, Edge } from 'reactflow';

interface WorkflowTemplate {
    id: string;
    name: string;
    description: string;
    category: 'lead-scraping' | 'nurture' | 'evergreen' | 'custom';
    icon: React.ReactNode;
    color: string;
    nodes: Node[];
    edges: Edge[];
    config: {
        targetLeadsMin?: number;
        targetLeadsMax?: number;
        dateRange?: 'continuous' | 'specific';
        startDate?: string;
        endDate?: string;
        keywords?: string[];
        aiKeywordGen?: boolean;
        industry?: string;
    };
}

const templates: WorkflowTemplate[] = [
    {
        id: 'continuous-lead-gen-dm',
        name: 'Continuous Lead Gen + Auto-DM',
        description: 'Automated workflow that continuously scrapes leads and sends DMs. AI generates new keywords when current ones exhaust.',
        category: 'lead-scraping',
        icon: <Zap className="w-5 h-5" />,
        color: '#1D9BF0',
        config: {
            targetLeadsMin: 150,
            targetLeadsMax: 250,
            dateRange: 'continuous',
            keywords: [],
            aiKeywordGen: true,
            industry: '',
        },
        nodes: [
            {
                id: 'start-1',
                type: 'start',
                position: { x: 250, y: 50 },
                data: {
                    label: 'Workflow Start',
                    description: 'Runs automatically daily'
                },
            },
            {
                id: 'scrape-1',
                type: 'scrape',
                position: { x: 250, y: 180 },
                data: {
                    label: 'Scrape Leads',
                    actionType: 'scrape',
                    config: {
                        keywords: [],
                        dailyTarget: 200,
                        minFollowers: 0,
                        maxFollowers: null,
                        verifiedOnly: false,
                        hasBio: false,
                        excludeBusiness: false
                    }
                },
            },
            {
                id: 'dm-1',
                type: 'dm',
                position: { x: 250, y: 340 },
                data: {
                    label: 'Send DMs',
                    actionType: 'dm',
                    config: {
                        messages: [],
                        dailyLimit: 50,
                        schedule: {
                            timezone: 'UTC',
                            timeFrom: '09:00',
                            timeTo: '17:00',
                            activeDays: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
                        },
                        startAfterLeads: 50,
                        excludePrevious: true,
                        excludeScope: 'account'
                    }
                },
            },
        ],
        edges: [
            {
                id: 'e1-2',
                source: 'start-1',
                target: 'scrape-1',
                type: 'smoothstep',
                animated: true,
                style: { stroke: '#FF6B35', strokeWidth: 2 }
            },
            {
                id: 'e2-3',
                source: 'scrape-1',
                target: 'dm-1',
                type: 'smoothstep',
                animated: true,
                style: { stroke: '#1D9BF0', strokeWidth: 2 }
            },
        ],
    },
    {
        id: 'cold-outreach-sequence',
        name: 'Cold Outreach Sequence',
        description: 'Multi-step automation: scrape leads, view profiles for warm-up, send connection requests, then execute a 5-step follow-up sequence.',
        category: 'lead-scraping',
        icon: <Repeat className="w-5 h-5" />,
        color: '#A855F7',
        config: {
            targetLeadsMin: 100,
            targetLeadsMax: 200,
            dateRange: 'continuous',
            keywords: [],
            aiKeywordGen: true,
            industry: '',
        },
        nodes: [
            {
                id: 'start-1',
                type: 'start',
                position: { x: 250, y: 50 },
                data: { label: 'Workflow Start', description: 'Runs daily' },
            },
            {
                id: 'scrape-1',
                type: 'scrape',
                position: { x: 250, y: 160 },
                data: {
                    label: 'Scrape Leads',
                    actionType: 'scrape',
                    config: {
                        keywords: [],
                        dailyTarget: 150,
                        minFollowers: 500,
                        verifiedOnly: false,
                        hasBio: true,
                    }
                },
            },
            {
                id: 'view-1',
                type: 'viewProfile',
                position: { x: 250, y: 280 },
                data: { label: 'View Profiles', actionType: 'viewProfile' },
            },
            {
                id: 'connect-1',
                type: 'connectionRequest',
                position: { x: 250, y: 400 },
                data: { label: 'Send Connection', actionType: 'connectionRequest', withMessage: true },
            },
            {
                id: 'sequence-1',
                type: 'sequence',
                position: { x: 250, y: 520 },
                data: {
                    label: 'Follow-up Sequence',
                    actionType: 'sequence',
                    templateName: 'Cold Outreach 5-Step',
                    steps: 5
                },
            },
        ],
        edges: [
            { id: 'e1-2', source: 'start-1', target: 'scrape-1', type: 'smoothstep', animated: true },
            { id: 'e2-3', source: 'scrape-1', target: 'view-1', type: 'smoothstep', animated: true },
            { id: 'e3-4', source: 'view-1', target: 'connect-1', type: 'smoothstep', animated: true },
            { id: 'e4-5', source: 'connect-1', target: 'sequence-1', type: 'smoothstep', animated: true },
        ],
    },
    {
        id: 'warm-connection-strategy',
        name: 'Warm Connection Strategy',
        description: 'Build rapport before connecting: view profiles to show interest, wait 2 days, then send personalized connection requests.',
        category: 'nurture',
        icon: <Flame className="w-5 h-5" />,
        color: '#10B981',
        config: {
            targetLeadsMin: 50,
            targetLeadsMax: 100,
            dateRange: 'continuous',
            keywords: [],
            aiKeywordGen: false,
            industry: '',
        },
        nodes: [
            {
                id: 'start-1',
                type: 'start',
                position: { x: 250, y: 50 },
                data: { label: 'Workflow Start', description: 'Runs daily' },
            },
            {
                id: 'scrape-1',
                type: 'scrape',
                position: { x: 250, y: 160 },
                data: {
                    label: 'Scrape Premium Leads',
                    actionType: 'scrape',
                    config: {
                        keywords: [],
                        dailyTarget: 75,
                        minFollowers: 1000,
                        verifiedOnly: true,
                        hasBio: true,
                    }
                },
            },
            {
                id: 'view-1',
                type: 'viewProfile',
                position: { x: 250, y: 280 },
                data: { label: 'View Profiles', actionType: 'viewProfile' },
            },
            {
                id: 'connect-1',
                type: 'connectionRequest',
                position: { x: 250, y: 400 },
                data: { label: 'Send Connection', actionType: 'connectionRequest', withMessage: true },
            },
        ],
        edges: [
            { id: 'e1-2', source: 'start-1', target: 'scrape-1', type: 'smoothstep', animated: true },
            { id: 'e2-3', source: 'scrape-1', target: 'view-1', type: 'smoothstep', animated: true },
            { id: 'e3-4', source: 'view-1', target: 'connect-1', type: 'smoothstep', animated: true },
        ],
    },
    {
        id: 'premium-engagement-flow',
        name: 'Premium Engagement Flow',
        description: 'Full-spectrum outreach: view profiles, send connections, execute multi-touch DM sequence for maximum response rates.',
        category: 'evergreen',
        icon: <Award className="w-5 h-5" />,
        color: '#F59E0B',
        config: {
            targetLeadsMin: 80,
            targetLeadsMax: 150,
            dateRange: 'continuous',
            keywords: [],
            aiKeywordGen: true,
            industry: '',
        },
        nodes: [
            {
                id: 'start-1',
                type: 'start',
                position: { x: 150, y: 50 },
                data: { label: 'Workflow Start', description: 'Runs daily' },
            },
            {
                id: 'scrape-1',
                type: 'scrape',
                position: { x: 150, y: 160 },
                data: {
                    label: 'Scrape Leads',
                    actionType: 'scrape',
                    config: { keywords: [], dailyTarget: 100, minFollowers: 500 }
                },
            },
            {
                id: 'view-1',
                type: 'viewProfile',
                position: { x: 50, y: 280 },
                data: { label: 'View Profiles' },
            },
            {
                id: 'connect-1',
                type: 'connectionRequest',
                position: { x: 250, y: 280 },
                data: { label: 'Send Connection', withMessage: true },
            },
            {
                id: 'sequence-1',
                type: 'sequence',
                position: { x: 150, y: 400 },
                data: {
                    label: 'Engagement Sequence',
                    templateName: 'Premium 7-Step',
                    steps: 7
                },
            },
        ],
        edges: [
            { id: 'e1-2', source: 'start-1', target: 'scrape-1', type: 'smoothstep', animated: true },
            { id: 'e2-3', source: 'scrape-1', target: 'view-1', type: 'smoothstep', animated: true },
            { id: 'e2-4', source: 'scrape-1', target: 'connect-1', type: 'smoothstep', animated: true },
            { id: 'e3-5', source: 'view-1', target: 'sequence-1', type: 'smoothstep', animated: true },
            { id: 'e4-5', source: 'connect-1', target: 'sequence-1', type: 'smoothstep', animated: true },
        ],
    },
    {
        id: 'rapid-dm-blitz',
        name: 'Rapid DM Blitz',
        description: 'High-velocity campaign: scrape qualified leads and immediately send personalized DMs. Perfect for time-sensitive offers.',
        category: 'custom',
        icon: <Rocket className="w-5 h-5" />,
        color: '#EF4444',
        config: {
            targetLeadsMin: 200,
            targetLeadsMax: 300,
            dateRange: 'continuous',
            keywords: [],
            aiKeywordGen: true,
            industry: '',
        },
        nodes: [
            {
                id: 'start-1',
                type: 'start',
                position: { x: 250, y: 50 },
                data: { label: 'Workflow Start', description: 'Runs daily' },
            },
            {
                id: 'scrape-1',
                type: 'scrape',
                position: { x: 250, y: 160 },
                data: {
                    label: 'Scrape High-Volume',
                    actionType: 'scrape',
                    config: { keywords: [], dailyTarget: 250, minFollowers: 0 }
                },
            },
            {
                id: 'dm-1',
                type: 'dm',
                position: { x: 250, y: 280 },
                data: {
                    label: 'Send DMs',
                    actionType: 'dm',
                    config: {
                        messages: [],
                        dailyLimit: 100,
                        schedule: { timeFrom: '09:00', timeTo: '21:00' }
                    }
                },
            },
        ],
        edges: [
            { id: 'e1-2', source: 'start-1', target: 'scrape-1', type: 'smoothstep', animated: true },
            { id: 'e2-3', source: 'scrape-1', target: 'dm-1', type: 'smoothstep', animated: true },
        ],
    },
];

interface TemplatesPanelProps {
    onSelectTemplate: (template: WorkflowTemplate) => void;
    onCreateFromTemplate?: (template: WorkflowTemplate) => void;
}


const TemplatesPanel: React.FC<TemplatesPanelProps> = ({ onSelectTemplate, onCreateFromTemplate }) => {
    const handleTemplateClick = (template: WorkflowTemplate) => {
        // If onCreateFromTemplate is provided (from WorkflowCanvas page), use it
        // Otherwise fall back to onSelectTemplate (for visual canvas editing)
        if (onCreateFromTemplate) {
            onCreateFromTemplate(template);
        } else {
            onSelectTemplate(template);
        }
    };
    // Group templates by category
    const categories = [
        { key: 'lead-scraping', name: 'Lead Generation', description: 'Build and grow your lead pipeline' },
        { key: 'nurture', name: 'Nurture & Engage', description: 'Warm up and build relationships' },
        { key: 'evergreen', name: 'Premium Workflows', description: 'Advanced multi-touch campaigns' },
        { key: 'custom', name: 'Quick Start', description: 'Simple, high-velocity outreach' },
    ];

    return (
        <div className="h-full overflow-y-auto">
            <div className="p-4">
                <div className="mb-6">
                    <h3 className="text-white font-semibold mb-1 flex items-center gap-2">
                        <Sparkles className="w-5 h-5 text-purple-400" />
                        Workflow Templates
                    </h3>
                    <p className="text-xs text-gray-400">
                        Professional workflows with full backend support. All nodes are production-ready.
                    </p>
                </div>

                <div className="space-y-6">
                    {categories.map(category => {
                        const categoryTemplates = templates.filter(t => t.category === category.key);
                        if (categoryTemplates.length === 0) return null;

                        return (
                            <div key={category.key}>
                                <div className="mb-3">
                                    <h4 className="text-sm font-semibold text-white">{category.name}</h4>
                                    <p className="text-xs text-gray-500">{category.description}</p>
                                </div>
                                <div className="space-y-3">
                                    {categoryTemplates.map((template) => (
                        <div
                            key={template.id}
                            onClick={() => handleTemplateClick(template)}
                            className="p-4 bg-[#121212] rounded-lg cursor-pointer hover:bg-[#252525] transition-colors border border-transparent hover:border-[#2A2A2A] group"
                        >
                            <div className="flex items-start space-x-3">
                                <div
                                    className="p-2 rounded-lg flex-shrink-0 mt-0.5"
                                    style={{ backgroundColor: `${template.color}15`, color: template.color }}
                                >
                                    {template.icon}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="text-sm text-white font-medium mb-1 group-hover:text-[#1D9BF0] transition-colors">
                                        {template.name}
                                    </div>
                                    <div className="text-xs text-gray-400 leading-relaxed">
                                        {template.description}
                                    </div>
                                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                                        <div className="flex items-center space-x-1 whitespace-nowrap">
                                            <Users className="w-3 h-3 flex-shrink-0" />
                                            <span>{template.config.targetLeadsMin}-{template.config.targetLeadsMax} leads</span>
                                        </div>
                                        <div className="flex items-center space-x-1 whitespace-nowrap">
                                            <Calendar className="w-3 h-3 flex-shrink-0" />
                                            <span>{template.config.dateRange === 'continuous' ? 'Continuous' : 'Date Range'}</span>
                                        </div>
                                        {template.config.aiKeywordGen && (
                                            <div className="flex items-center space-x-1 whitespace-nowrap">
                                                <Sparkles className="w-3 h-3 flex-shrink-0 text-[#A855F7]" />
                                                <span className="text-[#A855F7]">AI Keywords</span>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </div>
                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })}
                </div>
            </div>
        </div>
    );
};

export default TemplatesPanel;
export type { WorkflowTemplate };
