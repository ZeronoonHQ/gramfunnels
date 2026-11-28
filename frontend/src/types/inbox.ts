// TypeScript interfaces for Unified Inbox feature

export interface InboxChat {
    id: string;
    account_id: string;
    account_type: 'INSTAGRAM' | 'LINKEDIN';
    name: string;
    timestamp: string;
    unread_count: number;
    archived: 0 | 1;
    pinned: 0 | 1;
    read_only: 0 | 1 | 2;
    provider_id: string;
    attendee_provider_id: string;
    _account: {
        id: string;
        username: string;
        platform: string;
        platform_display_name: string;
    };
}

export interface InboxMessage {
    id: string;
    chat_id: string;
    text: string;
    sender_id: string;
    timestamp: string;
    type: string;
    read: boolean;
    attachments?: Array<{
        url: string;
        type: string;
        filename?: string;
    }>;
}

export interface InboxState {
    chats: InboxChat[];
    selectedChat: InboxChat | null;
    messages: InboxMessage[];
    loading: boolean;
    sending: boolean;
    error: string | null;
}
