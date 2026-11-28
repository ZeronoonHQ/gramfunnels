// WorkflowBuilder.tsx - Zapier-like visual workflow builder
import React, { useState, useEffect } from 'react';
import {
    ArrowLeft,
    Save,
    Play,
    Zap,
    Users,
    Hash,
    MessageCircle,
    HelpCircle,
    Sparkles,
    Calendar
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { API_BASE_URL } from '../config/api';
import { useToast } from '../contexts/ToastContext';
import WorkflowNode from '../components/WorkflowNode';
import type { WorkflowNodeData } from '../components/WorkflowNode';
import WorkflowNodeConfig from '../components/WorkflowNodeConfig';

const WorkflowBuilder: React.FC = () => {
    const navigate = useNavigate();
    const { id } = useParams();
    const { success: showSuccessToast, error: showErrorToast } = useToast();

    const [workflowName, setWorkflowName] = useState('Untitled Workflow');
    const [selectedAccount, setSelectedAccount] = useState<any>(null);
    const [socialAccounts, setSocialAccounts] = useState<any[]>([]);
    const [nodes, setNodes] = useState<WorkflowNodeData[]>([
        {
            id: 'trigger-1',
            type: 'trigger',
            title: 'New lead triaged',
            subtitle: 'When a lead scraping campaign completes',
            icon: <Users className="w-3 h-3" />,
            configured: false,
            color: '#1D9BF0'
        }
    ]);
    const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
    const [showConfig, setShowConfig] = useState(false);
    const [loading, setLoading] = useState(false);
    const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
    const [endDate, setEndDate] = useState('');

    // Fetch social accounts
    useEffect(() => {
        fetchSocialAccounts();
    }, []);

    const fetchSocialAccounts = async () => {
        try {
            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const response = await fetch(`${API_BASE_URL}/social-accounts`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            });

            if (response.ok) {
                const accounts = await response.json();
                const activeAccounts = accounts.filter((acc: any) => acc.status === 'active');
                setSocialAccounts(activeAccounts);
                if (activeAccounts.length > 0) {
                    setSelectedAccount(activeAccounts[0]);
                }
            }
        } catch (error) {
            console.error('Error fetching accounts:', error);
        }
    };

    const handleNodeClick = (nodeId: string) => {
        setSelectedNodeId(nodeId);
        setShowConfig(true);
    };

    const handleAddNode = (afterNodeId: string) => {
        const newNode: WorkflowNodeData = {
            id: `action-${Date.now()}`,
            type: 'action',
            title: 'Lead scraping campaign',
            subtitle: 'Scrape leads from Twitter',
            icon: <Hash className="w-3 h-3" />,
            configured: false,
            color: '#FF6B35'
        };

        const index = nodes.findIndex(n => n.id === afterNodeId);
        const newNodes = [...nodes];
        newNodes.splice(index + 1, 0, newNode);
        setNodes(newNodes);
    };

    const handleSaveNodeConfig = (nodeId: string, config: any) => {
        setNodes(nodes.map(node =>
            node.id === nodeId
                ? { ...node, configured: true, ...config }
                : node
        ));
    };

    const handleSaveWorkflow = async () => {
        try {
            setLoading(true);

            // Validate
            if (!workflowName.trim()) {
                showErrorToast('Please enter a workflow name');
                return;
            }

            if (!selectedAccount) {
                showErrorToast('Please select a social media account');
                return;
            }

            const triggerNode = nodes.find(n => n.type === 'trigger');
            if (!triggerNode || !triggerNode.configured) {
                showErrorToast('Please configure the trigger step');
                return;
            }

            // Get keywords from configured trigger
            const keywords = (triggerNode as any).keywords?.filter((k: string) => k.trim()) || [];
            if (keywords.length === 0) {
                showErrorToast('Please add at least one keyword');
                return;
            }

            const { data: { session } } = await supabase.auth.getSession();
            const token = session?.access_token;

            const payload = {
                name: workflowName,
                account_id: selectedAccount.id,
                platform: selectedAccount.platforms?.name || 'twitter',
                initial_keywords: keywords,
                target_leads_min: (triggerNode as any).target_leads_min || 50,
                target_leads_max: (triggerNode as any).target_leads_max || 100,
                target_period: (triggerNode as any).target_period || 'daily',
                start_date: startDate,
                end_date: endDate || null,
                ai_enabled: true,
                max_keywords: 20,
                keyword_rotation_strategy: 'performance'
            };

            const response = await fetch(`${API_BASE_URL}/workflows`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(payload)
            });

            if (response.ok) {
                showSuccessToast('Workflow created successfully!');
                navigate('/workflows');
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to create workflow');
            }
        } catch (error: any) {
            console.error('Error saving workflow:', error);
            showErrorToast(error.message || 'Failed to save workflow');
        } finally {
            setLoading(false);
        }
    };

    const selectedNode = nodes.find(n => n.id === selectedNodeId);

    return (
        <div className="min-h-screen bg-[#121212] flex flex-col">
            {/* Top Bar */}
            <div className="bg-[#1A1A1A] border-b border-[#333333] px-6 py-4">
                <div className="flex items-center justify-between max-w-7xl mx-auto">
                    <div className="flex items-center space-x-4">
                        <button
                            onClick={() => navigate('/workflows')}
                            className="p-2 hover:bg-[#2A2A2A] rounded-lg transition-colors"
                        >
                            <ArrowLeft className="w-5 h-5 text-[#808080]" />
                        </button>

                        <div className="flex items-center space-x-3">
                            <div className="p-2 bg-[#1D9BF0]/10 rounded-lg">
                                <Zap className="w-5 h-5 text-[#1D9BF0]" />
                            </div>
                            <input
                                type="text"
                                value={workflowName}
                                onChange={(e) => setWorkflowName(e.target.value)}
                                className="text-xl font-semibold text-white bg-transparent border-none focus:outline-none"
                                placeholder="Workflow Name"
                            />
                        </div>
                    </div>

                    <div className="flex items-center space-x-3">
                        <button
                            onClick={handleSaveWorkflow}
                            disabled={loading}
                            className="flex items-center space-x-2 px-4 py-2 bg-[#2A2A2A] hover:bg-[#333333] text-white rounded-lg transition-colors"
                        >
                            <Save className="w-4 h-4" />
                            <span>Save Draft</span>
                        </button>

                        <button
                            onClick={handleSaveWorkflow}
                            disabled={loading}
                            className="flex items-center space-x-2 px-4 py-2 bg-[#16A34A] hover:bg-[#15803D] text-white rounded-lg transition-colors font-medium"
                        >
                            <Play className="w-4 h-4" />
                            <span>Publish & Start</span>
                        </button>
                    </div>
                </div>
            </div>

            {/* Main Content Area */}
            <div className="flex-1 overflow-hidden flex">
                {/* Canvas Area */}
                <div className="flex-1 overflow-y-auto py-12">
                    <div className="max-w-4xl mx-auto px-6">
                        {/* Workflow Settings Card */}
                        <div className="mb-12 bg-[#1A1A1A] border border-[#333333] rounded-xl p-6">
                            <h3 className="text-lg font-semibold text-white mb-4">Workflow Settings</h3>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                        Social Media Account
                                    </label>
                                    <select
                                        value={selectedAccount?.id || ''}
                                        onChange={(e) => {
                                            const account = socialAccounts.find(a => a.id === e.target.value);
                                            setSelectedAccount(account);
                                        }}
                                        className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                    >
                                        {socialAccounts.map(account => (
                                            <option key={account.id} value={account.id}>
                                                @{account.username} ({account.platforms?.display_name || 'Twitter'})
                                            </option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                        Start Date
                                    </label>
                                    <input
                                        type="date"
                                        value={startDate}
                                        min={new Date().toISOString().split('T')[0]}
                                        onChange={(e) => setStartDate(e.target.value)}
                                        className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                    />
                                </div>

                                <div className="col-span-2">
                                    <label className="block text-sm font-medium text-[#CCCCCC] mb-2">
                                        End Date (Optional)
                                    </label>
                                    <input
                                        type="date"
                                        value={endDate}
                                        min={startDate}
                                        onChange={(e) => setEndDate(e.target.value)}
                                        className="w-full px-3 py-2 bg-[#2A2A2A] border border-[#333333] rounded-lg text-white focus:border-[#1D9BF0] focus:outline-none"
                                    />
                                    <p className="text-xs text-[#808080] mt-1">
                                        Leave blank to run forever
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Workflow Nodes */}
                        <div className="flex flex-col items-center space-y-0">
                            {nodes.map((node, index) => (
                                <WorkflowNode
                                    key={node.id}
                                    node={node}
                                    onClick={() => handleNodeClick(node.id)}
                                    onAddBelow={() => handleAddNode(node.id)}
                                    showAddButton={index === nodes.length - 1}
                                />
                            ))}
                        </div>

                        {/* Helper Info */}
                        <div className="mt-12 p-6 bg-[#1D9BF0]/10 border border-[#1D9BF0]/20 rounded-xl">
                            <div className="flex items-start space-x-3">
                                <Sparkles className="w-5 h-5 text-[#1D9BF0] flex-shrink-0 mt-0.5" />
                                <div>
                                    <h4 className="font-medium text-white mb-1">AI-Powered Workflow</h4>
                                    <p className="text-sm text-[#808080]">
                                        This workflow will automatically generate related keywords and adjust campaign intensity based on performance to keep collecting leads forever.
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Configuration Sidebar */}
                {showConfig && selectedNode && (
                    <WorkflowNodeConfig
                        nodeId={selectedNode.id}
                        nodeType={selectedNode.type}
                        onClose={() => setShowConfig(false)}
                        onSave={(config) => handleSaveNodeConfig(selectedNode.id, config)}
                        initialConfig={selectedNode}
                    />
                )}
            </div>
        </div>
    );
};

export default WorkflowBuilder;
