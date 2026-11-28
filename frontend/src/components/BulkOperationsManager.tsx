import React, { useState, useEffect } from 'react';
import {
    Layers,
    Copy,
    Edit3,
    Trash2,
    Play,
    Pause,
    Square,
    Upload,
    Download,
    FileText,
    Save,
    Plus,
    Settings,
    Target,
    Users,
    MessageSquare,
    Activity,
    CheckCircle,
    XCircle,
    Clock,
    AlertTriangle,
    Zap,
    BarChart3,
    RefreshCw,
    Filter,
    Search,
    MoreHorizontal,
    Eye,
    ArrowRight,
    Shuffle,
    Database
} from 'lucide-react';
import { supabase } from '../lib/supabase';

import { API_BASE_URL } from '../config/api';

interface CampaignTemplate {
    id: string;
    name: string;
    description: string;
    template_type: 'outreach' | 'follow_up' | 'lead_scraping' | 'warmup';
    platform: string;
    is_public: boolean;
    is_favorite: boolean;
    usage_count: number;
    created_at: string;
    updated_at: string;
    template_data: {
        lead_source_config?: any;
        message_sequences?: any;
        filters?: any;
        schedule?: any;
        warmup_settings?: any;
    };
    created_by: string;
    created_by_username: string;
}

interface BulkOperation {
    id: string;
    operation_type: 'campaign_launch' | 'campaign_pause' | 'campaign_resume' | 'campaign_delete' | 'lead_export' | 'message_send' | 'status_update';
    status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
    total_items: number;
    processed_items: number;
    successful_items: number;
    failed_items: number;
    started_at?: string;
    completed_at?: string;
    error_summary?: string;
    created_by: string;
    metadata: {
        target_campaigns?: string[];
        target_leads?: string[];
        operation_data?: any;
    };
}

interface TemplateStats {
    total_templates: number;
    public_templates: number;
    private_templates: number;
    most_used: CampaignTemplate[];
    recent_templates: CampaignTemplate[];
}

