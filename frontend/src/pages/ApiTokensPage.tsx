import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient } from '../utils/apiClient';
import DashboardPageLayout from '../components/DashboardPageLayout';
import { Copy, Trash2, Plus, Key, CheckCircle, AlertCircle, Clock, Activity, BookOpen, ExternalLink } from 'lucide-react';

interface ApiToken {
    id: string;
    token_prefix: string;
    name: string;
    scopes: string[];
    is_active: boolean;
    expires_at: string | null;
    last_used_at: string | null;
    usage_count: number;
    created_at: string;
}

export default function ApiTokensPage() {
    const navigate = useNavigate();
    const [activePage] = useState('api-tokens');
    const [tokens, setTokens] = useState<ApiToken[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [showNewTokenModal, setShowNewTokenModal] = useState(false);
    const [newTokenName, setNewTokenName] = useState('');
    const [newTokenScopes, setNewTokenScopes] = useState<string[]>(['linkedin:publish']);
    const [generatedToken, setGeneratedToken] = useState<string | null>(null);
    const [copySuccess, setCopySuccess] = useState(false);
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        fetchTokens();
    }, []);

    const fetchTokens = async () => {
        try {
            setLoading(true);
            const response = await apiClient.request('/api-tokens');
            setTokens(response.tokens || []);
            setError(null);
        } catch (err: any) {
            console.error('Failed to fetch tokens:', err);
            setError(err.message || 'Failed to load API tokens');
        } finally {
            setLoading(false);
        }
    };

    const handleCreateToken = async () => {
        if (!newTokenName.trim()) {
            alert('Please enter a token name');
            return;
        }

        try {
            setCreating(true);
            const response = await apiClient.request('/api-tokens/generate', {
                method: 'POST',
                body: JSON.stringify({
                    name: newTokenName.trim(),
                    scopes: newTokenScopes
                })
            });

            setGeneratedToken(response.token);
            setNewTokenName('');
            setNewTokenScopes(['linkedin:publish']);
            await fetchTokens();
        } catch (err: any) {
            console.error('Failed to create token:', err);
            alert(err.message || 'Failed to create token');
        } finally {
            setCreating(false);
        }
    };

    const handleCopyToken = async (token: string) => {
        try {
            await navigator.clipboard.writeText(token);
            setCopySuccess(true);
            setTimeout(() => setCopySuccess(false), 2000);
        } catch (err) {
            console.error('Failed to copy:', err);
        }
    };

    const handleRevokeToken = async (tokenId: string, tokenName: string) => {
        if (!confirm(`Are you sure you want to revoke the token "${tokenName}"? This action cannot be undone.`)) {
            return;
        }

        try {
            await apiClient.request(`/api-tokens/${tokenId}`, {
                method: 'DELETE'
            });
            await fetchTokens();
        } catch (err: any) {
            console.error('Failed to revoke token:', err);
            alert(err.message || 'Failed to revoke token');
        }
    };

    const closeModal = () => {
        setShowNewTokenModal(false);
        setGeneratedToken(null);
        setNewTokenName('');
        setNewTokenScopes(['linkedin:publish']);
    };

    const formatDate = (dateString: string | null) => {
        if (!dateString) return 'Never';
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit'
        });
    };

    return (
        <DashboardPageLayout
            title="API Tokens"
            subtitle="Manage tokens for external integrations"
            activePage={activePage}
            setActivePage={() => {}}
        >
            <div className="max-w-4xl mx-auto space-y-6">

                {/* Page header action */}
                <div className="flex items-center justify-between">
                    <p className="text-sm text-[#808080]">
                        Create tokens to authenticate external tools like OpenClaw with your GramFunnels account.
                    </p>
                    <button
                        onClick={() => setShowNewTokenModal(true)}
                        className="inline-flex items-center px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-medium rounded-lg transition-colors"
                    >
                        <Plus className="h-4 w-4 mr-2" />
                        Generate New Token
                    </button>
                </div>

                {/* OpenClaw Integration Banner */}
                <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-5 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-r from-[#0D47A1]/10 to-transparent pointer-events-none" />
                    <div className="relative flex items-start justify-between gap-4">
                        <div className="flex-1">
                            <div className="flex items-center mb-1">
                                <BookOpen className="h-5 w-5 mr-2 text-[#1976D2]" />
                                <h3 className="text-sm font-semibold text-[#F5F5F5]">OpenClaw Integration</h3>
                            </div>
                            <p className="text-sm text-[#808080] mb-3">
                                Schedule LinkedIn posts using natural language with OpenClaw + GramFunnels.
                            </p>
                            <button
                                onClick={() => navigate('/settings/openclaw-guide')}
                                className="inline-flex items-center px-3 py-1.5 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm rounded-lg font-medium transition-colors"
                            >
                                View Setup Guide
                                <ExternalLink className="ml-2 h-3.5 w-3.5" />
                            </button>
                        </div>
                    </div>
                </div>

                {/* Security Notice */}
                <div className="bg-[#1E1E1E] border border-[#0D47A1]/30 rounded-lg p-4">
                    <div className="flex gap-3">
                        <AlertCircle className="h-5 w-5 text-[#1976D2] flex-shrink-0 mt-0.5" />
                        <div>
                            <h3 className="text-sm font-medium text-[#F5F5F5] mb-1">Security Best Practices</h3>
                            <ul className="text-sm text-[#808080] space-y-1 list-disc list-inside">
                                <li>Tokens are only shown once at creation — store them securely</li>
                                <li>Use separate tokens for different applications</li>
                                <li>Revoke tokens immediately if compromised</li>
                                <li>Regularly rotate tokens for better security</li>
                            </ul>
                        </div>
                    </div>
                </div>

                {/* Error */}
                {error && (
                    <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-4 flex gap-3">
                        <AlertCircle className="h-5 w-5 text-red-400 flex-shrink-0 mt-0.5" />
                        <p className="text-sm text-red-400">{error}</p>
                    </div>
                )}

                {/* Tokens */}
                {loading ? (
                    <div className="flex justify-center items-center py-16">
                        <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-[#0D47A1]" />
                    </div>
                ) : tokens.length === 0 ? (
                    <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg p-12 text-center">
                        <Key className="mx-auto h-10 w-10 text-[#808080] mb-4" />
                        <h3 className="text-base font-medium text-[#F5F5F5] mb-1">No API tokens yet</h3>
                        <p className="text-sm text-[#808080] mb-5">
                            Create your first API token to start using external integrations
                        </p>
                        <button
                            onClick={() => setShowNewTokenModal(true)}
                            className="inline-flex items-center px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-medium rounded-lg transition-colors"
                        >
                            <Plus className="h-4 w-4 mr-2" />
                            Generate Token
                        </button>
                    </div>
                ) : (
                    <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-lg divide-y divide-[#2A2A2A]">
                        {tokens.map((token) => (
                            <div key={token.id} className="p-5 hover:bg-[#242424] transition-colors">
                                <div className="flex items-start justify-between gap-4">
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-1">
                                            <Key className="h-4 w-4 text-[#808080] flex-shrink-0" />
                                            <h3 className="text-sm font-medium text-[#F5F5F5]">{token.name}</h3>
                                            {token.is_active ? (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-[#00C853]/10 text-[#00C853] border border-[#00C853]/20">
                                                    <CheckCircle className="h-3 w-3" />
                                                    Active
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-[#2A2A2A] text-[#808080]">
                                                    Inactive
                                                </span>
                                            )}
                                        </div>
                                        <code className="text-xs font-mono text-[#808080] bg-[#121212] px-2 py-1 rounded">
                                            {token.token_prefix}...
                                        </code>
                                        <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-[#808080]">
                                            <div className="flex items-center gap-1">
                                                <Activity className="h-3.5 w-3.5" />
                                                {token.usage_count} requests
                                            </div>
                                            <div className="flex items-center gap-1">
                                                <Clock className="h-3.5 w-3.5" />
                                                Last used: {formatDate(token.last_used_at)}
                                            </div>
                                            <div className="text-[#606060]">
                                                Created {formatDate(token.created_at)}
                                            </div>
                                        </div>
                                        <div className="mt-2 flex flex-wrap gap-1.5">
                                            {token.scopes.map((scope) => (
                                                <span
                                                    key={scope}
                                                    className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-[#0D47A1]/20 text-[#1976D2] border border-[#0D47A1]/30"
                                                >
                                                    {scope}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => handleRevokeToken(token.id, token.name)}
                                        className="flex-shrink-0 inline-flex items-center px-3 py-1.5 border border-red-500/30 rounded-lg text-sm font-medium text-red-400 hover:bg-red-500/10 transition-colors"
                                    >
                                        <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                                        Revoke
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* New Token Modal */}
            {showNewTokenModal && (
                <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
                    <div className="bg-[#1E1E1E] border border-[#2A2A2A] rounded-xl shadow-2xl max-w-md w-full p-6">
                        {generatedToken ? (
                            <>
                                <div className="text-center mb-5">
                                    <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-[#00C853]/10 mb-3">
                                        <CheckCircle className="h-6 w-6 text-[#00C853]" />
                                    </div>
                                    <h3 className="text-lg font-semibold text-[#F5F5F5]">Token Created!</h3>
                                    <p className="text-sm text-[#808080] mt-1">
                                        Copy this token now — you won't be able to see it again.
                                    </p>
                                </div>
                                <div className="bg-[#121212] border border-[#2A2A2A] rounded-lg p-4 mb-5">
                                    <div className="flex items-center gap-3">
                                        <code className="flex-1 text-sm font-mono text-[#F5F5F5] break-all">
                                            {generatedToken}
                                        </code>
                                        <button
                                            onClick={() => handleCopyToken(generatedToken)}
                                            className="flex-shrink-0 inline-flex items-center px-3 py-1.5 bg-[#2A2A2A] hover:bg-[#333] text-[#F5F5F5] text-sm rounded-lg transition-colors"
                                        >
                                            {copySuccess ? (
                                                <>
                                                    <CheckCircle className="h-4 w-4 mr-1.5 text-[#00C853]" />
                                                    Copied!
                                                </>
                                            ) : (
                                                <>
                                                    <Copy className="h-4 w-4 mr-1.5" />
                                                    Copy
                                                </>
                                            )}
                                        </button>
                                    </div>
                                </div>
                                <div className="flex justify-end">
                                    <button
                                        onClick={closeModal}
                                        className="px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-medium rounded-lg transition-colors"
                                    >
                                        Done
                                    </button>
                                </div>
                            </>
                        ) : (
                            <>
                                <h3 className="text-lg font-semibold text-[#F5F5F5] mb-5">
                                    Create New API Token
                                </h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-medium text-[#B0B0B0] mb-1.5">
                                            Token Name
                                        </label>
                                        <input
                                            type="text"
                                            value={newTokenName}
                                            onChange={(e) => setNewTokenName(e.target.value)}
                                            placeholder="e.g., OpenClaw Agent"
                                            className="w-full px-3 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] text-sm focus:outline-none focus:border-[#0D47A1] transition-colors"
                                        />
                                        <p className="mt-1 text-xs text-[#808080]">
                                            A descriptive name to help you remember what this token is for
                                        </p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                            Scopes
                                        </label>
                                        <label className="flex items-center gap-2 cursor-pointer">
                                            <input
                                                type="checkbox"
                                                checked={newTokenScopes.includes('linkedin:publish')}
                                                onChange={(e) => {
                                                    if (e.target.checked) {
                                                        setNewTokenScopes([...newTokenScopes, 'linkedin:publish']);
                                                    } else {
                                                        setNewTokenScopes(newTokenScopes.filter(s => s !== 'linkedin:publish'));
                                                    }
                                                }}
                                                className="rounded border-[#2A2A2A] bg-[#121212] text-[#0D47A1] focus:ring-[#0D47A1]"
                                            />
                                            <span className="text-sm text-[#B0B0B0]">
                                                linkedin:publish — Publish LinkedIn posts
                                            </span>
                                        </label>
                                    </div>
                                </div>
                                <div className="mt-6 flex justify-end gap-3">
                                    <button
                                        onClick={closeModal}
                                        className="px-4 py-2 border border-[#2A2A2A] rounded-lg text-sm font-medium text-[#B0B0B0] hover:bg-[#2A2A2A] transition-colors"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        onClick={handleCreateToken}
                                        disabled={creating || !newTokenName.trim() || newTokenScopes.length === 0}
                                        className="px-4 py-2 bg-[#0D47A1] hover:bg-[#1976D2] text-white text-sm font-medium rounded-lg transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                                    >
                                        {creating ? 'Creating...' : 'Create Token'}
                                    </button>
                                </div>
                            </>
                        )}
                    </div>
                </div>
            )}
        </DashboardPageLayout>
    );
}
