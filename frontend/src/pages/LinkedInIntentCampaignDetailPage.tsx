import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { DashboardPageLayout } from '../components/DashboardPageLayout';
import { supabase } from '../lib/supabase';
import {
    ArrowLeft,
    Play,
    Pause,
    Trash2,
    Settings,
    Users,
    MessageCircle,
    TrendingUp,
    Target,
    Plus,
    ExternalLink,
    Clock,
    BarChart3,
    Loader2,
    ChevronDown,
    ThumbsUp,
    Link2,
    Search,
    Download,
    Filter,
    X,
    Check
} from 'lucide-react';
import { useToast } from '../contexts/ToastContext';
import { LinkedInIntentLeadDeleteModal } from '../components/LinkedInIntentLeadDeleteModal';

const DEFAULT_AI_PROMPT = `You are a LinkedIn outreach specialist. Your job is to write a short, personalized LinkedIn connection request message.

Rules:
1. Keep the message under 200 characters (LinkedIn limit).
2. Start with the person's first name.
3. Be professional but warm - not salesy or generic.
4. Reference something specific from the person's profile (role, company, skills, recent work).
5. Don't mention you saw their engagement or that you're using AI.
6. End with a clear, low-friction reason to connect.
7. Never use filler phrases like "I came across your profile" or "I'd love to connect".
8. Write only the message - no subject line, no greeting prefix, no signature.
9. Use only plain ASCII characters - no em dashes, curly quotes, or special unicode punctuation.`;
import OutreachStatsCard from '../components/OutreachStatsCard';
import OutreachQueueCard from '../components/OutreachQueueCard';
import OutreachPreQueuePanel from '../components/OutreachPreQueuePanel';
import { CampaignSenderAccountsManager } from '../components/CampaignSenderAccountsManager';
import { AddSourceModal } from '../components/AddSourceModal';

interface CampaignData {
    id: string;
    name: string;
    description: string;
    status: string;
    created_at: string;
    updated_at: string;
    total_posts_tracked: number;
    total_events_collected: number;
    total_leads_generated: number;
    qualified_leads?: number;
    scoring_threshold: number;
    check_frequency_minutes: number;
    max_post_age_days: number;
    next_check_at: string | null;
    last_run_at: string | null;
    max_posts_per_source_per_run?: number;
    max_comments_per_post?: number;
    max_reactions_per_post?: number;
    // Outreach fields
    enable_outreach?: boolean;
    sender_account_id?: string | null;
    outreach_config?: {
        auto_send_followup?: boolean;
        followup_delay_days?: number;
        max_pending_invites?: number;
    };
    // AI Personalization fields
    ai_personalization_enabled?: boolean;
    ai_personalization_prompt?: string | null;
    // Dedup config
    dedup_config?: {
        mode: 'none' | 'all_contacted' | 'specific_campaigns';
        exclude_campaign_ids?: string[];
    };
}

interface Source {
    id: string;
    source_type: string;
    source_value: string;
    posts_discovered: number;
    is_active: boolean;
    created_at: string;
}

interface Lead {
    id: string;
    name: string;
    headline: string;
    profile_url: string;
    profile_picture_url?: string;
    intent_score: number;
    total_comments: number;
    total_reactions: number;
    status: string;
    created_at: string;
    score_breakdown?: {
        detailed?: {
            engagementsByPost?: Array<{
                tracked_post_id: string;
                post_details?: {
                    post_url?: string;
                    post_text?: string;
                    author_name?: string;
                };
                comments: Array<{
                    text: string;
                    timestamp: string;
                }>;
                reactions: Array<{
                    type: string;
                    timestamp: string;
                }>;
                total_engagements: number;
            }>;
        };
    };
}

