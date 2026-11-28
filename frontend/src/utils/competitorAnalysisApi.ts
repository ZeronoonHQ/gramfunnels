/**
 * Competitor Analysis API Client
 *
 * API calls for analyzing competitor LinkedIn posts
 */

import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export type ReactionData = {
    name: string;
    headline: string;
    profilePictureUrl: string;
    profileUrl: string;
    reactionType: string;
    date: string;
};

export type CommentData = {
    name: string;
    headline: string;
    profilePictureUrl: string;
    profileUrl: string;
    commentText: string;
    commentDate: string;
};

export type AnalysisMetadata = {
    postId: string;
    postUrl: string;
    fetchType: string;
    requestedLimit: number;
    actualReactionsCount: number;
    actualCommentsCount: number;
    fetchedAt: string;
};

export type AnalysisResponse = {
    success: boolean;
    data?: {
        reactions: ReactionData[];
        comments: CommentData[];
        metadata: AnalysisMetadata;
    };
    error?: string;
};

export type CompanyPost = {
    postId: string;
    text: string;
    createdAt: string;
    likeCount: number;
    commentCount: number;
    repostCount: number;
    postUrl: string;
    author: {
        name: string;
        profileUrl: string;
        profilePicture: string;
    };
};

export type CompanyProfile = {
    id: string;
    name: string;
    description: string;
    tagline: string;
    profileUrl: string;
    logo: string;
    followersCount: number;
    industry: string[];
    website: string;
};

export type CompanyPostsResponse = {
    success: boolean;
    data?: {
        company: CompanyProfile;
        posts: CompanyPost[];
        metadata: {
            companyIdentifier: string;
            requestedLimit: number;
            actualPostCount: number;
            fetchedAt: string;
        };
    };
    error?: string;
};

export type CommentWithPostInfo = CommentData & {
    postId: string;
    postUrl: string;
    postText: string;
    postDate: string;
};

export type CompanyCommentsResponse = {
    success: boolean;
    data?: {
        company: CompanyProfile;
        comments: CommentWithPostInfo[];
        metadata: {
            companyIdentifier: string;
            keywords: string[];
            requestedCommentLimit: number;
            actualCommentCount: number;
            postsScanned: number;
            fetchedAt: string;
        };
    };
    error?: string;
};

/**
 * Fetch recent posts from a LinkedIn company
 */
export async function fetchCompanyPosts(
    companyIdentifier: string,
    limit: number
): Promise<CompanyPostsResponse> {
    try {
        const response = await axios.post<CompanyPostsResponse>(
            `${API_BASE_URL}/api/competitor-analysis/company-posts`,
            {
                companyIdentifier,
                limit
            },
            {
                timeout: 60000 // 1 minute timeout
            }
        );

        return response.data;
    } catch (error: any) {
        // Handle axios errors
        if (error.response) {
            return {
                success: false,
                error: error.response.data?.error || 'Server error occurred'
            };
        } else if (error.request) {
            return {
                success: false,
                error: 'Network error. Please check your connection and try again.'
            };
        } else {
            return {
                success: false,
                error: error.message || 'An unexpected error occurred'
            };
        }
    }
}

/**
 * Fetch comments from a company's posts filtered by keywords
 * Automatically scans through posts until finding the requested number of matching comments
 */
export async function fetchCompanyComments(
    companyIdentifier: string,
    keywords: string[],
    commentLimit: number,
    maxPostsToScan: number = 50
): Promise<CompanyCommentsResponse> {
    try {
        const response = await axios.post<CompanyCommentsResponse>(
            `${API_BASE_URL}/api/competitor-analysis/company-comments`,
            {
                companyIdentifier,
                keywords,
                commentLimit,
                maxPostsToScan
            },
            {
                timeout: 180000 // 3 minute timeout for scanning multiple posts
            }
        );

        return response.data;
    } catch (error: any) {
        if (error.response) {
            return {
                success: false,
                error: error.response.data?.error || 'Server error occurred'
            };
        } else if (error.request) {
            return {
                success: false,
                error: 'Network error. Please check your connection and try again.'
            };
        } else {
            return {
                success: false,
                error: error.message || 'An unexpected error occurred'
            };
        }
    }
}

/**
 * Analyze a LinkedIn post and fetch reactions/comments
 */
export async function analyzePost(
    postUrl: string,
    fetchType: 'reactions' | 'comments' | 'both',
    limit: number
): Promise<AnalysisResponse> {
    try {
        const response = await axios.post<AnalysisResponse>(
            `${API_BASE_URL}/api/competitor-analysis/analyze`,
            {
                postUrl,
                fetchType,
                limit
            },
            {
                timeout: 120000 // 2 minute timeout for large fetches
            }
        );

        return response.data;
    } catch (error: any) {
        // Handle axios errors
        if (error.response) {
            // Server responded with error
            return {
                success: false,
                error: error.response.data?.error || 'Server error occurred'
            };
        } else if (error.request) {
            // No response received
            return {
                success: false,
                error: 'Network error. Please check your connection and try again.'
            };
        } else {
            // Other errors
            return {
                success: false,
                error: error.message || 'An unexpected error occurred'
            };
        }
    }
}
