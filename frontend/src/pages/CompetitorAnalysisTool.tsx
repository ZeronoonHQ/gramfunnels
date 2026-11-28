import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Target, ArrowLeft, Download, Loader2, AlertCircle, TrendingUp, MessageSquare, Building2, FileText, ExternalLink } from 'lucide-react';
import DashboardSidebar from '../components/DashboardSidebar';
import { analyzePost, fetchCompanyPosts, fetchCompanyComments } from '../utils/competitorAnalysisApi';
import type { ReactionData, CommentData, CompanyPost, CompanyProfile, CommentWithPostInfo } from '../utils/competitorAnalysisApi';

type AnalysisMode = 'single-post' | 'company-posts';
type FetchType = 'reactions' | 'comments' | 'both';
type TabType = 'reactions' | 'comments';

const CompetitorAnalysisTool: React.FC = () => {
    const navigate = useNavigate();

    // Mode selection
    const [analysisMode, setAnalysisMode] = useState<AnalysisMode>('single-post');

    // Form state
    const [postUrl, setPostUrl] = useState('');
    const [companyIdentifier, setCompanyIdentifier] = useState('');
    const [keywords, setKeywords] = useState('');
    const [fetchType, setFetchType] = useState<FetchType>('both');
    const [limit, setLimit] = useState(100);
    const [companyPostLimit, setCompanyPostLimit] = useState(20);

    // Results state
    const [reactions, setReactions] = useState<ReactionData[]>([]);
    const [comments, setComments] = useState<CommentData[]>([]);
    const [companyComments, setCompanyComments] = useState<CommentWithPostInfo[]>([]);
    const [companyPosts, setCompanyPosts] = useState<CompanyPost[]>([]);
    const [companyProfile, setCompanyProfile] = useState<CompanyProfile | null>(null);
    const [selectedPost, setSelectedPost] = useState<CompanyPost | null>(null);
    const [activeTab, setActiveTab] = useState<TabType>('reactions');
    const [postsScanned, setPostsScanned] = useState(0);

    // UI state
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasResults, setHasResults] = useState(false);
    const [hasCompanyResults, setHasCompanyResults] = useState(false);

    const handleFetchCompanyComments = async () => {
        if (!companyIdentifier.trim()) {
            setError('Please enter a LinkedIn company page URL or company name');
            return;
        }

        setIsLoading(true);
        setError(null);
        setHasCompanyResults(false);
        setCompanyComments([]);
        setCompanyProfile(null);
        setPostsScanned(0);

        try {
            const keywordList = keywords.split(',').map(k => k.trim()).filter(k => k);
            const response = await fetchCompanyComments(
                companyIdentifier,
                keywordList,
                limit,
                companyPostLimit
            );

            if (response.success && response.data) {
                setCompanyComments(response.data.comments);
                setCompanyProfile(response.data.company);
                setPostsScanned(response.data.metadata.postsScanned);
                setHasCompanyResults(true);
            } else {
                setError(response.error || 'Failed to fetch company comments');
            }
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred');
        } finally {
            setIsLoading(false);
        }
    };

    const filterByKeywords = (text: string): boolean => {
        if (!keywords.trim()) return true;

        const keywordList = keywords.split(',').map(k => k.trim().toLowerCase()).filter(k => k);
        if (keywordList.length === 0) return true;

        const lowerText = text.toLowerCase();
        return keywordList.some(keyword => lowerText.includes(keyword));
    };

    const handleAnalyzeCompanyPost = async (post: CompanyPost) => {
        setSelectedPost(post);
        setPostUrl(post.postUrl);
        setIsLoading(true);
        setError(null);
        setHasResults(false);

        try {
            const response = await analyzePost(post.postUrl, fetchType, limit);

            if (response.success && response.data) {
                // Filter comments by keywords if provided
                let filteredComments = response.data.comments;
                if (keywords.trim() && filteredComments.length > 0) {
                    filteredComments = filteredComments.filter(comment =>
                        filterByKeywords(comment.commentText)
                    );
                }

                setReactions(response.data.reactions);
                setComments(filteredComments);
                setHasResults(true);

                // Set active tab based on what was fetched
                if (fetchType === 'reactions') {
                    setActiveTab('reactions');
                } else if (fetchType === 'comments') {
                    setActiveTab('comments');
                } else {
                    setActiveTab(response.data.reactions.length > 0 ? 'reactions' : 'comments');
                }
            } else {
                setError(response.error || 'Failed to analyze post');
            }
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred');
        } finally {
            setIsLoading(false);
        }
    };

    const handleAnalyze = async () => {
        if (!postUrl.trim()) {
            setError('Please enter a LinkedIn post URL');
            return;
        }

        setIsLoading(true);
        setError(null);
        setHasResults(false);

        try {
            const response = await analyzePost(postUrl, fetchType, limit);

            if (response.success && response.data) {
                // Filter comments by keywords if provided
                let filteredComments = response.data.comments;
                if (keywords.trim() && filteredComments.length > 0) {
                    filteredComments = filteredComments.filter(comment =>
                        filterByKeywords(comment.commentText)
                    );
                }

                setReactions(response.data.reactions);
                setComments(filteredComments);
                setHasResults(true);

                // Set active tab based on what was fetched
                if (fetchType === 'reactions') {
                    setActiveTab('reactions');
                } else if (fetchType === 'comments') {
                    setActiveTab('comments');
                } else {
                    // Default to reactions if both
                    setActiveTab(response.data.reactions.length > 0 ? 'reactions' : 'comments');
                }
            } else {
                setError(response.error || 'Failed to analyze post');
            }
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred');
        } finally {
            setIsLoading(false);
        }
    };

    const handleExportCSV = () => {
        const csvRows: string[] = [];
        const headers = ['Type', 'Name', 'Headline', 'Profile URL', 'Reaction/Comment', 'Date'];
        csvRows.push(headers.join(','));

        // Add reactions
        reactions.forEach(reaction => {
            const row = [
                'Reaction',
                `"${reaction.name.replace(/"/g, '""')}"`,
                `"${reaction.headline.replace(/"/g, '""')}"`,
                reaction.profileUrl,
                reaction.reactionType,
                reaction.date
            ];
            csvRows.push(row.join(','));
        });

        // Add comments
        comments.forEach(comment => {
            const row = [
                'Comment',
                `"${comment.name.replace(/"/g, '""')}"`,
                `"${comment.headline.replace(/"/g, '""')}"`,
                comment.profileUrl,
                `"${comment.commentText.replace(/"/g, '""')}"`,
                comment.commentDate
            ];
            csvRows.push(row.join(','));
        });

        const csvContent = csvRows.join('\n');
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.setAttribute('href', url);
        link.setAttribute('download', `competitor-analysis-${Date.now()}.csv`);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    };

    const currentData = activeTab === 'reactions' ? reactions : comments;

    // Helper to highlight keywords in text
    const highlightKeywords = (text: string) => {
        if (!keywords.trim()) return text;

        const keywordList = keywords.split(',').map(k => k.trim()).filter(k => k);
        if (keywordList.length === 0) return text;

        let highlightedText = text;
        keywordList.forEach(keyword => {
            const regex = new RegExp(`(${keyword})`, 'gi');
            highlightedText = highlightedText.replace(regex, '<mark class="bg-[#0D47A1]/30 text-[#F5F5F5] px-1 rounded">$1</mark>');
        });

        return highlightedText;
    };

    return (
        <div className="min-h-screen bg-[#121212]">
            <DashboardSidebar activePage="competitor-analysis" setActivePage={() => { }} />

            <div className="lg:ml-72 p-6">
                {/* Header */}
                <div className="mb-8">
                    <button
                        onClick={() => navigate('/dashboard')}
                        className="flex items-center gap-2 text-[#808080] hover:text-[#F5F5F5] transition-colors mb-4"
                    >
                        <ArrowLeft className="w-4 h-4" />
                        <span className="text-sm">Back to Dashboard</span>
                    </button>

                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#0D47A1] rounded-lg flex items-center justify-center">
                            <Target className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-semibold text-[#F5F5F5]">Competitor Analysis</h1>
                            <p className="text-[#808080] text-sm">Analyze engagement on any LinkedIn post</p>
                        </div>
                    </div>
                </div>

                {/* Input Form */}
                <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6 mb-6">
                    {/* Mode Selector */}
                    <div className="mb-6">
                        <h2 className="text-lg font-medium text-[#F5F5F5] mb-4">Analysis Type</h2>
                        <div className="flex gap-2">
                            <button
                                onClick={() => {
                                    setAnalysisMode('single-post');
                                    setError(null);
                                    setHasResults(false);
                                    setHasCompanyResults(false);
                                }}
                                className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
                                    analysisMode === 'single-post'
                                        ? 'bg-[#0D47A1] text-white'
                                        : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A]'
                                }`}
                            >
                                <FileText className="w-4 h-4" />
                                Single Post Analysis
                            </button>
                            <button
                                onClick={() => {
                                    setAnalysisMode('company-posts');
                                    setError(null);
                                    setHasResults(false);
                                    setHasCompanyResults(false);
                                }}
                                className={`flex-1 px-4 py-3 rounded-lg font-medium transition-colors flex items-center justify-center gap-2 ${
                                    analysisMode === 'company-posts'
                                        ? 'bg-[#0D47A1] text-white'
                                        : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A]'
                                }`}
                            >
                                <Building2 className="w-4 h-4" />
                                Company Posts
                            </button>
                        </div>
                    </div>

                    {analysisMode === 'single-post' ? (
                        <>
                            <h2 className="text-lg font-medium text-[#F5F5F5] mb-4">Post Details</h2>

                            {/* Post URL Input */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    LinkedIn Post URL
                                </label>
                                <input
                                    type="text"
                                    value={postUrl}
                                    onChange={(e) => setPostUrl(e.target.value)}
                                    placeholder="https://www.linkedin.com/posts/username_activity-1234567890..."
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1]"
                                />
                            </div>

                            {/* Keywords Filter */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    Filter Comments by Keywords (optional)
                                </label>
                                <input
                                    type="text"
                                    value={keywords}
                                    onChange={(e) => setKeywords(e.target.value)}
                                    placeholder="e.g., interested, pricing, demo"
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1]"
                                />
                                <p className="text-xs text-[#808080] mt-1">Only comments containing these keywords will be shown (comma-separated)</p>
                            </div>

                    {/* Fetch Type Selector */}
                    <div className="mb-4">
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            What to Fetch
                        </label>
                        <div className="flex gap-2">
                            <button
                                onClick={() => setFetchType('reactions')}
                                className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                                    fetchType === 'reactions'
                                        ? 'bg-[#0D47A1] text-white'
                                        : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A]'
                                }`}
                            >
                                <TrendingUp className="w-4 h-4 inline mr-2" />
                                Reactions Only
                            </button>
                            <button
                                onClick={() => setFetchType('comments')}
                                className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                                    fetchType === 'comments'
                                        ? 'bg-[#0D47A1] text-white'
                                        : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A]'
                                }`}
                            >
                                <MessageSquare className="w-4 h-4 inline mr-2" />
                                Comments Only
                            </button>
                            <button
                                onClick={() => setFetchType('both')}
                                className={`flex-1 px-4 py-2 rounded-lg font-medium transition-colors ${
                                    fetchType === 'both'
                                        ? 'bg-[#0D47A1] text-white'
                                        : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5] border border-[#2A2A2A]'
                                }`}
                            >
                                Both
                            </button>
                        </div>
                    </div>

                    {/* Limit Selector */}
                    <div className="mb-6">
                        <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                            Limit
                        </label>
                        <select
                            value={limit}
                            onChange={(e) => setLimit(parseInt(e.target.value))}
                            className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                        >
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                            <option value={200}>200</option>
                            <option value={500}>500</option>
                        </select>
                    </div>

                    {/* Error Display */}
                    {error && (
                        <div className="mb-4 p-4 bg-[#F44336]/10 border border-[#F44336] rounded-lg flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 text-[#F44336] flex-shrink-0 mt-0.5" />
                            <div>
                                <p className="text-[#F44336] font-medium">Error</p>
                                <p className="text-[#F44336]/80 text-sm">{error}</p>
                            </div>
                        </div>
                    )}

                    {/* Analyze Button */}
                    <button
                        onClick={handleAnalyze}
                        disabled={isLoading || !postUrl.trim()}
                        className="w-full px-6 py-3 bg-[#0D47A1] text-white rounded-lg font-medium hover:bg-[#0D47A1]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                    >
                        {isLoading ? (
                            <>
                                <Loader2 className="w-5 h-5 animate-spin" />
                                Analyzing Post...
                            </>
                        ) : (
                            <>
                                <Target className="w-5 h-5" />
                                Analyze Post
                            </>
                        )}
                    </button>
                        </>
                    ) : (
                        <>
                            <h2 className="text-lg font-medium text-[#F5F5F5] mb-4">Company Details</h2>

                            {/* Company Identifier Input */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    LinkedIn Company Page URL or Name
                                </label>
                                <input
                                    type="text"
                                    value={companyIdentifier}
                                    onChange={(e) => setCompanyIdentifier(e.target.value)}
                                    placeholder="https://www.linkedin.com/company/microsoft/ or just 'microsoft'"
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1]"
                                />
                                <p className="text-xs text-[#808080] mt-1">Paste the company's LinkedIn page URL or enter the company name</p>
                            </div>

                            {/* Keywords Filter */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    Filter Comments by Keywords (optional)
                                </label>
                                <input
                                    type="text"
                                    value={keywords}
                                    onChange={(e) => setKeywords(e.target.value)}
                                    placeholder="e.g., interested, pricing, demo (leave empty to get all comments)"
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] placeholder-[#808080] focus:outline-none focus:border-[#0D47A1]"
                                />
                                <p className="text-xs text-[#808080] mt-1">Only comments containing these keywords will be returned (comma-separated). Leave empty for all comments.</p>
                            </div>

                            {/* Comment Limit */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    Number of Comments to Find
                                </label>
                                <select
                                    value={limit}
                                    onChange={(e) => setLimit(parseInt(e.target.value))}
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                                >
                                    <option value={10}>10</option>
                                    <option value={20}>20</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                </select>
                                <p className="text-xs text-[#808080] mt-1">System will scan posts until finding this many matching comments</p>
                            </div>

                            {/* Max Posts to Scan */}
                            <div className="mb-4">
                                <label className="block text-sm font-medium text-[#B0B0B0] mb-2">
                                    Maximum Posts to Scan
                                </label>
                                <select
                                    value={companyPostLimit}
                                    onChange={(e) => setCompanyPostLimit(parseInt(e.target.value))}
                                    className="w-full px-4 py-2 bg-[#121212] border border-[#2A2A2A] rounded-lg text-[#F5F5F5] focus:outline-none focus:border-[#0D47A1]"
                                >
                                    <option value={20}>20</option>
                                    <option value={50}>50</option>
                                    <option value={100}>100</option>
                                </select>
                                <p className="text-xs text-[#808080] mt-1">Stops after scanning this many posts (prevents long wait times)</p>
                            </div>

                            {/* Error Display */}
                            {error && (
                                <div className="mb-4 p-4 bg-[#F44336]/10 border border-[#F44336] rounded-lg flex items-start gap-3">
                                    <AlertCircle className="w-5 h-5 text-[#F44336] flex-shrink-0 mt-0.5" />
                                    <div>
                                        <p className="text-[#F44336] font-medium">Error</p>
                                        <p className="text-[#F44336]/80 text-sm">{error}</p>
                                    </div>
                                </div>
                            )}

                            {/* Fetch Button */}
                            <button
                                onClick={handleFetchCompanyComments}
                                disabled={isLoading || !companyIdentifier.trim()}
                                className="w-full px-6 py-3 bg-[#0D47A1] text-white rounded-lg font-medium hover:bg-[#0D47A1]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                            >
                                {isLoading ? (
                                    <>
                                        <Loader2 className="w-5 h-5 animate-spin" />
                                        Scanning Posts for Comments...
                                    </>
                                ) : (
                                    <>
                                        <MessageSquare className="w-5 h-5" />
                                        Fetch Comments
                                    </>
                                )}
                            </button>
                        </>
                    )}
                </div>

                {/* Company Comments Results */}
                {hasCompanyResults && companyProfile && (
                    <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6 mb-6">
                        {/* Company Header */}
                        <div className="flex items-start gap-4 mb-6 pb-6 border-b border-[#2A2A2A]">
                            {companyProfile.logo && (
                                <img
                                    src={companyProfile.logo}
                                    alt={companyProfile.name}
                                    className="w-16 h-16 rounded-lg object-cover"
                                />
                            )}
                            <div className="flex-1">
                                <h2 className="text-xl font-semibold text-[#F5F5F5] mb-1">{companyProfile.name}</h2>
                                <p className="text-[#808080] text-sm mb-2">{companyProfile.tagline}</p>
                                <div className="flex items-center gap-4 text-sm text-[#808080]">
                                    <span>{companyProfile.followersCount?.toLocaleString()} followers</span>
                                    {companyProfile.industry && companyProfile.industry.length > 0 && (
                                        <span>• {companyProfile.industry.join(', ')}</span>
                                    )}
                                </div>
                            </div>
                            <a
                                href={companyProfile.profileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#0D47A1] hover:text-[#0D47A1]/80 flex items-center gap-1"
                            >
                                <ExternalLink className="w-4 h-4" />
                            </a>
                        </div>

                        {/* Results Header */}
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-4">
                                <h3 className="text-lg font-medium text-[#F5F5F5]">
                                    {keywords.trim() ? 'Filtered Comments' : 'Comments'} ({companyComments.length})
                                </h3>
                                <span className="text-sm px-3 py-1 bg-[#0D47A1]/20 text-[#0D47A1] rounded-full">
                                    {postsScanned} posts scanned
                                </span>
                                {keywords.trim() && (
                                    <span className="text-sm px-3 py-1 bg-[#00C853]/20 text-[#00C853] rounded-full">
                                        Keywords: {keywords}
                                    </span>
                                )}
                            </div>
                            {companyComments.length > 0 && (
                                <button
                                    onClick={() => {
                                        const csvRows: string[] = [];
                                        const headers = ['Name', 'Headline', 'Profile URL', 'Comment', 'Comment Date', 'Post URL', 'Post Text', 'Post Date'];
                                        csvRows.push(headers.join(','));

                                        companyComments.forEach(comment => {
                                            const row = [
                                                `"${comment.name.replace(/"/g, '""')}"`,
                                                `"${comment.headline.replace(/"/g, '""')}"`,
                                                comment.profileUrl,
                                                `"${comment.commentText.replace(/"/g, '""')}"`,
                                                comment.commentDate,
                                                comment.postUrl,
                                                `"${comment.postText.replace(/"/g, '""')}"`,
                                                comment.postDate
                                            ];
                                            csvRows.push(row.join(','));
                                        });

                                        const csvContent = csvRows.join('\n');
                                        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                                        const url = URL.createObjectURL(blob);
                                        const link = document.createElement('a');
                                        link.setAttribute('href', url);
                                        link.setAttribute('download', `company-comments-${Date.now()}.csv`);
                                        link.style.visibility = 'hidden';
                                        document.body.appendChild(link);
                                        link.click();
                                        document.body.removeChild(link);
                                    }}
                                    className="px-4 py-2 bg-[#00C853] text-white rounded-lg font-medium hover:bg-[#00C853]/90 transition-colors flex items-center gap-2"
                                >
                                    <Download className="w-4 h-4" />
                                    Export CSV
                                </button>
                            )}
                        </div>

                        {/* Comments Table */}
                        {companyComments.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-[#808080]">
                                    {keywords.trim()
                                        ? `No comments found matching keywords: "${keywords}"`
                                        : 'No comments found'}
                                </p>
                                <p className="text-[#808080] text-sm mt-2">
                                    Scanned {postsScanned} posts. {keywords.trim() ? 'Try different keywords or increase max posts to scan.' : 'Try increasing max posts to scan.'}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-[#2A2A2A]">
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Profile</th>
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Name</th>
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Headline</th>
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Comment</th>
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Post</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {companyComments.map((comment, index) => (
                                            <tr key={index} className="border-b border-[#2A2A2A] hover:bg-[#121212]">
                                                <td className="py-3 px-4">
                                                    {comment.profilePictureUrl ? (
                                                        <img
                                                            src={comment.profilePictureUrl}
                                                            alt="Profile"
                                                            className="w-10 h-10 rounded-full object-cover"
                                                            onError={(e) => {
                                                                const target = e.target as HTMLImageElement;
                                                                target.style.display = 'none';
                                                                const parent = target.parentElement;
                                                                if (parent) {
                                                                    parent.innerHTML = '<div class="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center text-[#808080] font-medium">' +
                                                                        comment.name.charAt(0).toUpperCase() +
                                                                    '</div>';
                                                                }
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center text-[#808080] font-medium">
                                                            {comment.name.charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <a
                                                        href={comment.profileUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-[#0D47A1] hover:underline font-medium"
                                                    >
                                                        {comment.name}
                                                    </a>
                                                </td>
                                                <td className="py-3 px-4 text-[#808080] text-sm max-w-xs truncate">
                                                    {comment.headline}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <p
                                                        className="text-[#F5F5F5] text-sm line-clamp-2"
                                                        dangerouslySetInnerHTML={{
                                                            __html: highlightKeywords(comment.commentText)
                                                        }}
                                                    />
                                                    <span className="text-xs text-[#808080] mt-1">
                                                        {new Date(comment.commentDate).toLocaleDateString()}
                                                    </span>
                                                </td>
                                                <td className="py-3 px-4">
                                                    <a
                                                        href={comment.postUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-[#0D47A1] hover:underline text-sm flex items-center gap-1"
                                                    >
                                                        View Post
                                                        <ExternalLink className="w-3 h-3" />
                                                    </a>
                                                    <p className="text-xs text-[#808080] mt-1 line-clamp-1">
                                                        {comment.postText}
                                                    </p>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}

                {/* Single Post Results */}
                {hasResults && (
                    <div className="bg-[#1A1A1A] rounded-xl border border-[#2A2A2A] p-6">
                        <div className="flex items-center justify-between mb-6">
                            <div className="flex items-center gap-4">
                                <h2 className="text-lg font-medium text-[#F5F5F5]">Results</h2>
                                {keywords.trim() && activeTab === 'comments' && (
                                    <span className="text-sm px-3 py-1 bg-[#0D47A1]/20 text-[#0D47A1] rounded-full">
                                        Filtered by: {keywords}
                                    </span>
                                )}
                                <div className="flex gap-2">
                                    {(fetchType === 'reactions' || fetchType === 'both') && (
                                        <button
                                            onClick={() => setActiveTab('reactions')}
                                            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                                                activeTab === 'reactions'
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                                            }`}
                                        >
                                            Reactions ({reactions.length})
                                        </button>
                                    )}
                                    {(fetchType === 'comments' || fetchType === 'both') && (
                                        <button
                                            onClick={() => setActiveTab('comments')}
                                            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                                                activeTab === 'comments'
                                                    ? 'bg-[#0D47A1] text-white'
                                                    : 'bg-[#121212] text-[#808080] hover:text-[#F5F5F5]'
                                            }`}
                                        >
                                            Comments ({comments.length})
                                        </button>
                                    )}
                                </div>
                            </div>

                            <button
                                onClick={handleExportCSV}
                                className="px-4 py-2 bg-[#00C853] text-white rounded-lg font-medium hover:bg-[#00C853]/90 transition-colors flex items-center gap-2"
                            >
                                <Download className="w-4 h-4" />
                                Export CSV
                            </button>
                        </div>

                        {/* Results Table */}
                        {currentData.length === 0 ? (
                            <div className="text-center py-12">
                                <p className="text-[#808080]">
                                    {keywords.trim() && activeTab === 'comments'
                                        ? `No comments found matching keywords: "${keywords}". Try different keywords or remove the filter.`
                                        : `No ${activeTab} found for this post.`}
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead>
                                        <tr className="border-b border-[#2A2A2A]">
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Profile</th>
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Name</th>
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">Headline</th>
                                            <th className="text-left py-3 px-4 text-sm font-medium text-[#B0B0B0]">
                                                {activeTab === 'reactions' ? 'Reaction' : 'Comment'}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {currentData.map((item, index) => (
                                            <tr key={index} className="border-b border-[#2A2A2A] hover:bg-[#121212]">
                                                <td className="py-3 px-4">
                                                    {(activeTab === 'reactions'
                                                        ? (item as ReactionData).profilePictureUrl
                                                        : (item as CommentData).profilePictureUrl
                                                    ) ? (
                                                        <img
                                                            src={
                                                                activeTab === 'reactions'
                                                                    ? (item as ReactionData).profilePictureUrl
                                                                    : (item as CommentData).profilePictureUrl
                                                            }
                                                            alt="Profile"
                                                            className="w-10 h-10 rounded-full object-cover"
                                                            onError={(e) => {
                                                                const target = e.target as HTMLImageElement;
                                                                target.style.display = 'none';
                                                                const parent = target.parentElement;
                                                                if (parent) {
                                                                    parent.innerHTML = '<div class="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center text-[#808080] font-medium">' +
                                                                        (activeTab === 'reactions' ? (item as ReactionData).name : (item as CommentData).name).charAt(0).toUpperCase() +
                                                                    '</div>';
                                                                }
                                                            }}
                                                        />
                                                    ) : (
                                                        <div className="w-10 h-10 rounded-full bg-[#2A2A2A] flex items-center justify-center text-[#808080] font-medium">
                                                            {(activeTab === 'reactions'
                                                                ? (item as ReactionData).name
                                                                : (item as CommentData).name
                                                            ).charAt(0).toUpperCase()}
                                                        </div>
                                                    )}
                                                </td>
                                                <td className="py-3 px-4">
                                                    <a
                                                        href={
                                                            activeTab === 'reactions'
                                                                ? (item as ReactionData).profileUrl
                                                                : (item as CommentData).profileUrl
                                                        }
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="text-[#0D47A1] hover:underline font-medium"
                                                    >
                                                        {activeTab === 'reactions'
                                                            ? (item as ReactionData).name
                                                            : (item as CommentData).name}
                                                    </a>
                                                </td>
                                                <td className="py-3 px-4 text-[#808080] text-sm max-w-xs truncate">
                                                    {activeTab === 'reactions'
                                                        ? (item as ReactionData).headline
                                                        : (item as CommentData).headline}
                                                </td>
                                                <td className="py-3 px-4">
                                                    {activeTab === 'reactions' ? (
                                                        <span className="inline-block px-3 py-1 bg-[#0D47A1]/20 text-[#0D47A1] rounded-full text-sm font-medium">
                                                            {(item as ReactionData).reactionType}
                                                        </span>
                                                    ) : (
                                                        <p
                                                            className="text-[#F5F5F5] text-sm line-clamp-2"
                                                            dangerouslySetInnerHTML={{
                                                                __html: highlightKeywords((item as CommentData).commentText)
                                                            }}
                                                        />
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                )}
            </div>
        </div>
    );
};

export default CompetitorAnalysisTool;