export default function LinkedInIntentCampaignDetailPage() {
    const { campaignId } = useParams<{ campaignId: string }>();
    const navigate = useNavigate();
    const toast = useToast();

    const [campaign, setCampaign] = useState<CampaignData | null>(null);
    const [sources, setSources] = useState<Source[]>([]);
    const [leads, setLeads] = useState<Lead[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'overview' | 'sources' | 'leads' | 'outreach' | 'dedup' | 'personalization'>('overview');
    const [actionLoading, setActionLoading] = useState(false);
    const [isManualRunning, setIsManualRunning] = useState(false);

    // Delete modal state
    const [deleteModalOpen, setDeleteModalOpen] = useState(false);
    const [selectedLead, setSelectedLead] = useState<Lead | null>(null);

    // Expanded leads state (for showing engagement details)
    const [expandedLeads, setExpandedLeads] = useState<Set<string>>(new Set());

    // AI Test state
    const [testProfileUrl, setTestProfileUrl] = useState('');
    const [testResult, setTestResult] = useState<{ message: string; profile: any; characterCount: number; model: string } | null>(null);
    const [isTestingAI, setIsTestingAI] = useState(false);

    // Deduplication tab state
    const [dedupConfig, setDedupConfig] = useState<{ mode: 'none' | 'all_contacted' | 'specific_campaigns'; exclude_campaign_ids?: string[] }>({ mode: 'none' });
    const [excludedCount, setExcludedCount] = useState(0);
    const [dedupCsvFile, setDedupCsvFile] = useState<File | null>(null);
    const [dedupCsvColumns, setDedupCsvColumns] = useState<string[]>([]);
    const [dedupCsvSelectedColumn, setDedupCsvSelectedColumn] = useState('');
    const [dedupCsvParsedProfiles, setDedupCsvParsedProfiles] = useState<string[]>([]);
    const [archiveMatching, setArchiveMatching] = useState(true);
    const [isImporting, setIsImporting] = useState(false);
    const [isDedupSaving, setIsDedupSaving] = useState(false);
    const [dedupSaved, setDedupSaved] = useState(false);

    // Personalization prompt state
    const [promptValue, setPromptValue] = useState('');
    const [promptSaving, setPromptSaving] = useState(false);
    const [promptSaved, setPromptSaved] = useState(false);
    const [isPromptCustom, setIsPromptCustom] = useState(false);
    const [showRegenerateModal, setShowRegenerateModal] = useState(false);
    const [isAdmin, setIsAdmin] = useState(false);
    const [isGeneratingNow, setIsGeneratingNow] = useState(false);

    // Collapsible sections
    const [showConfiguration, setShowConfiguration] = useState(false);
    const [showSchedule, setShowSchedule] = useState(false);

    // Add Lead state
    const [showAddLeadModal, setShowAddLeadModal] = useState(false);
    const [addLeadForm, setAddLeadForm] = useState({
        linkedin_profile_url: '',
        full_name: '',
        company: '',
        title: ''
    });
    const [isAddingLead, setIsAddingLead] = useState(false);

    // Search and filter state
    const [searchTerm, setSearchTerm] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [filters, setFilters] = useState({
        minComments: '',
        minReactions: '',
        minIntentScore: '',
        status: 'all' as 'all' | 'qualified' | 'contacted' | 'archived'
    });

    // Add Source modal state
    const [showAddSourceModal, setShowAddSourceModal] = useState(false);

    const toggleLeadExpanded = (leadId: string) => {
        setExpandedLeads(prev => {
            const newSet = new Set(prev);
            if (newSet.has(leadId)) {
                newSet.delete(leadId);
            } else {
                newSet.add(leadId);
            }
            return newSet;
        });
    };

    useEffect(() => {
        if (campaignId) {
            loadCampaignData();
        }
    }, [campaignId]);

    useEffect(() => {
        if (activeTab === 'dedup' && campaign) {
            fetchExcludedCount();
        }
    }, [activeTab, campaign?.id]);

    const loadCampaignData = async () => {
        try {
            setIsLoading(true);
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            // Check admin role
            if (session?.user?.id) {
                const { data: profile } = await supabase
                    .from('user_profiles')
                    .select('role')
                    .eq('id', session.user.id)
                    .single();
                setIsAdmin(profile?.role === 'admin');
            }

            // Load campaign details
            const campaignResponse = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}`, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (campaignResponse.ok) {
                const campaignData = await campaignResponse.json();
                setCampaign(campaignData);
                if (campaignData.dedup_config) {
                    setDedupConfig(campaignData.dedup_config);
                }
                const customPrompt = campaignData.ai_personalization_prompt;
                setPromptValue(customPrompt ?? DEFAULT_AI_PROMPT);
                setIsPromptCustom(!!customPrompt);
            }

            // Load sources
            const sourcesResponse = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/sources`, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (sourcesResponse.ok) {
                const sourcesData = await sourcesResponse.json();
                setSources(sourcesData);
            }

            // Load leads
            const leadsResponse = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/leads`, {
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (leadsResponse.ok) {
                const leadsData = await leadsResponse.json();
                setLeads(leadsData.leads || []);
            }

        } catch (error) {
            console.error('Error loading campaign data:', error);
            toast.error('Failed to load campaign data');
        } finally {
            setIsLoading(false);
        }
    };

    const handleStartCampaign = async () => {
        try {
            setActionLoading(true);
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            // Use resume endpoint for paused campaigns, start for draft
            const endpoint = campaign?.status === 'paused' ? 'resume' : 'start';
            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/${endpoint}`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (response.ok) {
                const result = await response.json();
                // Use the message from the backend or fallback
                const message = result.message || (campaign?.status === 'paused'
                    ? 'Campaign resumed successfully!'
                    : 'Campaign started successfully!');
                toast.success(message);
                loadCampaignData();
            } else {
                const errorData = await response.json();
                throw new Error(errorData.error || 'Failed to start campaign');
            }
        } catch (error: any) {
            console.error('Error starting campaign:', error);
            toast.error(error.message || 'Failed to start campaign');
        } finally {
            setActionLoading(false);
        }
    };

    const handlePauseCampaign = async () => {
        try {
            setActionLoading(true);
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/pause`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (response.ok) {
                toast.success('Campaign paused');
                loadCampaignData();
            } else {
                throw new Error('Failed to pause campaign');
            }
        } catch (error: any) {
            console.error('Error pausing campaign:', error);
            toast.error(error.message || 'Failed to pause campaign');
        } finally {
            setActionLoading(false);
        }
    };

    const handleDeleteCampaign = async () => {
        if (!confirm('Are you sure you want to delete this campaign? This action cannot be undone.')) {
            return;
        }

        try {
            setActionLoading(true);
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}`, {
                method: 'DELETE',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (response.ok) {
                toast.success('Campaign deleted successfully');
                navigate('/dashboard');
            } else {
                throw new Error('Failed to delete campaign');
            }
        } catch (error: any) {
            console.error('Error deleting campaign:', error);
            toast.error(error.message || 'Failed to delete campaign');
        } finally {
            setActionLoading(false);
        }
    };

    const handleManualRun = async () => {
        try {
            setIsManualRunning(true);
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/run-now`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                }
            });

            if (response.ok) {
                const result = await response.json();
                toast.success(`Campaign running! ${result.message}`);
                loadCampaignData();
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to run campaign');
            }
        } catch (error: any) {
            console.error('Error running campaign manually:', error);
            toast.error(error.message || 'Failed to run campaign');
        } finally {
            setIsManualRunning(false);
        }
    };

    const getNextRunDisplay = () => {
        if (!campaign?.next_check_at) return 'Not scheduled';
        if (campaign.status !== 'active') return 'Paused';

        const nextRun = new Date(campaign.next_check_at);
        const now = new Date();
        const diffMs = nextRun.getTime() - now.getTime();

        if (diffMs < 0) return 'Running soon...';

        const diffMins = Math.floor(diffMs / 60000);
        if (diffMins < 60) return `in ${diffMins} minutes`;

        const diffHours = Math.floor(diffMins / 60);
        return `in ${diffHours} hours ${diffMins % 60} minutes`;
    };

    const getLastRunDisplay = () => {
        if (!campaign?.last_run_at) return 'Never';

        const lastRun = new Date(campaign.last_run_at);
        const now = new Date();
        const diffMs = now.getTime() - lastRun.getTime();
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins} minutes ago`;

        const diffHours = Math.floor(diffMins / 60);
        if (diffHours < 24) return `${diffHours} hours ago`;

        const diffDays = Math.floor(diffHours / 24);
        return `${diffDays} days ago`;
    };

    const handleArchive = async (leadId: string, reason?: string) => {
        try {
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/leads/${leadId}/archive`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                },
                body: JSON.stringify({ reason })
            });

            if (response.ok) {
                toast.success('Lead archived successfully');
                setDeleteModalOpen(false);
                setSelectedLead(null);
                loadCampaignData(); // Refresh leads
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to archive lead');
            }
        } catch (error: any) {
            console.error('Error archiving lead:', error);
            toast.error(error.message || 'Failed to archive lead');
        }
    };

    const handleBlock = async (leadId: string, reason?: string) => {
        try {
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/leads/${leadId}/block`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                },
                body: JSON.stringify({ reason })
            });

            if (response.ok) {
                toast.success('Profile blocked permanently');
                setDeleteModalOpen(false);
                setSelectedLead(null);
                loadCampaignData(); // Refresh leads
            } else {
                const error = await response.json();
                throw new Error(error.error || 'Failed to block profile');
            }
        } catch (error: any) {
            console.error('Error blocking profile:', error);
            toast.error(error.message || 'Failed to block profile');
        }
    };

    const handleExportLeads = () => {
        const leadsToExport = filteredLeads.length > 0 ? filteredLeads : leads;

        if (leadsToExport.length === 0) {
            toast.error('No leads to export');
            return;
        }

        // Create CSV content
        const headers = ['Name', 'Headline', 'Profile URL', 'Intent Score', 'Status', 'Comments', 'Reactions', 'Created At'];
        const csvRows = [
            headers.join(','),
            ...leadsToExport.map(lead => [
                `"${lead.name.replace(/"/g, '""')}"`,
                `"${(lead.headline || '').replace(/"/g, '""')}"`,
                lead.profile_url,
                lead.intent_score,
                lead.status,
                lead.total_comments,
                lead.total_reactions,
                new Date(lead.created_at).toISOString()
            ].join(','))
        ];

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        const url = URL.createObjectURL(blob);

        const campaignSlug = campaign?.name.replace(/\s+/g, '-').toLowerCase() || 'leads';
        const dateStr = new Date().toISOString().split('T')[0];
        link.setAttribute('href', url);
        link.setAttribute('download', `${campaignSlug}-leads-${dateStr}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        toast.success(`${leadsToExport.length} lead${leadsToExport.length !== 1 ? 's' : ''} exported successfully`);
    };

    // ---- Dedup tab helpers ----
    const normalizeLinkedInProfileDetail = (raw: string): string => {
        const trimmed = raw.trim();
        const match = trimmed.match(/linkedin\.com\/in\/([^/?#\s]+)/i);
        if (match) return match[1].toLowerCase().replace(/\/$/, '');
        return trimmed.toLowerCase().replace(/\/$/, '');
    };

    const fetchExcludedCount = async () => {
        if (!campaign) return;
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.access_token) return;
        const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
        try {
            const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}/excluded-profiles`, {
                headers: { 'Authorization': `Bearer ${session.access_token}` }
            });
            if (res.ok) {
                const data = await res.json();
                setExcludedCount(data.count || 0);
            }
        } catch { /* ignore */ }
    };

    const handleDedupCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0] || null;
        setDedupCsvFile(file);
        setDedupCsvColumns([]);
        setDedupCsvSelectedColumn('');
        setDedupCsvParsedProfiles([]);
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (evt) => {
            const text = evt.target?.result as string;
            const lines = text.split(/\r?\n/).filter(l => l.trim());
            if (lines.length < 2) return;
            const header = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
            setDedupCsvColumns(header);
            const autoCol = header.length === 1 ? header[0] : '';
            setDedupCsvSelectedColumn(autoCol);
            if (autoCol) parseDedupProfilesFromCsv(lines, header, autoCol);
        };
        reader.readAsText(file);
    };

    const parseDedupProfilesFromCsv = (lines: string[], header: string[], colName: string) => {
        const colIdx = header.indexOf(colName);
        if (colIdx < 0) { setDedupCsvParsedProfiles([]); return; }
        const profiles: string[] = [];
        for (let i = 1; i < lines.length; i++) {
            const cells = lines[i].split(',').map(c => c.trim().replace(/^"|"$/g, ''));
            const val = cells[colIdx];
            if (val) {
                const normalized = normalizeLinkedInProfileDetail(val);
                if (normalized) profiles.push(normalized);
            }
        }
        setDedupCsvParsedProfiles(profiles);
    };

    const handleDedupCsvColumnChange = (colName: string) => {
        setDedupCsvSelectedColumn(colName);
        if (!dedupCsvFile) return;
        const reader = new FileReader();
        reader.onload = (evt) => {
            const text = evt.target?.result as string;
            const lines = text.split(/\r?\n/).filter(l => l.trim());
            if (lines.length < 2) return;
            const header = lines[0].split(',').map(h => h.trim().replace(/^"|"$/g, ''));
            parseDedupProfilesFromCsv(lines, header, colName);
        };
        reader.readAsText(dedupCsvFile);
    };

    const handleImportExclusions = async () => {
        if (!campaign || dedupCsvParsedProfiles.length === 0) return;
        setIsImporting(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.access_token) throw new Error('Not authenticated');
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
            const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}/excluded-profiles`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
                body: JSON.stringify({ profiles: dedupCsvParsedProfiles, archive_matching: archiveMatching })
            });
            if (!res.ok) throw new Error('Import failed');
            const data = await res.json();
            toast.success(`${data.imported} profile${data.imported !== 1 ? 's' : ''} imported${data.archived > 0 ? `, ${data.archived} lead${data.archived !== 1 ? 's' : ''} archived` : ''}`);
            setDedupCsvFile(null);
            setDedupCsvColumns([]);
            setDedupCsvSelectedColumn('');
            setDedupCsvParsedProfiles([]);
            fetchExcludedCount();
        } catch (err: any) {
            toast.error(err.message || 'Import failed');
        } finally {
            setIsImporting(false);
        }
    };

    const handleClearExclusions = async () => {
        if (!campaign) return;
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.access_token) return;
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
            const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}/excluded-profiles`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${session.access_token}` }
            });
            if (res.ok) {
                setExcludedCount(0);
                toast.success('Exclusion list cleared');
            }
        } catch { /* ignore */ }
    };

    const handleSaveDedupConfig = async () => {
        if (!campaign) return;
        setIsDedupSaving(true);
        setDedupSaved(false);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.access_token) throw new Error('Not authenticated');
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3000/api';
            const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
                body: JSON.stringify({ dedup_config: dedupConfig })
            });
            if (!res.ok) throw new Error('Failed to save');
            setDedupSaved(true);
            setTimeout(() => setDedupSaved(false), 2500);
        } catch (err: any) {
            toast.error(err.message || 'Failed to save dedup settings');
        } finally {
            setIsDedupSaving(false);
        }
    };
    // ---- End dedup tab helpers ----

    const handleSavePrompt = () => {
        setShowRegenerateModal(true);
    };

    const doSavePrompt = async (regenerate: boolean) => {
        if (!campaign) return;
        setShowRegenerateModal(false);
        setPromptSaving(true);
        try {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session?.access_token) throw new Error('Not authenticated');
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const isDefault = promptValue.trim() === DEFAULT_AI_PROMPT.trim();
            const newPrompt = isDefault ? null : promptValue.trim();
            const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${session.access_token}` },
                body: JSON.stringify({
                    ai_personalization_prompt: newPrompt,
                    ...(regenerate ? { regenerate_pending_messages: true } : {})
                })
            });
            if (!res.ok) throw new Error('Failed to save prompt');
            const data = await res.json();
            setIsPromptCustom(!isDefault);
            setCampaign(prev => prev ? { ...prev, ai_personalization_prompt: newPrompt } : prev);
            setPromptSaved(true);
            setTimeout(() => setPromptSaved(false), 3000);
            if (regenerate && data.regenerated_leads_count != null) {
                toast.success(`Prompt saved — ${data.regenerated_leads_count} queued lead message${data.regenerated_leads_count !== 1 ? 's' : ''} will be regenerated`);
            }
        } catch (err: unknown) {
            toast.error(err instanceof Error ? err.message : 'Failed to save prompt');
        } finally {
            setPromptSaving(false);
        }
    };

    const handleResetPrompt = () => {
        setPromptValue(DEFAULT_AI_PROMPT);
        setIsPromptCustom(false);
    };

    const handleTestAIMessage = async () => {
        if (!testProfileUrl.trim()) {
            toast.error('Please enter a LinkedIn profile URL');
            return;
        }
        try {
            setIsTestingAI(true);
            setTestResult(null);
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/test-ai-message`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                },
                body: JSON.stringify({ linkedin_profile_url: testProfileUrl })
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Failed to generate test message');
            }

            setTestResult(data);
        } catch (error: any) {
            toast.error(error.message || 'Failed to generate test message');
        } finally {
            setIsTestingAI(false);
        }
    };

    const handleGenerateNow = async (limit?: number) => {
        if (!campaign) return;
        setIsGeneratingNow(true);
        try {
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();
            const res = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaign.id}/generate-messages-now`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                },
                body: JSON.stringify(limit ? { limit } : {})
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Generation failed');
            toast.success(`Done — ${data.messagesGenerated} message${data.messagesGenerated !== 1 ? 's' : ''} generated${data.skipped > 0 ? `, ${data.skipped} skipped` : ''}`);
        } catch (err: any) {
            toast.error(err.message || 'Failed to generate messages');
        } finally {
            setIsGeneratingNow(false);
        }
    };

    const handleAddLead = async () => {
        if (!addLeadForm.linkedin_profile_url.trim()) {
            toast.error('LinkedIn profile URL is required');
            return;
        }

        try {
            setIsAddingLead(true);
            const apiBaseUrl = import.meta.env.VITE_MY_API_URL || 'http://localhost:3001/api';
            const { data: { session } } = await supabase.auth.getSession();

            const response = await fetch(`${apiBaseUrl}/linkedin-intent/campaigns/${campaignId}/leads`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${session?.access_token}`
                },
                body: JSON.stringify({
                    ...addLeadForm,
                    is_qualified: true, // Manual leads are always qualified
                    intent_score: 100 // Give manual leads max score for priority
                })
            });

            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Failed to add lead');
            }

            toast.success('Lead added successfully and marked as qualified');
            setShowAddLeadModal(false);
            setAddLeadForm({
                linkedin_profile_url: '',
                full_name: '',
                company: '',
                title: ''
            });
            // Refresh leads
            loadCampaignData();
        } catch (error: any) {
            toast.error(error.message || 'Failed to add lead');
        } finally {
            setIsAddingLead(false);
        }
    };

    // Filter leads based on search term and filters
    const filteredLeads = leads.filter(lead => {
        // Text search filter
        if (searchTerm) {
            const search = searchTerm.toLowerCase();
            const matchesSearch =
                lead.name.toLowerCase().includes(search) ||
                lead.headline?.toLowerCase().includes(search) ||
                lead.profile_url.toLowerCase().includes(search);
            if (!matchesSearch) return false;
        }

        // Minimum comments filter
        if (filters.minComments && lead.total_comments < parseInt(filters.minComments)) {
            return false;
        }

        // Minimum reactions filter
        if (filters.minReactions && lead.total_reactions < parseInt(filters.minReactions)) {
            return false;
        }

        // Minimum intent score filter
        if (filters.minIntentScore && lead.intent_score < parseInt(filters.minIntentScore)) {
            return false;
        }

        // Status filter
        if (filters.status !== 'all' && lead.status !== filters.status) {
            return false;
        }

        return true;
    });

    // Check if any filters are active
    const hasActiveFilters = searchTerm || filters.minComments || filters.minReactions || filters.minIntentScore || filters.status !== 'all';

    // Clear all filters
    const clearAllFilters = () => {
        setSearchTerm('');
        setFilters({
            minComments: '',
            minReactions: '',
            minIntentScore: '',
            status: 'all'
        });
    };

    const getStatusColor = (status: string) => {
        switch (status?.toLowerCase()) {
            case 'active': return 'bg-green-500/10 text-green-500 border-green-500/20';
            case 'paused': return 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20';
            case 'draft': return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
            case 'completed': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
            default: return 'bg-gray-500/10 text-gray-400 border-gray-500/20';
        }
    };

    const getSourceTypeLabel = (type: string) => {
        switch (type) {
            case 'keyword': return 'Keyword';
            case 'influencer_profile': return 'Influencer Profile';
            case 'company_page': return 'Company Page';
            default: return type;
        }
    };

    if (isLoading) {
        return (
            <DashboardPageLayout
                title="Loading..."
                subtitle="Please wait"
                activePage="campaigns"
                setActivePage={() => navigate('/dashboard')}
            >
                <div className="flex items-center justify-center h-full">
                    <Loader2 className="w-8 h-8 text-[#0D47A1] animate-spin" />
                </div>
            </DashboardPageLayout>
        );
    }

    if (!campaign) {
        return (
            <DashboardPageLayout
                title="Campaign Not Found"
                subtitle="The campaign you're looking for doesn't exist"
                activePage="campaigns"
                setActivePage={() => navigate('/dashboard')}
            >
                <div className="flex flex-col items-center justify-center h-full">
                    <Target className="w-16 h-16 text-[#808080] mb-4" />
                    <p className="text-[#808080] mb-4">Campaign not found</p>
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="bg-[#0D47A1] hover:bg-[#1976D2] text-white px-4 py-2 rounded-lg transition-colors"
                    >
                        Back to Dashboard
                    </button>
                </div>
            </DashboardPageLayout>
        );
    }

    return (
        <>
        <DashboardPageLayout
            title={campaign.name}
            subtitle={campaign.description || 'LinkedIn Intent Tracking Campaign'}
            activePage="campaigns"
            setActivePage={() => navigate('/dashboard')}
        >
            <div className="space-y-6">
                {/* Header Actions */}
                <div className="flex items-center justify-between">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="flex items-center space-x-2 text-[#808080] hover:text-[#F5F5F5] transition-colors"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span>Back to Campaigns</span>
                    </button>

                    <div className="flex items-center space-x-2">
                        <span className={`px-3 py-1 rounded-full text-xs font-medium border ${getStatusColor(campaign.status)}`}>
                            {campaign.status}
                        </span>

                        {campaign.status === 'active' ? (
                            <button
                                onClick={handlePauseCampaign}
                                disabled={actionLoading}
                                className="flex items-center space-x-2 px-4 py-2 bg-yellow-500/10 hover:bg-yellow-500/20 text-yellow-500 rounded-lg transition-colors disabled:opacity-50"
                            >
                                <Pause className="w-4 h-4" />
                                <span>Pause</span>
                            </button>
                        ) : campaign.status === 'draft' || campaign.status === 'paused' ? (
                            <button
                                onClick={handleStartCampaign}
                                disabled={actionLoading}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors disabled:opacity-50"
                            >
                                <Play className="w-4 h-4" />
                                <span>Start</span>
                            </button>
                        ) : null}

                        {(campaign.status === 'active' || campaign.status === 'paused') && (
                            <button
                                onClick={handleManualRun}
                                disabled={isManualRunning || actionLoading}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                                title="Run campaign now without waiting for scheduled check"
                            >
                                {isManualRunning ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Running...</span>
                                    </>
                                ) : (
                                    <>
                                        <Play className="w-4 h-4" />
                                        <span>Run Now</span>
                                    </>
                                )}
                            </button>
                        )}

                        <button
                            onClick={handleDeleteCampaign}
                            disabled={actionLoading}
                            className="flex items-center space-x-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-500 rounded-lg transition-colors disabled:opacity-50"
                        >
                            <Trash2 className="w-4 h-4" />
                            <span>Delete</span>
                        </button>
                    </div>
                </div>

                {/* Stats Cards */}
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                    <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[#808080] text-sm">Posts Tracked</span>
                            <MessageCircle className="w-4 h-4 text-[#0D47A1]" />
                        </div>
                        <div className="text-2xl font-bold text-[#F5F5F5]">
                            {campaign.total_posts_tracked || 0}
                        </div>
                    </div>

                    <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[#808080] text-sm">Events Collected</span>
                            <BarChart3 className="w-4 h-4 text-[#FFB300]" />
                        </div>
                        <div className="text-2xl font-bold text-[#F5F5F5]">
                            {campaign.total_events_collected || 0}
                        </div>
                    </div>

                    <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[#808080] text-sm">Qualified Leads</span>
                            <Users className="w-4 h-4 text-[#00C853]" />
                        </div>
                        <div className="text-2xl font-bold text-[#F5F5F5]">
                            {campaign.qualified_leads || 0}
                        </div>
                    </div>

                    <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[#808080] text-sm">Avg Intent Score</span>
                            <TrendingUp className="w-4 h-4 text-[#1976D2]" />
                        </div>
                        <div className="text-2xl font-bold text-[#F5F5F5]">
                            {campaign.qualified_leads > 0 ? '85' : '—'}
                        </div>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex items-center gap-2 bg-[#121212] p-1 rounded-lg border border-[#2A2A2A] w-fit mt-6 mb-6">
                    {(
                        [
                            { id: 'overview', label: 'Overview' },
                            { id: 'sources', label: 'Sources' },
                            { id: 'leads', label: 'Leads' },
                            ...(campaign.enable_outreach ? [{ id: 'outreach', label: 'Outreach Queue' }] : []),
                            ...(campaign.enable_outreach ? [{ id: 'dedup', label: 'Deduplication' }] : []),
                            ...(campaign.ai_personalization_enabled ? [{ id: 'personalization', label: 'Personalization' }] : [])
                        ] as { id: typeof activeTab; label: string }[]
                    ).map((tab) => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-5 py-2 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                                activeTab === tab.id
                                    ? 'bg-[#0D47A1] text-white'
                                    : 'text-[#808080] hover:text-[#F5F5F5] hover:bg-[#2A2A2A]'
                            }`}
                        >
                            {tab.label}
                        </button>
                    ))}
                </div>

                {/* Tab Content */}
                {activeTab === 'overview' && (
                    <div className="space-y-6">
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                            <h3 className="text-lg font-semibold text-[#F5F5F5] mb-4">Active Sources</h3>
                            <div className="text-2xl font-bold text-[#F5F5F5]">
                                {sources.filter(s => s.is_active).length} / {sources.length}
                            </div>
                            <p className="text-sm text-[#808080] mt-2">
                                Click the Sources tab to view and manage your monitoring sources
                            </p>
                        </div>

                        {/* Outreach Stats Card */}
                        <div className="col-span-2">
                            <OutreachStatsCard
                                campaignId={campaign.id}
                                enableOutreach={campaign.enable_outreach || false}
                                senderAccountId={campaign.sender_account_id}
                            />
                        </div>

                        {/* Outreach Queue Card */}
                        <div className="col-span-2">
                            <OutreachQueueCard
                                campaignId={campaign.id}
                                enableOutreach={campaign.enable_outreach || false}
                            />
                        </div>

                        {/* Campaign Configuration (Collapsible) */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden">
                            <button
                                onClick={() => setShowConfiguration(!showConfiguration)}
                                className="w-full flex items-center justify-between p-4 hover:bg-[#1A1A1A] transition-colors"
                            >
                                <div className="flex items-center gap-2">
                                    <Settings className="w-4 h-4 text-[#808080]" />
                                    <h3 className="text-sm font-medium text-[#808080]">Advanced Settings</h3>
                                </div>
                                <ChevronDown className={`w-4 h-4 text-[#808080] transition-transform ${showConfiguration ? 'rotate-180' : ''}`} />
                            </button>
                            {showConfiguration && (
                                <div className="px-4 pb-4 border-t border-[#2A2A2A] pt-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <span className="text-[#808080]">Check Frequency:</span>
                                            <span className="text-[#F5F5F5] ml-2">{campaign.check_frequency_minutes} minutes</span>
                                        </div>
                                        <div>
                                            <span className="text-[#808080]">Max Post Age:</span>
                                            <span className="text-[#F5F5F5] ml-2">{campaign.max_post_age_days} days</span>
                                        </div>
                                        <div>
                                            <span className="text-[#808080]">Created:</span>
                                            <span className="text-[#F5F5F5] ml-2">
                                                {new Date(campaign.created_at).toLocaleDateString()}
                                            </span>
                                        </div>
                                        <div>
                                            <span className="text-[#808080]">Last Updated:</span>
                                            <span className="text-[#F5F5F5] ml-2">
                                                {new Date(campaign.updated_at).toLocaleDateString()}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>

                        {/* Execution Schedule (Collapsible) */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] overflow-hidden">
                            <button
                                onClick={() => setShowSchedule(!showSchedule)}
                                className="w-full flex items-center justify-between p-4 hover:bg-[#1A1A1A] transition-colors"
                            >
                                <div className="flex items-center gap-2">
                                    <Clock className="w-4 h-4 text-[#808080]" />
                                    <h3 className="text-sm font-medium text-[#808080]">Technical Details</h3>
                                </div>
                                <ChevronDown className={`w-4 h-4 text-[#808080] transition-transform ${showSchedule ? 'rotate-180' : ''}`} />
                            </button>
                            {showSchedule && (
                                <div className="px-4 pb-4 border-t border-[#2A2A2A] pt-4">
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                                        <div>
                                            <div className="flex items-center space-x-2 mb-1">
                                                <Clock className="w-4 h-4 text-[#0D47A1]" />
                                                <span className="text-[#808080]">Next Run:</span>
                                            </div>
                                            <span className="text-[#F5F5F5] font-medium">
                                                {getNextRunDisplay()}
                                            </span>
                                            {campaign.next_check_at && campaign.status === 'active' && (
                                                <p className="text-xs text-[#808080] mt-1">
                                                    {new Date(campaign.next_check_at).toLocaleString()}
                                                </p>
                                            )}
                                        </div>
                                        <div>
                                            <div className="flex items-center space-x-2 mb-1">
                                                <Clock className="w-4 h-4 text-[#808080]" />
                                                <span className="text-[#808080]">Last Run:</span>
                                            </div>
                                            <span className="text-[#F5F5F5] font-medium">
                                                {getLastRunDisplay()}
                                            </span>
                                            {campaign.last_run_at && (
                                                <p className="text-xs text-[#808080] mt-1">
                                                    {new Date(campaign.last_run_at).toLocaleString()}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {activeTab === 'sources' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h3 className="text-lg font-semibold text-[#F5F5F5]">Monitoring Sources</h3>
                            <button
                                onClick={() => setShowAddSourceModal(true)}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors"
                            >
                                <Plus className="w-4 h-4" />
                                <span>Add Source</span>
                            </button>
                        </div>

                        {sources.length === 0 ? (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-12 text-center">
                                <Target className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                <p className="text-[#808080]">No sources configured yet</p>
                                <p className="text-sm text-[#808080] mt-2">Add keywords, influencer profiles, or company pages to monitor</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4">
                                {sources.map((source) => (
                                    <div
                                        key={source.id}
                                        className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors"
                                    >
                                        <div className="flex items-start justify-between">
                                            <div className="flex-1">
                                                <div className="flex items-center space-x-2 mb-2">
                                                    <span className="text-xs font-medium px-2 py-1 bg-[#0D47A1]/10 text-[#0D47A1] rounded">
                                                        {getSourceTypeLabel(source.source_type)}
                                                    </span>
                                                    {!source.is_active && (
                                                        <span className="text-xs font-medium px-2 py-1 bg-red-500/10 text-red-500 rounded">
                                                            Inactive
                                                        </span>
                                                    )}
                                                </div>
                                                <p className="text-[#F5F5F5] font-medium">{source.source_value}</p>
                                                <p className="text-sm text-[#808080] mt-1">
                                                    {source.posts_discovered || 0} posts discovered
                                                </p>
                                            </div>
                                            {source.source_type !== 'keyword' && (
                                                <a
                                                    href={source.source_value}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className="text-[#0D47A1] hover:text-[#1976D2]"
                                                >
                                                    <ExternalLink className="w-4 h-4" />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {/* Add Source Modal */}
                        <AddSourceModal
                            isOpen={showAddSourceModal}
                            onClose={() => setShowAddSourceModal(false)}
                            campaignId={campaignId!}
                            onSuccess={() => {
                                loadCampaignData(); // Refresh sources list and campaign stats
                            }}
                        />
                    </div>
                )}

                {activeTab === 'leads' && (
                    <div className="space-y-4">
                        {/* Header with Search, Filters, and Export */}
                        <div className="space-y-3">
                            <div className="flex items-center justify-between gap-4">
                                <h3 className="text-lg font-semibold text-[#F5F5F5]">
                                    Qualified Leads {hasActiveFilters && `(${filteredLeads.length} of ${leads.length})`}
                                </h3>

                                {leads.length > 0 && (
                                    <div className="flex items-center gap-3">
                                        {/* Search Input */}
                                        <div className="relative">
                                            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#808080]" />
                                            <input
                                                type="text"
                                                placeholder="Search leads..."
                                                value={searchTerm}
                                                onChange={(e) => setSearchTerm(e.target.value)}
                                                className="pl-10 pr-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors w-64"
                                            />
                                            {searchTerm && (
                                                <button
                                                    onClick={() => setSearchTerm('')}
                                                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-[#808080] hover:text-[#F5F5F5]"
                                                >
                                                    ×
                                                </button>
                                            )}
                                        </div>

                                        {/* Filter Toggle Button */}
                                        {/*<button*/}
                                        {/*    onClick={() => setShowFilters(!showFilters)}*/}
                                        {/*    className={`flex items-center space-x-2 px-4 py-2 rounded-lg transition-colors ${*/}
                                        {/*        showFilters || hasActiveFilters*/}
                                        {/*            ? 'bg-[#0D47A1] text-white'*/}
                                        {/*            : 'bg-[#121212] border border-[#2A2A2A] text-[#F5F5F5] hover:border-[#0D47A1]'*/}
                                        {/*    }`}*/}
                                        {/*    title="Toggle filters"*/}
                                        {/*>*/}
                                        {/*    <Filter className="w-4 h-4" />*/}
                                        {/*    <span>Filters</span>*/}
                                        {/*    {hasActiveFilters && !showFilters && (*/}
                                        {/*        <span className="ml-1 px-2 py-0.5 bg-white/20 rounded-full text-xs">*/}
                                        {/*            {[*/}
                                        {/*                filters.minComments && 'comments',*/}
                                        {/*                filters.minReactions && 'reactions',*/}
                                        {/*                filters.minIntentScore && 'score',*/}
                                        {/*                filters.status !== 'all' && 'status'*/}
                                        {/*            ].filter(Boolean).length}*/}
                                        {/*        </span>*/}
                                        {/*    )}*/}
                                        {/*</button>*/}

                                        {/* Add Lead Button */}
                                        <button
                                            onClick={() => setShowAddLeadModal(true)}
                                            className="flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors"
                                            title="Add lead manually"
                                        >
                                            <Plus className="w-4 h-4" />
                                            <span>Add Lead</span>
                                        </button>

                                        {/* Export Button */}
                                        {/*<button*/}
                                        {/*    onClick={handleExportLeads}*/}
                                        {/*    className="flex items-center space-x-2 px-4 py-2 bg-[#121212] border border-[#2A2A2A] hover:border-[#0D47A1] text-[#F5F5F5] rounded-lg transition-colors"*/}
                                        {/*    title="Export leads to CSV"*/}
                                        {/*>*/}
                                        {/*    <Download className="w-4 h-4" />*/}
                                        {/*    <span>Export</span>*/}
                                        {/*</button>*/}
                                    </div>
                                )}
                            </div>

                            {/* Filter Panel */}
                            {showFilters && leads.length > 0 && (
                                <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-4">
                                    <div className="flex items-start justify-between mb-4">
                                        <h4 className="text-sm font-semibold text-[#F5F5F5]">Filter Leads</h4>
                                        {hasActiveFilters && (
                                            <button
                                                onClick={clearAllFilters}
                                                className="flex items-center space-x-1 text-xs text-[#808080] hover:text-[#F5F5F5] transition-colors"
                                            >
                                                <X className="w-3 h-3" />
                                                <span>Clear all</span>
                                            </button>
                                        )}
                                    </div>

                                    <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                        {/* Min Comments */}
                                        <div>
                                            <label className="block text-xs text-[#808080] mb-2">
                                                Min. Comments
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Any"
                                                value={filters.minComments}
                                                onChange={(e) => setFilters({ ...filters, minComments: e.target.value })}
                                                className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                            />
                                        </div>

                                        {/* Min Reactions */}
                                        <div>
                                            <label className="block text-xs text-[#808080] mb-2">
                                                Min. Reactions
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Any"
                                                value={filters.minReactions}
                                                onChange={(e) => setFilters({ ...filters, minReactions: e.target.value })}
                                                className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                            />
                                        </div>

                                        {/* Min Intent Score */}
                                        <div>
                                            <label className="block text-xs text-[#808080] mb-2">
                                                Min. Intent Score
                                            </label>
                                            <input
                                                type="number"
                                                min="0"
                                                placeholder="Any"
                                                value={filters.minIntentScore}
                                                onChange={(e) => setFilters({ ...filters, minIntentScore: e.target.value })}
                                                className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                            />
                                        </div>

                                        {/* Status Filter */}
                                        <div>
                                            <label className="block text-xs text-[#808080] mb-2">
                                                Status
                                            </label>
                                            <select
                                                value={filters.status}
                                                onChange={(e) => setFilters({ ...filters, status: e.target.value as any })}
                                                className="w-full px-3 py-2 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                            >
                                                <option value="all">All Status</option>
                                                <option value="qualified">Qualified</option>
                                                <option value="contacted">Contacted</option>
                                                <option value="archived">Archived</option>
                                            </select>
                                        </div>
                                    </div>

                                    {/* Active Filter Tags */}
                                    {hasActiveFilters && (
                                        <div className="flex items-center gap-2 mt-4 pt-4 border-t border-[#2A2A2A]">
                                            <span className="text-xs text-[#808080]">Active:</span>
                                            {filters.minComments && (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#0D47A1]/20 text-[#1976D2] text-xs rounded-full">
                                                    Comments ≥ {filters.minComments}
                                                    <button
                                                        onClick={() => setFilters({ ...filters, minComments: '' })}
                                                        className="hover:text-[#0D47A1]"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </span>
                                            )}
                                            {filters.minReactions && (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#0D47A1]/20 text-[#1976D2] text-xs rounded-full">
                                                    Reactions ≥ {filters.minReactions}
                                                    <button
                                                        onClick={() => setFilters({ ...filters, minReactions: '' })}
                                                        className="hover:text-[#0D47A1]"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </span>
                                            )}
                                            {filters.minIntentScore && (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#0D47A1]/20 text-[#1976D2] text-xs rounded-full">
                                                    Score ≥ {filters.minIntentScore}
                                                    <button
                                                        onClick={() => setFilters({ ...filters, minIntentScore: '' })}
                                                        className="hover:text-[#0D47A1]"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </span>
                                            )}
                                            {filters.status !== 'all' && (
                                                <span className="inline-flex items-center gap-1 px-2 py-1 bg-[#0D47A1]/20 text-[#1976D2] text-xs rounded-full capitalize">
                                                    {filters.status}
                                                    <button
                                                        onClick={() => setFilters({ ...filters, status: 'all' })}
                                                        className="hover:text-[#0D47A1]"
                                                    >
                                                        <X className="w-3 h-3" />
                                                    </button>
                                                </span>
                                            )}
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        {leads.length === 0 ? (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-12 text-center">
                                <Users className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                <p className="text-[#808080]">No qualified leads yet</p>
                                <p className="text-sm text-[#808080] mt-2">
                                    Leads will appear here once engagement is tracked and scored
                                </p>
                                <button
                                    onClick={() => setShowAddLeadModal(true)}
                                    className="mt-4 flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors mx-auto"
                                >
                                    <Plus className="w-4 h-4" />
                                    <span>Add Lead Manually</span>
                                </button>
                            </div>
                        ) : filteredLeads.length === 0 ? (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-12 text-center">
                                <Filter className="w-12 h-12 text-[#808080] mx-auto mb-4" />
                                <p className="text-[#808080]">No leads match your filters</p>
                                <p className="text-sm text-[#808080] mt-2">
                                    Try adjusting your search or filter criteria
                                </p>
                                <button
                                    onClick={clearAllFilters}
                                    className="mt-4 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors"
                                >
                                    Clear All Filters
                                </button>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4">
                                {filteredLeads.map((lead) => (
                                    <div
                                        key={lead.id}
                                        className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6 hover:border-[#0D47A1] transition-colors"
                                    >
                                        <div className="flex items-start gap-4">
                                            {/* Avatar */}
                                            <div className="flex-shrink-0">
                                                {lead.profile_picture_url && (lead.profile_picture_url.startsWith('http') || lead.profile_picture_url.startsWith('data:')) ? (
                                                    <img
                                                        src={lead.profile_picture_url}
                                                        alt={lead.name}
                                                        className="w-14 h-14 rounded-full object-cover border-2 border-[#0D47A1]/20"
                                                        onError={(e) => {
                                                            const target = e.target as HTMLImageElement;
                                                            target.style.display = 'none';
                                                            const fallback = target.nextElementSibling as HTMLElement;
                                                            if (fallback) fallback.style.display = 'flex';
                                                        }}
                                                    />
                                                ) : null}
                                                <div
                                                    className="w-14 h-14 rounded-full bg-gradient-to-br from-[#0D47A1] to-[#1976D2] flex items-center justify-center"
                                                    style={{ display: lead.profile_picture_url && (lead.profile_picture_url.startsWith('http') || lead.profile_picture_url.startsWith('data:')) ? 'none' : 'flex' }}
                                                >
                                                    <span className="text-white font-bold text-xl">
                                                        {lead.name?.charAt(0)?.toUpperCase() || 'L'}
                                                    </span>
                                                </div>
                                            </div>

                                            {/* Lead Info */}
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-start justify-between gap-3 mb-2">
                                                    <div className="flex items-center gap-3 min-w-0">
                                                        <h4 className="text-[#F5F5F5] font-semibold text-lg truncate">
                                                            {lead.name}
                                                        </h4>
                                                        <div className="flex items-center gap-2">
                                                            <div className="px-3 py-1 bg-[#0D47A1]/20 border border-[#0D47A1]/40 rounded-full">
                                                                <span className="text-[#1976D2] font-bold text-sm">
                                                                    {lead.intent_score}
                                                                </span>
                                                            </div>
                                                            <span className={`px-3 py-1 rounded-full text-xs font-medium ${
                                                                lead.status === 'qualified'
                                                                    ? 'bg-green-500/10 text-green-500 border border-green-500/20'
                                                                    : 'bg-gray-500/10 text-gray-400 border border-gray-500/20'
                                                            }`}>
                                                                {lead.status}
                                                            </span>
                                                        </div>
                                                    </div>

                                                    <div className="flex items-center gap-2 flex-shrink-0">
                                                        <a
                                                            href={lead.profile_url}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-[#0D47A1] hover:text-[#1976D2] p-2 hover:bg-[#0D47A1]/10 rounded-lg transition-colors"
                                                            title="View LinkedIn Profile"
                                                        >
                                                            <ExternalLink className="w-4 h-4" />
                                                        </a>
                                                        <button
                                                            onClick={() => {
                                                                setSelectedLead(lead);
                                                                setDeleteModalOpen(true);
                                                            }}
                                                            className="text-red-500 hover:text-red-400 p-2 hover:bg-red-500/10 rounded-lg transition-colors"
                                                            title="Archive or Block Lead"
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>

                                                {lead.headline && (
                                                    <p className="text-sm text-[#B0B0B0] mb-3 line-clamp-2">
                                                        {lead.headline}
                                                    </p>
                                                )}

                                                <div className="flex items-center justify-between gap-4">
                                                    <div className="flex items-center gap-4 text-sm">
                                                        <div className="flex items-center gap-2">
                                                            <MessageCircle className="w-4 h-4 text-[#808080]" />
                                                            <span className="text-[#F5F5F5] font-medium">{lead.total_comments}</span>
                                                            <span className="text-[#808080]">comments</span>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            <TrendingUp className="w-4 h-4 text-[#808080]" />
                                                            <span className="text-[#F5F5F5] font-medium">{lead.total_reactions}</span>
                                                            <span className="text-[#808080]">reactions</span>
                                                        </div>
                                                    </div>

                                                    {/* Toggle Engagement Details */}
                                                    {lead.score_breakdown?.detailed?.engagementsByPost && lead.score_breakdown.detailed.engagementsByPost.length > 0 && (
                                                        <button
                                                            onClick={() => toggleLeadExpanded(lead.id)}
                                                            className="flex items-center gap-1 text-xs text-[#0D47A1] hover:text-[#1976D2] transition-colors"
                                                        >
                                                            <span>{expandedLeads.has(lead.id) ? 'Hide' : 'View'} Engagement</span>
                                                            <ChevronDown className={`w-4 h-4 transition-transform ${expandedLeads.has(lead.id) ? 'rotate-180' : ''}`} />
                                                        </button>
                                                    )}
                                                </div>

                                                {/* Engagement Details (Expandable) */}
                                                {expandedLeads.has(lead.id) && lead.score_breakdown?.detailed?.engagementsByPost && (
                                                    <div className="mt-4 pt-4 border-t border-[#2A2A2A] space-y-3">
                                                        <h5 className="text-xs font-semibold text-[#808080] uppercase tracking-wide">Engagement Origin</h5>
                                                        {lead.score_breakdown.detailed.engagementsByPost.map((engagement, idx) => (
                                                            <div key={idx} className="bg-[#1A1A1A] rounded-lg p-4 border border-[#2A2A2A]">
                                                                {/* Post Info */}
                                                                <div className="flex items-start justify-between gap-3 mb-3">
                                                                    <div className="flex-1 min-w-0">
                                                                        {engagement.post_details?.post_text && (
                                                                            <p className="text-sm text-[#F5F5F5] line-clamp-2 mb-2">
                                                                                "{engagement.post_details.post_text}"
                                                                            </p>
                                                                        )}
                                                                        {engagement.post_details?.author_name && (
                                                                            <p className="text-xs text-[#808080]">
                                                                                Post by <span className="text-[#B0B0B0] font-medium">{engagement.post_details.author_name}</span>
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                    {engagement.post_details?.post_url && (
                                                                        <a
                                                                            href={engagement.post_details.post_url}
                                                                            target="_blank"
                                                                            rel="noopener noreferrer"
                                                                            className="text-[#0D47A1] hover:text-[#1976D2] p-1 flex-shrink-0"
                                                                            title="View Post"
                                                                        >
                                                                            <Link2 className="w-4 h-4" />
                                                                        </a>
                                                                    )}
                                                                </div>

                                                                {/* Engagement Summary */}
                                                                <div className="flex items-center gap-4 text-xs">
                                                                    {engagement.comments.length > 0 && (
                                                                        <div className="flex items-center gap-1.5">
                                                                            <MessageCircle className="w-3.5 h-3.5 text-[#1976D2]" />
                                                                            <span className="text-[#F5F5F5] font-medium">{engagement.comments.length}</span>
                                                                            <span className="text-[#808080]">comment{engagement.comments.length !== 1 ? 's' : ''}</span>
                                                                        </div>
                                                                    )}
                                                                    {engagement.reactions.length > 0 && (
                                                                        <div className="flex items-center gap-1.5">
                                                                            <ThumbsUp className="w-3.5 h-3.5 text-[#1976D2]" />
                                                                            <span className="text-[#F5F5F5] font-medium">{engagement.reactions.length}</span>
                                                                            <span className="text-[#808080]">reaction{engagement.reactions.length !== 1 ? 's' : ''}</span>
                                                                        </div>
                                                                    )}
                                                                </div>

                                                                {/* Show Comments */}
                                                                {engagement.comments.length > 0 && (
                                                                    <div className="mt-3 pt-3 border-t border-[#2A2A2A]">
                                                                        <p className="text-xs font-semibold text-[#808080] mb-2">Their Comments:</p>
                                                                        {engagement.comments.map((comment, cidx) => (
                                                                            <div key={cidx} className="mb-2 last:mb-0">
                                                                                <p className="text-sm text-[#F5F5F5] italic">"{comment.text}"</p>
                                                                                <p className="text-xs text-[#808080] mt-1">
                                                                                    {new Date(comment.timestamp).toLocaleDateString()}
                                                                                </p>
                                                                            </div>
                                                                        ))}
                                                                    </div>
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Delete Modal */}
            {selectedLead && (
                <LinkedInIntentLeadDeleteModal
                    isOpen={deleteModalOpen}
                    onClose={() => {
                        setDeleteModalOpen(false);
                        setSelectedLead(null);
                    }}
                    lead={selectedLead}
                    onArchive={handleArchive}
                    onBlock={handleBlock}
                />
            )}

            {/* Add Lead Modal */}
            {showAddLeadModal && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] max-w-lg w-full p-6">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-xl font-semibold text-[#F5F5F5]">Add Lead Manually</h3>
                            <button
                                onClick={() => setShowAddLeadModal(false)}
                                className="text-[#808080] hover:text-[#F5F5F5] transition-colors"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="space-y-4">
                            {/* LinkedIn Profile URL */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    LinkedIn Profile URL *
                                </label>
                                <input
                                    type="text"
                                    value={addLeadForm.linkedin_profile_url}
                                    onChange={(e) => setAddLeadForm({ ...addLeadForm, linkedin_profile_url: e.target.value })}
                                    placeholder="https://www.linkedin.com/in/username/"
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                />
                            </div>

                            {/* Full Name */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Full Name (optional)
                                </label>
                                <input
                                    type="text"
                                    value={addLeadForm.full_name}
                                    onChange={(e) => setAddLeadForm({ ...addLeadForm, full_name: e.target.value })}
                                    placeholder="John Doe"
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                />
                            </div>

                            {/* Company */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Company (optional)
                                </label>
                                <input
                                    type="text"
                                    value={addLeadForm.company}
                                    onChange={(e) => setAddLeadForm({ ...addLeadForm, company: e.target.value })}
                                    placeholder="Company Name"
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                />
                            </div>

                            {/* Title */}
                            <div>
                                <label className="block text-sm font-medium text-[#F5F5F5] mb-2">
                                    Job Title (optional)
                                </label>
                                <input
                                    type="text"
                                    value={addLeadForm.title}
                                    onChange={(e) => setAddLeadForm({ ...addLeadForm, title: e.target.value })}
                                    placeholder="CEO, Marketing Manager, etc."
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1] transition-colors"
                                />
                            </div>

                            {/* Info box */}
                            <div className="bg-[#0D47A1]/10 border border-[#0D47A1]/30 rounded-lg p-3">
                                <p className="text-sm text-[#F5F5F5]">
                                    Manual leads are automatically qualified and ready for outreach immediately.
                                </p>
                            </div>
                        </div>

                        <div className="flex items-center justify-end space-x-3 mt-6">
                            <button
                                onClick={() => setShowAddLeadModal(false)}
                                className="px-4 py-2 bg-[#121212] border border-[#2A2A2A] text-[#F5F5F5] rounded-lg hover:border-[#808080] transition-colors"
                                disabled={isAddingLead}
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleAddLead}
                                disabled={isAddingLead || !addLeadForm.linkedin_profile_url.trim()}
                                className="flex items-center space-x-2 px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isAddingLead ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        <span>Adding...</span>
                                    </>
                                ) : (
                                    <>
                                        <Plus className="w-4 h-4" />
                                        <span>Add Lead</span>
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                </div>
            )}

                {/* Outreach Queue Tab */}
                {activeTab === 'outreach' && (
                    <div className="space-y-6">
                        <CampaignSenderAccountsManager
                            campaignId={campaign.id}
                            onAccountsChanged={() => {
                                fetchCampaignData();
                            }}
                        />
                        <OutreachPreQueuePanel campaignId={campaign.id} />

                    </div>
                )}

                {/* Deduplication Tab */}
                {activeTab === 'dedup' && (
                    <div className="space-y-6">
                        {/* Section 1: Dedup Mode */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                            <div className="flex items-center justify-between mb-1">
                                <h3 className="text-lg font-semibold text-[#F5F5F5]">Contact Deduplication</h3>
                                {dedupSaved && <span className="text-sm text-green-400">Saved</span>}
                            </div>
                            <p className="text-sm text-[#808080] mb-5">Prevent contacting people you've already reached out to from another campaign</p>
                            <div className="space-y-3">
                                {([
                                    { value: 'none', label: 'No deduplication', desc: 'Same person can receive requests from multiple campaigns' },
                                    { value: 'all_contacted', label: 'Skip anyone already contacted', desc: 'Skip across all your campaigns', badge: 'Default' },
                                    { value: 'specific_campaigns', label: 'Skip from specific campaigns', desc: 'Choose which campaigns to check for prior contact' }
                                ] as const).map(opt => (
                                    <button
                                        key={opt.value}
                                        type="button"
                                        onClick={() => setDedupConfig(prev => ({ ...prev, mode: opt.value }))}
                                        className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 ${
                                            dedupConfig.mode === opt.value
                                                ? 'border-[#0D47A1] bg-[#0D47A1]/10'
                                                : 'border-[#2A2A2A] hover:border-[#0D47A1]/40'
                                        }`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                                                dedupConfig.mode === opt.value ? 'border-[#0D47A1]' : 'border-[#808080]'
                                            }`}>
                                                {dedupConfig.mode === opt.value && <div className="w-2 h-2 rounded-full bg-[#0D47A1]" />}
                                            </div>
                                            <div>
                                                <div className="flex items-center gap-2">
                                                    <span className="text-sm font-medium text-[#F5F5F5]">{opt.label}</span>
                                                    {'badge' in opt && <span className="text-xs bg-[#0D47A1]/20 text-[#0D47A1] px-2 py-0.5 rounded-full">{opt.badge}</span>}
                                                </div>
                                                <div className="text-xs text-[#808080] mt-0.5">{opt.desc}</div>
                                            </div>
                                        </div>
                                    </button>
                                ))}
                            </div>
                            <button
                                type="button"
                                onClick={handleSaveDedupConfig}
                                disabled={isDedupSaving}
                                className="mt-4 px-4 py-2 bg-[#0D47A1] text-white text-sm font-medium rounded-lg hover:bg-[#1565C0] disabled:opacity-50 transition-colors"
                            >
                                {isDedupSaving ? 'Saving…' : 'Save'}
                            </button>
                        </div>

                        {/* Section 2: CSV Exclusion List */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Excluded Profiles</h3>
                                    <p className="text-sm text-[#808080] mt-0.5">
                                        {excludedCount > 0
                                            ? `${excludedCount} profile${excludedCount !== 1 ? 's' : ''} excluded via CSV upload`
                                            : 'No profiles excluded yet'}
                                    </p>
                                </div>
                                {excludedCount > 0 && (
                                    <button
                                        type="button"
                                        onClick={handleClearExclusions}
                                        className="text-sm text-red-400 hover:text-red-300 transition-colors"
                                    >
                                        Clear all
                                    </button>
                                )}
                            </div>

                            <div className="border-t border-[#2A2A2A] pt-4 space-y-4">
                                <p className="text-sm text-[#808080]">Upload new list (adds to existing):</p>
                                <div>
                                    <input
                                        type="file"
                                        accept=".csv,text/csv"
                                        onChange={handleDedupCsvFileChange}
                                        className="text-sm text-[#B0B0B0] file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-[#0D47A1]/20 file:text-[#0D47A1] hover:file:bg-[#0D47A1]/30 cursor-pointer"
                                    />
                                </div>
                                {dedupCsvColumns.length > 1 && (
                                    <div>
                                        <label className="block text-xs text-[#808080] mb-1">LinkedIn URL/username column</label>
                                        <select
                                            value={dedupCsvSelectedColumn}
                                            onChange={(e) => handleDedupCsvColumnChange(e.target.value)}
                                            className="w-full bg-[#1A1A1A] border border-[#2A2A2A] rounded-md px-3 py-1.5 text-sm text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                                        >
                                            <option value="">Select column…</option>
                                            {dedupCsvColumns.map(col => (
                                                <option key={col} value={col}>{col}</option>
                                            ))}
                                        </select>
                                    </div>
                                )}
                                {dedupCsvParsedProfiles.length > 0 && (
                                    <p className="text-sm text-green-400">✓ {dedupCsvParsedProfiles.length} profiles detected</p>
                                )}
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={archiveMatching}
                                        onChange={(e) => setArchiveMatching(e.target.checked)}
                                        className="w-4 h-4 rounded border-[#2A2A2A] bg-[#0A0A0A] text-[#0D47A1] focus:ring-[#0D47A1]/30"
                                    />
                                    <span className="text-sm text-[#B0B0B0]">Archive matching leads in this campaign that haven't been contacted yet</span>
                                </label>
                                <button
                                    type="button"
                                    onClick={handleImportExclusions}
                                    disabled={isImporting || dedupCsvParsedProfiles.length === 0}
                                    className="px-4 py-2 bg-[#0D47A1] text-white text-sm font-medium rounded-lg hover:bg-[#1565C0] disabled:opacity-50 transition-colors"
                                >
                                    {isImporting ? 'Importing…' : 'Import'}
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Personalization Tab */}
                {activeTab === 'personalization' && (
                    <div className="space-y-6">
                        {/* Admin: Generate Now */}
                        {isAdmin && (
                            <div className="bg-[#121212] rounded-xl border border-[#0D47A1]/30 p-5 flex items-start justify-between gap-4">
                                <div>
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-xs font-semibold uppercase tracking-wide text-[#0D47A1]">Admin</span>
                                        <h4 className="text-sm font-semibold text-[#F5F5F5]">Generate Messages Now</h4>
                                    </div>
                                    <p className="text-xs text-[#808080] leading-relaxed">
                                        Immediately runs AI generation for all pending leads in this campaign — skips the 10-minute cron delay.
                                        Batches of 10 leads per Claude call, profiles fetched 5 at a time.
                                    </p>
                                </div>
                                <div className="shrink-0 flex flex-col gap-2">
                                    <button
                                        onClick={() => handleGenerateNow()}
                                        disabled={isGeneratingNow}
                                        className="px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2"
                                    >
                                        {isGeneratingNow ? (
                                            <><Loader2 className="w-4 h-4 animate-spin" />Generating…</>
                                        ) : 'Generate All'}
                                    </button>
                                    <button
                                        onClick={() => handleGenerateNow(1)}
                                        disabled={isGeneratingNow}
                                        className="px-4 py-2 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] text-xs font-medium rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2 border border-[#3A3A3A]"
                                    >
                                        Test 1 Lead
                                    </button>
                                </div>
                            </div>
                        )}

                        {/* Prompt editor */}
                        <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                            <div className="flex items-start justify-between mb-1">
                                <h3 className="text-lg font-semibold text-[#F5F5F5]">Message Prompt</h3>
                                {isPromptCustom ? (
                                    <span className="px-2 py-0.5 bg-[#0D47A1]/20 text-[#0D47A1] text-xs rounded-full font-medium border border-[#0D47A1]/30">Custom</span>
                                ) : (
                                    <span className="px-2 py-0.5 bg-[#2A2A2A] text-[#808080] text-xs rounded-full font-medium">Default</span>
                                )}
                            </div>
                            <p className="text-sm text-[#808080] mb-4">
                                This system prompt is sent to Claude when writing personalized connection request messages.
                                Edit it to match your tone, product, or target audience.
                            </p>

                            <textarea
                                value={promptValue}
                                onChange={e => setPromptValue(e.target.value)}
                                rows={14}
                                className="w-full bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg px-4 py-3 text-sm text-[#F5F5F5] font-mono leading-relaxed focus:outline-none focus:border-[#0D47A1] transition-colors resize-y"
                                placeholder="Enter your system prompt…"
                                spellCheck={false}
                            />

                            <div className="flex items-center justify-between mt-3">
                                <span className="text-xs text-[#606060]">{promptValue.length} chars</span>
                                <div className="flex items-center gap-3">
                                    <button
                                        onClick={handleResetPrompt}
                                        disabled={!isPromptCustom && promptValue.trim() === DEFAULT_AI_PROMPT.trim()}
                                        className="px-3 py-1.5 text-xs text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A] hover:border-[#444] rounded-lg transition-colors disabled:opacity-40"
                                    >
                                        Reset to default
                                    </button>
                                    <button
                                        onClick={handleSavePrompt}
                                        disabled={promptSaving}
                                        className="px-4 py-1.5 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-xs font-semibold rounded-lg transition-colors disabled:opacity-50 flex items-center gap-2"
                                    >
                                        {promptSaving ? (
                                            <><Loader2 className="w-3.5 h-3.5 animate-spin" />Saving…</>
                                        ) : promptSaved ? (
                                            <><Check className="w-3.5 h-3.5" />Saved</>
                                        ) : (
                                            'Save changes'
                                        )}
                                    </button>
                                </div>
                            </div>

                        </div>

                        {/* Test widget */}
                        {campaign?.sender_account_id && (
                            <div className="bg-[#121212] rounded-xl border border-[#2A2A2A] p-6">
                                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-1">Test with a Profile</h3>
                                <p className="text-sm text-[#808080] mb-4">
                                    Paste a LinkedIn profile URL to preview what the AI would generate using the current saved prompt.
                                </p>

                                <div className="flex gap-2 mb-4">
                                    <input
                                        type="text"
                                        value={testProfileUrl}
                                        onChange={e => setTestProfileUrl(e.target.value)}
                                        placeholder="https://linkedin.com/in/example-profile"
                                        className="flex-1 bg-[#1A1A1A] border border-[#2A2A2A] rounded-lg px-4 py-3 text-[#F5F5F5] placeholder-[#606060] focus:outline-none focus:border-[#0D47A1] transition-colors text-sm"
                                        onKeyDown={e => { if (e.key === 'Enter' && testProfileUrl.trim()) handleTestAIMessage(); }}
                                    />
                                    <button
                                        onClick={handleTestAIMessage}
                                        disabled={isTestingAI || !testProfileUrl.trim()}
                                        className="px-5 py-3 bg-[#0D47A1] hover:bg-[#1976D2] text-white rounded-lg font-semibold transition-colors disabled:opacity-50 flex items-center gap-2 text-sm"
                                    >
                                        {isTestingAI ? (
                                            <><Loader2 className="w-4 h-4 animate-spin" />Generating…</>
                                        ) : 'Generate'}
                                    </button>
                                </div>

                                {testResult && (
                                    <div className="bg-[#0D0D0D] border border-[#2A2A2A] rounded-lg p-4 space-y-3">
                                        <div>
                                            <div className="flex items-center justify-between mb-2">
                                                <span className="text-xs font-semibold text-[#808080] uppercase tracking-wide">Generated Message</span>
                                                <span className={`text-xs font-medium ${testResult.characterCount > 200 ? 'text-orange-400' : 'text-[#808080]'}`}>
                                                    {testResult.characterCount}/200 chars
                                                </span>
                                            </div>
                                            <p className="text-[#F5F5F5] text-sm leading-relaxed bg-[#121212] rounded-lg p-3 border border-[#2A2A2A]">
                                                {testResult.message}
                                            </p>
                                        </div>
                                        <div>
                                            <span className="text-xs font-semibold text-[#808080] uppercase tracking-wide">Profile</span>
                                            <p className="text-sm text-[#B0B0B0] mt-1">
                                                {testResult.profile.first_name} {testResult.profile.last_name}
                                                {testResult.profile.current_position && ` — ${testResult.profile.current_position}`}
                                                {testResult.profile.current_company && ` at ${testResult.profile.current_company}`}
                                            </p>
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}
        </DashboardPageLayout>

        {/* Regenerate messages confirmation modal */}
        {showRegenerateModal && (
            <div className="fixed inset-0 bg-black/75 flex items-center justify-center z-50 p-4">
                <div className="bg-[#1E1E1E] rounded-xl border border-[#2A2A2A] max-w-sm w-full p-6">
                    <h3 className="text-base font-semibold text-[#F5F5F5] mb-2">Save prompt changes?</h3>
                    <p className="text-sm text-[#B0B0B0] mb-6">
                        {isAdmin
                            ? 'Do you want to regenerate messages for leads already in the outreach queue using this new prompt? Only unsent leads will be affected.'
                            : 'Your new prompt will apply to leads added going forward. Existing queue messages will not change.'}
                    </p>
                    <div className="flex flex-col gap-2">
                        {isAdmin && (
                            <button
                                onClick={() => doSavePrompt(true)}
                                className="w-full px-4 py-2.5 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-semibold rounded-lg transition-colors"
                            >
                                Save & regenerate queue messages
                            </button>
                        )}
                        <button
                            onClick={() => doSavePrompt(false)}
                            className="w-full px-4 py-2.5 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] text-sm font-medium rounded-lg transition-colors"
                        >
                            {isAdmin ? 'Save without regenerating' : 'Save prompt'}
                        </button>
                        <button
                            onClick={() => setShowRegenerateModal(false)}
                            className="w-full px-4 py-2.5 text-[#808080] hover:text-[#F5F5F5] text-sm transition-colors"
                        >
                            Cancel
                        </button>
                    </div>
                </div>
            </div>
        )}
        </>
    );
}
