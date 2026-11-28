// Dashboard data types

export interface HeroLeadData {
    name: string;
    personName: string;
    title: string;
    platform: 'instagram' | 'linkedin' | 'twitter';
    platformDisplay: string;
    avatarUrl: string;
    message: string;
    messageTimestamp: string;
    relativeTime: string;
    score: number;
    scoreLabel: 'High Intent' | 'Good Fit' | 'Engaged' | 'Active';
    chatId?: string;
    campaignId?: string;
    accountId?: string;
    leadId?: string;
    source?: 'inbox' | 'dm';
    hasReplied?: boolean;
}

export interface HeroLeadResponse {
    leadData: HeroLeadData | null;
    isEmpty: boolean;
}
