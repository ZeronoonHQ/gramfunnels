import React, { useState, useEffect, useRef } from 'react';
import { RefreshCw, Send, MessageCircle, Instagram, Linkedin } from 'lucide-react';
import DashboardSidebar from '../components/DashboardSidebar';
import { apiClient } from '../utils/apiClient';
import { useToast } from '../contexts/ToastContext';
import type { InboxChat, InboxMessage } from '../types/inbox';

const Inbox = () => {
    const { success: showSuccess, error: showError } = useToast();

    // State
    const [chats, setChats] = useState<InboxChat[]>([]);
    const [selectedChat, setSelectedChat] = useState<InboxChat | null>(null);
    const [messages, setMessages] = useState<InboxMessage[]>([]);
    const [messageText, setMessageText] = useState('');

    const [loading, setLoading] = useState(false);
    const [loadingMessages, setLoadingMessages] = useState(false);
    const [sending, setSending] = useState(false);

    // Auto-scroll ref for messages
    const messagesEndRef = useRef<HTMLDivElement>(null);

    // Load chats on mount
    useEffect(() => {
        loadChats();
    }, []);

    // Load messages when chat is selected
    useEffect(() => {
        if (selectedChat) {
            loadMessages(selectedChat);
        }
    }, [selectedChat]);

    // Auto-scroll to bottom when messages change
    useEffect(() => {
        scrollToBottom();
    }, [messages]);

    const scrollToBottom = () => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    };

    const loadChats = async () => {
        setLoading(true);
        try {
            const response = await apiClient.getInboxChats({ limit: 100 });
            // Sort chats by most recent first
            const sortedChats = (response.chats || []).sort((a, b) =>
                new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
            );
            setChats(sortedChats);
            console.log(`[Inbox] Loaded ${sortedChats.length} chats`);
        } catch (error) {
            showError('Failed to load chats');
            console.error('[Inbox] Error loading chats:', error);
        } finally {
            setLoading(false);
        }
    };

    const loadMessages = async (chat: InboxChat) => {
        setLoadingMessages(true);
        try {
            const response = await apiClient.getChatMessages(
                chat.id,
                chat._account.id,
                { limit: 50 }
            );
            // Sort messages chronologically (oldest first, newest at bottom)
            const sortedMessages = (response.messages || []).sort((a, b) =>
                new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
            );
            setMessages(sortedMessages);
            console.log(`[Inbox] Loaded ${sortedMessages.length} messages for chat ${chat.id}`);
        } catch (error) {
            showError('Failed to load messages');
            console.error('[Inbox] Error loading messages:', error);
        } finally {
            setLoadingMessages(false);
        }
    };

    const sendMessage = async () => {
        if (!messageText.trim() || !selectedChat) return;

        setSending(true);
        const optimisticMessage: InboxMessage = {
            id: `temp-${Date.now()}`,
            chat_id: selectedChat.id,
            text: messageText,
            sender_id: selectedChat.account_id, // Use account_id as sender_id for sent messages
            timestamp: new Date().toISOString(),
            type: 'TEXT',
            read: true
        };

        // Optimistic update
        setMessages(prev => [...prev, optimisticMessage]);
        const messageToSend = messageText;
        setMessageText('');

        try {
            await apiClient.sendInboxMessage(
                selectedChat.id,
                selectedChat._account.id,
                messageToSend
            );

            console.log('[Inbox] Message sent successfully');

            // Refresh messages to get actual message from server
            await loadMessages(selectedChat);
        } catch (error) {
            // Remove optimistic message on error
            setMessages(prev => prev.filter(m => m.id !== optimisticMessage.id));
            setMessageText(messageToSend); // Restore text
            showError('Failed to send message');
            console.error('[Inbox] Error sending message:', error);
        } finally {
            setSending(false);
        }
    };

    const getPlatformIcon = (platform: string) => {
        if (platform === 'instagram') return <Instagram size={16} className="text-[#E4405F]" />;
        if (platform === 'linkedin') return <Linkedin size={16} className="text-[#0A66C2]" />;
        return <MessageCircle size={16} />;
    };

    const formatTimestamp = (timestamp: string) => {
        const date = new Date(timestamp);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            // Today - show time
            return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        } else if (diffDays === 1) {
            return 'Yesterday';
        } else if (diffDays < 7) {
            return date.toLocaleDateString('en-US', { weekday: 'short' });
        } else {
            return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        }
    };

    return (
        <>
            <DashboardSidebar activePage="inbox" setActivePage={() => {}} />
            <div className="fixed left-0 lg:left-72 right-0 top-0 bottom-0 bg-[#121212] p-2 sm:pl-4 sm:pr-6 lg:pl-2 lg:pr-6 py-4 sm:py-6">
                <div className="bg-[#1E1E1E] rounded-2xl shadow-2xl h-full flex flex-col overflow-hidden">
                    {/* Header */}
                    <div className="px-6 py-4 border-b border-[#2A2A2A]">
                        <div className="flex items-center justify-between">
                            <div>
                                <h1 className="text-[#F5F5F5] text-2xl font-semibold">Unified Inbox</h1>
                                <p className="text-[#808080] text-sm mt-1">
                                    All your messages in one place
                                </p>
                            </div>
                            <button
                                onClick={() => window.location.reload()}
                                className="flex items-center gap-2 px-4 py-2 bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] transition-colors"
                            >
                                <RefreshCw size={16} />
                                Refresh
                            </button>
                        </div>
                    </div>

                    {/* Main Content - Split View */}
                    <div className="flex flex-1 overflow-hidden">
                    {/* Chat List - Left Panel */}
                    <div className="w-96 border-r border-[#2A2A2A] bg-[#1A1A1A] overflow-y-auto">
                        {loading ? (
                            <div className="flex items-center justify-center h-64">
                                <RefreshCw className="animate-spin text-[#808080]" size={32} />
                            </div>
                        ) : chats.length === 0 ? (
                            <div className="text-center py-12 px-4">
                                <MessageCircle size={48} className="mx-auto text-[#404040] mb-4" />
                                <p className="text-[#808080] text-sm">No conversations yet</p>
                                <p className="text-[#606060] text-xs mt-2">
                                    Connect social accounts to see messages
                                </p>
                            </div>
                        ) : (
                            <div className="divide-y divide-[#2A2A2A]">
                                {chats.map(chat => (
                                    <div
                                        key={chat.id}
                                        onClick={() => setSelectedChat(chat)}
                                        className={`p-4 cursor-pointer hover:bg-[#252525] transition-colors ${
                                            selectedChat?.id === chat.id ? 'bg-[#252525] border-l-2 border-[#0D47A1]' : ''
                                        }`}
                                    >
                                        <div className="flex items-start justify-between mb-2">
                                            <div className="flex items-center gap-2 flex-1 min-w-0">
                                                {getPlatformIcon(chat._account.platform)}
                                                <span className="text-[#F5F5F5] font-medium truncate">
                                                    {chat.name || 'Unknown'}
                                                </span>
                                            </div>
                                            {chat.unread_count > 0 && (
                                                <span className="bg-[#0D47A1] text-white text-xs px-2 py-0.5 rounded-full ml-2 flex-shrink-0">
                                                    {chat.unread_count}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center justify-between text-xs">
                                            <span className="text-[#606060] truncate flex-1">
                                                @{chat._account.username}
                                            </span>
                                            <span className="text-[#606060] ml-2 flex-shrink-0">
                                                {formatTimestamp(chat.timestamp)}
                                            </span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Message Thread - Right Panel */}
                    <div className="flex-1 flex flex-col bg-[#121212]">
                        {selectedChat ? (
                            <>
                                {/* Thread Header */}
                                <div className="bg-[#1A1A1A] border-b border-[#2A2A2A] px-6 py-4">
                                    <div className="flex items-center gap-3">
                                        {getPlatformIcon(selectedChat._account.platform)}
                                        <div>
                                            <h2 className="text-[#F5F5F5] font-medium">
                                                {selectedChat.name || 'Unknown'}
                                            </h2>
                                            <p className="text-[#606060] text-xs">
                                                via @{selectedChat._account.username} • {selectedChat._account.platform_display_name}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                {/* Messages */}
                                <div className="flex-1 overflow-y-auto p-6 space-y-4">
                                    {loadingMessages ? (
                                        <div className="flex items-center justify-center h-full">
                                            <RefreshCw className="animate-spin text-[#808080]" size={32} />
                                        </div>
                                    ) : messages.length === 0 ? (
                                        <div className="flex items-center justify-center h-full">
                                            <p className="text-[#606060] text-sm">No messages in this conversation</p>
                                        </div>
                                    ) : (
                                        <>
                                            {messages.map(message => {
                                                // Message is from user if sender_id is NOT the attendee
                                                const isFromUser = message.sender_id !== selectedChat.attendee_provider_id;

                                                return (
                                                <div
                                                    key={message.id}
                                                    className={`flex ${
                                                        isFromUser ? 'justify-end' : 'justify-start'
                                                    }`}
                                                >
                                                    <div
                                                        className={`max-w-[70%] rounded-lg px-4 py-2 ${
                                                            isFromUser
                                                                ? 'bg-[#0D47A1] text-white'
                                                                : 'bg-[#2A2A2A] text-[#F5F5F5]'
                                                        }`}
                                                    >
                                                        <p className="text-sm">{message.text}</p>
                                                        <p className="text-xs mt-1 opacity-70">
                                                            {new Date(message.timestamp).toLocaleTimeString('en-US', {
                                                                hour: 'numeric',
                                                                minute: '2-digit'
                                                            })}
                                                        </p>
                                                    </div>
                                                </div>
                                                );
                                            })}
                                            <div ref={messagesEndRef} />
                                        </>
                                    )}
                                </div>

                                {/* Message Input */}
                                <div className="bg-[#1A1A1A] border-t border-[#2A2A2A] p-4">
                                    {selectedChat.read_only === 1 ? (
                                        <div className="text-center py-3">
                                            <p className="text-[#808080] text-sm">
                                                This conversation is read-only
                                            </p>
                                        </div>
                                    ) : (
                                        <div className="flex gap-3">
                                            <input
                                                type="text"
                                                value={messageText}
                                                onChange={(e) => setMessageText(e.target.value)}
                                                onKeyPress={(e) => {
                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                        e.preventDefault();
                                                        sendMessage();
                                                    }
                                                }}
                                                placeholder="Type a message..."
                                                disabled={sending}
                                                className="flex-1 bg-[#252525] border border-[#2A2A2A] rounded-lg px-4 py-2 text-[#F5F5F5] placeholder-[#606060] focus:outline-none focus:border-[#0D47A1] disabled:opacity-50"
                                            />
                                            <button
                                                onClick={sendMessage}
                                                disabled={!messageText.trim() || sending}
                                                className="px-6 py-2 bg-[#0D47A1] text-white rounded-lg hover:bg-[#1565C0] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
                                            >
                                                <Send size={16} />
                                                {sending ? 'Sending...' : 'Send'}
                                            </button>
                                        </div>
                                    )}
                                </div>
                            </>
                        ) : (
                            <div className="flex items-center justify-center h-full">
                                <div className="text-center">
                                    <MessageCircle size={64} className="mx-auto text-[#404040] mb-4" />
                                    <p className="text-[#808080]">Select a conversation to view messages</p>
                                </div>
                            </div>
                        )}
                    </div>
                    </div>
                </div>
            </div>
        </>
    );
};

export default Inbox;
