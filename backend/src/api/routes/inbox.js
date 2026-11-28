// src/api/routes/inbox.js - Unified inbox for Instagram & LinkedIn messages

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { unipileClient } from '../../services/unipile/client.js';
import { authMiddleware } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/inbox/chats
 * Fetch all chats from all connected Instagram & LinkedIn accounts
 */
router.get('/chats', authMiddleware, async (req, res) => {
    try {
        const { unread, limit = 50 } = req.query;

        console.log(`[Inbox] Fetching chats for user ${req.user.id}`);

        // Get all active Instagram & LinkedIn accounts for user
        const { data: accounts, error: accountsError } = await supabase
            .from('social_accounts')
            .select('id, unipile_account_id, username, platforms(name, display_name)')
            .eq('user_id', req.user.id)
            .in('platforms.name', ['instagram', 'linkedin'])
            .eq('status', 'active')
            .not('unipile_account_id', 'is', null);

        if (accountsError) {
            console.error('[Inbox] Error fetching accounts:', accountsError);
            return res.status(500).json({ error: accountsError.message });
        }

        if (!accounts || accounts.length === 0) {
            console.log('[Inbox] No Instagram or LinkedIn accounts connected');
            return res.json({
                chats: [],
                total: 0,
                message: 'No Instagram or LinkedIn accounts connected'
            });
        }

        console.log(`[Inbox] Found ${accounts.length} connected accounts`);

        // Fetch chats and attendees from all accounts in parallel
        const chatPromises = accounts.map(async (account) => {
            try {
                console.log(`[Inbox] Fetching chats for account ${account.id} (@${account.username})`);

                // Fetch chats and attendees in parallel
                const [chatResult, attendeesResult] = await Promise.all([
                    unipileClient.getChats(account.unipile_account_id, {
                        unread: unread === 'true' ? true : undefined,
                        limit: parseInt(limit)
                    }),
                    unipileClient.getChatAttendees(account.unipile_account_id)
                ]);

                console.log(`[Inbox] Got ${chatResult.items.length} chats, ${attendeesResult.items.length} attendees for account ${account.id}`);

                // Build attendee lookup by provider_id (excluding self)
                const attendeeMap = {};
                for (const attendee of attendeesResult.items) {
                    if (attendee.is_self !== 1) {
                        attendeeMap[attendee.provider_id] = attendee;
                    }
                }

                // Enrich chats with account info and resolved attendee name
                return chatResult.items.map(chat => {
                    const attendee = attendeeMap[chat.attendee_provider_id];
                    return {
                        ...chat,
                        name: chat.name || (attendee ? attendee.name : null),
                        attendee_picture_url: attendee?.picture_url || null,
                        _account: {
                            id: account.id,
                            username: account.username,
                            platform: account.platforms.name,
                            platform_display_name: account.platforms.display_name
                        }
                    };
                });
            } catch (error) {
                console.error(`[Inbox] Failed to fetch chats for account ${account.id}:`, error);
                return [];
            }
        });

        const chatArrays = await Promise.all(chatPromises);
        const allChats = chatArrays.flat();

        // Sort by timestamp (most recent first)
        allChats.sort((a, b) => {
            const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
            const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
            return timeB - timeA;
        });

        console.log(`[Inbox] Total chats: ${allChats.length}`);

        res.json({
            chats: allChats,
            total: allChats.length,
            accounts: accounts.length
        });

    } catch (error) {
        console.error('[Inbox] Error fetching inbox chats:', error);
        res.status(500).json({ error: 'Failed to fetch chats' });
    }
});

/**
 * GET /api/inbox/chats/:chatId/messages
 * Fetch messages for a specific chat
 */
router.get('/chats/:chatId/messages', authMiddleware, async (req, res) => {
    try {
        const { chatId } = req.params;
        const { account_id, limit = 50, cursor, before, after } = req.query;

        console.log(`[Inbox] Fetching messages for chat ${chatId}, account ${account_id}`);

        if (!account_id) {
            return res.status(400).json({
                error: 'account_id query parameter is required'
            });
        }

        // Verify account belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('id, unipile_account_id, username, platforms(name)')
            .eq('id', account_id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            console.error('[Inbox] Account not found or unauthorized');
            return res.status(404).json({ error: 'Account not found' });
        }

        if (!account.unipile_account_id) {
            return res.status(400).json({
                error: 'Account is not connected via Unipile'
            });
        }

        // Fetch messages from Unipile
        const result = await unipileClient.getChatMessages(
            chatId,
            account.unipile_account_id,
            {
                limit: parseInt(limit),
                cursor,
                before,
                after
            }
        );

        console.log(`[Inbox] Got ${result.items.length} messages for chat ${chatId}`);

        res.json({
            messages: result.items,
            cursor: result.cursor,
            chat_id: chatId,
            account: {
                id: account.id,
                username: account.username,
                platform: account.platforms.name
            }
        });

    } catch (error) {
        console.error('[Inbox] Error fetching chat messages:', error);
        res.status(500).json({ error: 'Failed to fetch messages' });
    }
});

/**
 * POST /api/inbox/chats/:chatId/messages
 * Send a message in a chat
 */
router.post('/chats/:chatId/messages', authMiddleware, async (req, res) => {
    try {
        const { chatId } = req.params;
        const { account_id, text, attachments = [] } = req.body;

        console.log(`[Inbox] Sending message in chat ${chatId}, account ${account_id}`);

        if (!account_id || !text) {
            return res.status(400).json({
                error: 'account_id and text are required'
            });
        }

        // Verify account belongs to user
        const { data: account, error: accountError } = await supabase
            .from('social_accounts')
            .select('id, unipile_account_id, username')
            .eq('id', account_id)
            .eq('user_id', req.user.id)
            .single();

        if (accountError || !account) {
            console.error('[Inbox] Account not found or unauthorized');
            return res.status(404).json({ error: 'Account not found' });
        }

        if (!account.unipile_account_id) {
            return res.status(400).json({
                error: 'Account is not connected via Unipile'
            });
        }

        // Send message using existing method
        const result = await unipileClient.sendChatMessage(
            account.unipile_account_id,
            chatId,
            text,
            attachments
        );

        console.log(`[Inbox] ✓ Message sent successfully in chat ${chatId}`);

        res.json({
            success: true,
            message: 'Message sent successfully',
            data: result.data
        });

    } catch (error) {
        console.error('[Inbox] Error sending message:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to send message',
            details: error.message
        });
    }
});

export default router;