const BulkOperationsManager = () => {
    const [templates, setTemplates] = useState<CampaignTemplate[]>([]);
    const [bulkOperations, setBulkOperations] = useState<BulkOperation[]>([]);
    const [templateStats, setTemplateStats] = useState<TemplateStats | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'templates' | 'operations' | 'import'>('templates');
    const [selectedTemplate, setSelectedTemplate] = useState<CampaignTemplate | null>(null);
    const [selectedOperation, setSelectedOperation] = useState<BulkOperation | null>(null);
    const [showTemplateDetails, setShowTemplateDetails] = useState(false);
    const [showOperationDetails, setShowOperationDetails] = useState(false);
    const [showNewTemplate, setShowNewTemplate] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const [typeFilter, setTypeFilter] = useState('all');
    const [platformFilter, setPlatformFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [showActions, setShowActions] = useState<string | null>(null);
    const [refreshing, setRefreshing] = useState(false);

    const [newTemplate, setNewTemplate] = useState({
        name: '',
        description: '',
        template_type: 'outreach' as CampaignTemplate['template_type'],
        platform: '',
        is_public: false,
        template_data: {}
    });

    useEffect(() => {
        fetchData();
    }, []);

    const fetchData = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const headers = {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            };

            const [templatesRes, operationsRes, statsRes] = await Promise.all([
                fetch(`${API_BASE_URL}/templates`, { headers }),
                fetch(`${API_BASE_URL}/bulk-operations`, { headers }),
                fetch(`${API_BASE_URL}/templates/stats`, { headers })
            ]);

            if (templatesRes.ok) {
                const templatesData = await templatesRes.json();
                setTemplates(templatesData);
            }

            if (operationsRes.ok) {
                const operationsData = await operationsRes.json();
                setBulkOperations(operationsData);
            }

            if (statsRes.ok) {
                const statsData = await statsRes.json();
                setTemplateStats(statsData);
            }
        } catch (error) {
            console.error('Error fetching data:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreateTemplate = async () => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/templates`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(newTemplate)
            });

            if (response.ok) {
                await fetchData();
                setShowNewTemplate(false);
                setNewTemplate({
                    name: '',
                    description: '',
                    template_type: 'outreach',
                    platform: '',
                    is_public: false,
                    template_data: {}
                });
            } else {
                const error = await response.json();
                alert(`Failed to create template: ${error.error}`);
            }
        } catch (error) {
            console.error('Error creating template:', error);
            alert('Failed to create template. Please try again.');
        }
    };

    const handleTemplateAction = async (templateId: string, action: 'duplicate' | 'favorite' | 'share' | 'delete') => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            let endpoint = `${API_BASE_URL}/templates/${templateId}`;
            let method = 'PATCH';
            let body: any = {};

            switch (action) {
                case 'duplicate':
                    endpoint = `${API_BASE_URL}/templates/${templateId}/duplicate`;
                    method = 'POST';
                    body = undefined;
                    break;
                case 'favorite':
                    const template = templates.find(t => t.id === templateId);
                    body = { is_favorite: !template?.is_favorite };
                    break;
                case 'share':
                    body = { is_public: true };
                    break;
                case 'delete':
                    method = 'DELETE';
                    body = undefined;
                    break;
            }

            const response = await fetch(endpoint, {
                method,
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: body ? JSON.stringify(body) : undefined
            });

            if (response.ok) {
                await fetchData();
                setShowActions(null);
            } else {
                const error = await response.json();
                alert(`Failed to ${action} template: ${error.error}`);
            }
        } catch (error) {
            console.error(`Error ${action} template:`, error);
            alert(`Failed to ${action} template. Please try again.`);
        }
    };

    const handleBulkOperationAction = async (operationId: string, action: 'cancel' | 'retry' | 'delete') => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            let endpoint = `${API_BASE_URL}/bulk-operations/${operationId}`;
            let method = 'PATCH';
            let body: any = {};

            switch (action) {
                case 'cancel':
                    body = { status: 'cancelled' };
                    break;
                case 'retry':
                    endpoint = `${API_BASE_URL}/bulk-operations/${operationId}/retry`;
                    method = 'POST';
                    body = undefined;
                    break;
                case 'delete':
                    method = 'DELETE';
                    body = undefined;
                    break;
            }

            const response = await fetch(endpoint, {
                method,
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: body ? JSON.stringify(body) : undefined
            });

            if (response.ok) {
                await fetchData();
                setShowActions(null);
            } else {
                const error = await response.json();
                alert(`Failed to ${action} operation: ${error.error}`);
            }
        } catch (error) {
            console.error(`Error ${action} operation:`, error);
            alert(`Failed to ${action} operation. Please try again.`);
        }
    };

    const handleImportTemplate = async (file: File) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const formData = new FormData();
            formData.append('template_file', file);

            const response = await fetch(`${API_BASE_URL}/templates/import`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
                body: formData
            });

            if (response.ok) {
                await fetchData();
                alert('Template imported successfully!');
            } else {
                const error = await response.json();
                alert(`Failed to import template: ${error.error}`);
            }
        } catch (error) {
            console.error('Error importing template:', error);
            alert('Failed to import template. Please try again.');
        }
    };

    const handleExportTemplate = async (templateId: string) => {
        try {
            const token = localStorage.getItem('access_token') || 
                          (await supabase.auth.getSession()).data.session?.access_token;

            const response = await fetch(`${API_BASE_URL}/templates/${templateId}/export`, {
                headers: {
                    'Authorization': `Bearer ${token}`,
                }
            });

            if (response.ok) {
                const blob = await response.blob();
                const url = window.URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `template-${templateId}.json`;
                a.click();
                window.URL.revokeObjectURL(url);
            }
        } catch (error) {
            console.error('Error exporting template:', error);
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'pending':
                return <Clock className="h-4 w-4 text-yellow-600" />;
            case 'running':
                return <Activity className="h-4 w-4 text-blue-600" />;
            case 'completed':
                return <CheckCircle className="h-4 w-4 text-green-600" />;
            case 'failed':
                return <XCircle className="h-4 w-4 text-red-600" />;
            case 'cancelled':
                return <Square className="h-4 w-4 text-gray-600" />;
            default:
                return <Clock className="h-4 w-4 text-gray-600" />;
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'pending':
                return 'bg-yellow-100 text-yellow-800 border-yellow-200';
            case 'running':
                return 'bg-blue-100 text-blue-800 border-blue-200';
            case 'completed':
                return 'bg-green-100 text-green-800 border-green-200';
            case 'failed':
                return 'bg-red-100 text-red-800 border-red-200';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800 border-gray-200';
            default:
                return 'bg-gray-100 text-gray-800 border-gray-200';
        }
    };

    const getTemplateTypeIcon = (type: string) => {
        switch (type) {
            case 'outreach':
                return <MessageSquare className="h-5 w-5 text-blue-600" />;
            case 'follow_up':
                return <ArrowRight className="h-5 w-5 text-green-600" />;
            case 'lead_scraping':
                return <Users className="h-5 w-5 text-purple-600" />;
            case 'warmup':
                return <Zap className="h-5 w-5 text-orange-600" />;
            default:
                return <FileText className="h-5 w-5 text-gray-600" />;
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric'
        });
    };

    const calculateProgress = (processed: number, total: number) => {
        return total > 0 ? (processed / total) * 100 : 0;
    };

    const filteredTemplates = templates.filter(template => {
        const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                             template.description.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesType = typeFilter === 'all' || template.template_type === typeFilter;
        const matchesPlatform = platformFilter === 'all' || template.platform === platformFilter;
        
        return matchesSearch && matchesType && matchesPlatform;
    });

    const filteredOperations = bulkOperations.filter(operation => {
        const matchesSearch = operation.operation_type.toLowerCase().includes(searchTerm.toLowerCase());
        const matchesStatus = statusFilter === 'all' || operation.status === statusFilter;
        
        return matchesSearch && matchesStatus;
    });

    const platforms = [...new Set(templates.map(t => t.platform))];

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Stats Overview */}
            {templateStats && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <FileText className="h-5 w-5 text-blue-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Total Templates</p>
                                <p className="text-xl font-bold text-gray-900">{templateStats.total_templates}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Database className="h-5 w-5 text-green-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Public Templates</p>
                                <p className="text-xl font-bold text-gray-900">{templateStats.public_templates}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Settings className="h-5 w-5 text-purple-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Private Templates</p>
                                <p className="text-xl font-bold text-gray-900">{templateStats.private_templates}</p>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white p-4 rounded-lg border border-gray-200">
                        <div className="flex items-center">
                            <Activity className="h-5 w-5 text-orange-600 mr-2" />
                            <div>
                                <p className="text-sm font-medium text-gray-600">Active Operations</p>
                                <p className="text-xl font-bold text-gray-900">
                                    {bulkOperations.filter(op => op.status === 'running').length}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Tabs */}
            <div className="bg-white rounded-lg border border-gray-200">
                <div className="flex border-b border-gray-200">
                    <button
                        onClick={() => setActiveTab('templates')}
                        className={`px-6 py-3 text-sm font-medium border-b-2 ${
                            activeTab === 'templates'
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <FileText className="h-4 w-4 inline mr-2" />
                        Campaign Templates ({templates.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('operations')}
                        className={`px-6 py-3 text-sm font-medium border-b-2 ${
                            activeTab === 'operations'
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <Layers className="h-4 w-4 inline mr-2" />
                        Bulk Operations ({bulkOperations.length})
                    </button>
                    <button
                        onClick={() => setActiveTab('import')}
                        className={`px-6 py-3 text-sm font-medium border-b-2 ${
                            activeTab === 'import'
                                ? 'border-blue-600 text-blue-600'
                                : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                    >
                        <Upload className="h-4 w-4 inline mr-2" />
                        Import/Export
                    </button>
                </div>

                {/* Filters */}
                <div className="p-6 border-b border-gray-200">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
                        <div className="flex items-center space-x-4">
                            <div className="relative">
                                <Search className="h-4 w-4 absolute left-3 top-3 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder={activeTab === 'templates' ? 'Search templates...' : 'Search operations...'}
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className="pl-10 pr-4 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>

                            {activeTab === 'templates' ? (
                                <>
                                    <select
                                        value={typeFilter}
                                        onChange={(e) => setTypeFilter(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="all">All Types</option>
                                        <option value="outreach">Outreach</option>
                                        <option value="follow_up">Follow Up</option>
                                        <option value="lead_scraping">Lead Scraping</option>
                                        <option value="warmup">Warmup</option>
                                    </select>

                                    <select
                                        value={platformFilter}
                                        onChange={(e) => setPlatformFilter(e.target.value)}
                                        className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="all">All Platforms</option>
                                        {platforms.map(platform => (
                                            <option key={platform} value={platform}>
                                                {platform.charAt(0).toUpperCase() + platform.slice(1)}
                                            </option>
                                        ))}
                                    </select>
                                </>
                            ) : (
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="all">All Statuses</option>
                                    <option value="pending">Pending</option>
                                    <option value="running">Running</option>
                                    <option value="completed">Completed</option>
                                    <option value="failed">Failed</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            )}
                        </div>

                        <div className="flex items-center space-x-2">
                            <button
                                onClick={fetchData}
                                disabled={refreshing}
                                className="inline-flex items-center px-3 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                            >
                                <RefreshCw className={`h-4 w-4 mr-2 ${refreshing ? 'animate-spin' : ''}`} />
                                Refresh
                            </button>

                            {activeTab === 'templates' && (
                                <button
                                    onClick={() => setShowNewTemplate(true)}
                                    className="inline-flex items-center px-3 py-2 border border-transparent text-sm font-medium rounded-md text-white bg-blue-600 hover:bg-blue-700"
                                >
                                    <Plus className="h-4 w-4 mr-2" />
                                    Create Template
                                </button>
                            )}
                        </div>
                    </div>
                </div>

                {/* Content */}
                {activeTab === 'templates' ? (
                    // Templates Grid
                    <div className="p-6">
                        {filteredTemplates.length === 0 ? (
                            <div className="text-center py-12">
                                <FileText className="mx-auto h-12 w-12 text-gray-400" />
                                <h3 className="mt-2 text-sm font-medium text-gray-900">No templates found</h3>
                                <p className="mt-1 text-sm text-gray-500">
                                    {templates.length === 0 
                                        ? "Create your first campaign template to get started."
                                        : "Try adjusting your search or filters."
                                    }
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                                {filteredTemplates.map((template) => (
                                    <div key={template.id} className="border border-gray-200 rounded-lg p-6 hover:shadow-md transition-shadow">
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="flex items-center">
                                                {getTemplateTypeIcon(template.template_type)}
                                                <div className="ml-3">
                                                    <h4 className="text-lg font-medium text-gray-900">{template.name}</h4>
                                                    <p className="text-sm text-gray-500 capitalize">
                                                        {template.template_type.replace('_', ' ')} • {template.platform}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center space-x-1">
                                                {template.is_public && (
                                                    <span className="inline-flex items-center px-2 py-1 rounded text-xs font-medium bg-green-100 text-green-800">
                                                        Public
                                                    </span>
                                                )}
                                                {template.is_favorite && (
                                                    <span className="text-yellow-500">★</span>
                                                )}
                                            </div>
                                        </div>

                                        <p className="text-sm text-gray-600 mb-4 line-clamp-3">
                                            {template.description}
                                        </p>

                                        <div className="flex items-center justify-between text-xs text-gray-500 mb-4">
                                            <span>Used {template.usage_count} times</span>
                                            <span>{formatDate(template.updated_at)}</span>
                                        </div>

                                        <div className="flex justify-between items-center pt-4 border-t">
                                            <div className="flex space-x-2">
                                                <button
                                                    onClick={() => {
                                                        setSelectedTemplate(template);
                                                        setShowTemplateDetails(true);
                                                    }}
                                                    className="text-blue-600 hover:text-blue-700 text-sm font-medium"
                                                >
                                                    View Details
                                                </button>
                                            </div>
                                            
                                            <div className="relative">
                                                <button
                                                    onClick={() => setShowActions(showActions === template.id ? null : template.id)}
                                                    className="inline-flex items-center p-1 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </button>

                                                {showActions === template.id && (
                                                    <div className="absolute right-0 bottom-8 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-10">
                                                        <div className="py-1">
                                                            <button
                                                                onClick={() => handleTemplateAction(template.id, 'duplicate')}
                                                                className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                            >
                                                                <Copy className="h-4 w-4 mr-2" />
                                                                Duplicate
                                                            </button>
                                                            
                                                            <button
                                                                onClick={() => handleTemplateAction(template.id, 'favorite')}
                                                                className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                            >
                                                                <Zap className="h-4 w-4 mr-2" />
                                                                {template.is_favorite ? 'Remove Favorite' : 'Add to Favorites'}
                                                            </button>

                                                            <button
                                                                onClick={() => handleExportTemplate(template.id)}
                                                                className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                            >
                                                                <Download className="h-4 w-4 mr-2" />
                                                                Export Template
                                                            </button>

                                                            {!template.is_public && (
                                                                <button
                                                                    onClick={() => handleTemplateAction(template.id, 'share')}
                                                                    className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                >
                                                                    <Database className="h-4 w-4 mr-2" />
                                                                    Make Public
                                                                </button>
                                                            )}

                                                            <div className="border-t border-gray-100 my-1"></div>

                                                            <button
                                                                onClick={() => {
                                                                    if (confirm('Are you sure you want to delete this template?')) {
                                                                        handleTemplateAction(template.id, 'delete');
                                                                    }
                                                                }}
                                                                className="flex items-center px-4 py-2 text-sm text-red-700 hover:bg-red-50 w-full text-left"
                                                            >
                                                                <Trash2 className="h-4 w-4 mr-2" />
                                                                Delete Template
                                                            </button>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                ) : activeTab === 'operations' ? (
                    // Bulk Operations Table
                    <div className="overflow-x-auto">
                        {filteredOperations.length === 0 ? (
                            <div className="text-center py-12">
                                <Layers className="mx-auto h-12 w-12 text-gray-400" />
                                <h3 className="mt-2 text-sm font-medium text-gray-900">No operations found</h3>
                                <p className="mt-1 text-sm text-gray-500">
                                    {bulkOperations.length === 0 
                                        ? "No bulk operations have been run yet."
                                        : "Try adjusting your search or filters."
                                    }
                                </p>
                            </div>
                        ) : (
                            <table className="min-w-full divide-y divide-gray-200">
                                <thead className="bg-gray-50">
                                    <tr>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Operation
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Status
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Progress
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Success Rate
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Started
                                        </th>
                                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                            Actions
                                        </th>
                                    </tr>
                                </thead>
                                <tbody className="bg-white divide-y divide-gray-200">
                                    {filteredOperations.map((operation) => (
                                        <tr key={operation.id} className="hover:bg-gray-50">
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div>
                                                    <div className="text-sm font-medium text-gray-900 capitalize">
                                                        {operation.operation_type.replace('_', ' ')}
                                                    </div>
                                                    <div className="text-sm text-gray-500">
                                                        {operation.total_items} items
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getStatusColor(operation.status)}`}>
                                                    {getStatusIcon(operation.status)}
                                                    <span className="ml-1 capitalize">{operation.status}</span>
                                                </span>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="w-full bg-gray-200 rounded-full h-2">
                                                    <div 
                                                        className="bg-blue-600 h-2 rounded-full" 
                                                        style={{ width: `${calculateProgress(operation.processed_items, operation.total_items)}%` }}
                                                    ></div>
                                                </div>
                                                <div className="text-xs text-gray-500 mt-1">
                                                    {operation.processed_items} / {operation.total_items}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                                                <div>
                                                    <div className="text-sm font-medium">
                                                        {operation.processed_items > 0 
                                                            ? ((operation.successful_items / operation.processed_items) * 100).toFixed(1)
                                                            : '0'
                                                        }%
                                                    </div>
                                                    <div className="text-xs text-gray-500">
                                                        {operation.successful_items} / {operation.processed_items} successful
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {operation.started_at && formatDate(operation.started_at)}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                                                <div className="relative">
                                                    <button
                                                        onClick={() => setShowActions(showActions === operation.id ? null : operation.id)}
                                                        className="inline-flex items-center p-2 text-gray-400 hover:text-gray-600 rounded-full hover:bg-gray-100"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </button>

                                                    {showActions === operation.id && (
                                                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-md shadow-lg border border-gray-200 z-10">
                                                            <div className="py-1">
                                                                <button
                                                                    onClick={() => {
                                                                        setSelectedOperation(operation);
                                                                        setShowOperationDetails(true);
                                                                        setShowActions(null);
                                                                    }}
                                                                    className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                >
                                                                    <Eye className="h-4 w-4 mr-2" />
                                                                    View Details
                                                                </button>

                                                                {operation.status === 'running' && (
                                                                    <button
                                                                        onClick={() => handleBulkOperationAction(operation.id, 'cancel')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <Square className="h-4 w-4 mr-2" />
                                                                        Cancel Operation
                                                                    </button>
                                                                )}

                                                                {operation.status === 'failed' && (
                                                                    <button
                                                                        onClick={() => handleBulkOperationAction(operation.id, 'retry')}
                                                                        className="flex items-center px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 w-full text-left"
                                                                    >
                                                                        <RefreshCw className="h-4 w-4 mr-2" />
                                                                        Retry Operation
                                                                    </button>
                                                                )}

                                                                <div className="border-t border-gray-100 my-1"></div>

                                                                <button
                                                                    onClick={() => {
                                                                        if (confirm('Are you sure you want to delete this operation?')) {
                                                                            handleBulkOperationAction(operation.id, 'delete');
                                                                        }
                                                                    }}
                                                                    className="flex items-center px-4 py-2 text-sm text-red-700 hover:bg-red-50 w-full text-left"
                                                                >
                                                                    <Trash2 className="h-4 w-4 mr-2" />
                                                                    Delete Operation
                                                                </button>
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                ) : (
                    // Import/Export Tab
                    <div className="p-6">
                        <div className="max-w-2xl">
                            <div className="space-y-8">
                                {/* Import Templates */}
                                <div>
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Import Templates</h3>
                                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6">
                                        <div className="text-center">
                                            <Upload className="mx-auto h-12 w-12 text-gray-400" />
                                            <div className="mt-4">
                                                <label htmlFor="template-upload" className="cursor-pointer">
                                                    <span className="text-base font-medium text-blue-600 hover:text-blue-500">
                                                        Upload template file
                                                    </span>
                                                    <input
                                                        id="template-upload"
                                                        type="file"
                                                        className="sr-only"
                                                        accept=".json"
                                                        onChange={(e) => {
                                                            const file = e.target.files?.[0];
                                                            if (file) handleImportTemplate(file);
                                                        }}
                                                    />
                                                </label>
                                                <p className="text-sm text-gray-500">or drag and drop</p>
                                            </div>
                                            <p className="text-xs text-gray-500 mt-2">
                                                JSON files only, up to 10MB
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Export Options */}
                                <div>
                                    <h3 className="text-lg font-medium text-gray-900 mb-4">Export Options</h3>
                                    <div className="space-y-4">
                                        <div className="border border-gray-200 rounded-lg p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-medium text-gray-900">All Templates</h4>
                                                    <p className="text-sm text-gray-500">Export all your campaign templates</p>
                                                </div>
                                                <button className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-sm font-medium rounded text-gray-700 bg-white hover:bg-gray-50">
                                                    <Download className="h-4 w-4 mr-1" />
                                                    Export
                                                </button>
                                            </div>
                                        </div>

                                        <div className="border border-gray-200 rounded-lg p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-medium text-gray-900">Favorite Templates</h4>
                                                    <p className="text-sm text-gray-500">Export only your favorite templates</p>
                                                </div>
                                                <button className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-sm font-medium rounded text-gray-700 bg-white hover:bg-gray-50">
                                                    <Download className="h-4 w-4 mr-1" />
                                                    Export
                                                </button>
                                            </div>
                                        </div>

                                        <div className="border border-gray-200 rounded-lg p-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h4 className="text-sm font-medium text-gray-900">Operation History</h4>
                                                    <p className="text-sm text-gray-500">Export bulk operation logs</p>
                                                </div>
                                                <button className="inline-flex items-center px-3 py-1.5 border border-gray-300 text-sm font-medium rounded text-gray-700 bg-white hover:bg-gray-50">
                                                    <Download className="h-4 w-4 mr-1" />
                                                    Export
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Create Template Modal */}
            {showNewTemplate && (
                <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
                    <div className="relative top-20 mx-auto p-5 border w-96 shadow-lg rounded-md bg-white">
                        <div className="mt-3">
                            <h3 className="text-lg font-medium text-gray-900 mb-4">Create New Template</h3>
                            
                            <div className="space-y-4">
                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                                    <input
                                        type="text"
                                        value={newTemplate.name}
                                        onChange={(e) => setNewTemplate({...newTemplate, name: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        placeholder="Template name"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                                    <textarea
                                        value={newTemplate.description}
                                        onChange={(e) => setNewTemplate({...newTemplate, description: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                        rows={3}
                                        placeholder="Template description"
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                                    <select
                                        value={newTemplate.template_type}
                                        onChange={(e) => setNewTemplate({...newTemplate, template_type: e.target.value as any})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="outreach">Outreach</option>
                                        <option value="follow_up">Follow Up</option>
                                        <option value="lead_scraping">Lead Scraping</option>
                                        <option value="warmup">Warmup</option>
                                    </select>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-gray-700 mb-1">Platform</label>
                                    <select
                                        value={newTemplate.platform}
                                        onChange={(e) => setNewTemplate({...newTemplate, platform: e.target.value})}
                                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                                    >
                                        <option value="">Select Platform</option>
                                        <option value="twitter">Twitter/X</option>
                                        <option value="instagram">Instagram</option>
                                    </select>
                                </div>

                                <div className="flex items-center">
                                    <input
                                        type="checkbox"
                                        id="is_public"
                                        checked={newTemplate.is_public}
                                        onChange={(e) => setNewTemplate({...newTemplate, is_public: e.target.checked})}
                                        className="rounded border-gray-300"
                                    />
                                    <label htmlFor="is_public" className="ml-2 text-sm text-gray-700">
                                        Make this template public
                                    </label>
                                </div>
                            </div>
                            
                            <div className="flex justify-end space-x-3 mt-6">
                                <button
                                    onClick={() => setShowNewTemplate(false)}
                                    className="px-4 py-2 border border-gray-300 text-gray-700 rounded-md hover:bg-gray-50"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={handleCreateTemplate}
                                    disabled={!newTemplate.name || !newTemplate.platform}
                                    className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    Create Template
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default BulkOperationsManager;