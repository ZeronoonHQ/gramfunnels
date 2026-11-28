// src/api/routes/dashboard.js - Dashboard data endpoints

import express from 'express';
import { supabase } from '../../config/supabase.js';
import { unipileClient } from '../../services/unipile/client.js';
import { authMiddleware } from '../middleware/auth.js';
import { getScoreLabel, getRelativeTimeString } from '../../services/leadScoring.js';

const router = express.Router();

/**
 * GET /api/dashboard/hero-lead
 * Get the most relevant LinkedIn conversation for the dashboard hero card
 * Prioritizes: unread chats > most recent chats
 */
router.get('/hero-lead', authMiddleware, async (req, res) => {
    try {
        const userId = req.user.id;
        console.log(`[Dashboard] Fetching hero lead for user ${userId}`);

        // Get active LinkedIn accounts
        const { data: accounts, error: accountsError } = await supabase
            .from('social_accounts')
            .select('id, unipile_account_id, username, platforms(name, display_name)')
            .eq('user_id', userId)
            .in('platforms.name', ['instagram', 'linkedin'])
            .eq('status', 'active')
            .not('unipile_account_id', 'is', null);

        if (accountsError || !accounts || accounts.length === 0) {
            return res.json({ leadData: null });
        }

        // Fetch chats and attendees from first account
        const account = accounts[0];
        const [chatResult, attendeesResult] = await Promise.all([
            unipileClient.getChats(account.unipile_account_id, { limit: 10 }),
            unipileClient.getChatAttendees(account.unipile_account_id)
        ]);

        if (!chatResult.items || chatResult.items.length === 0) {
            return res.json({ leadData: null });
        }

        // Build attendee lookup by provider_id (excluding self)
        const attendeeMap = {};
        for (const attendee of attendeesResult.items) {
            if (attendee.is_self !== 1) {
                attendeeMap[attendee.provider_id] = attendee;
            }
        }

        // Pick best chat: prefer unread, then most recent
        const chats = chatResult.items;
        chats.sort((a, b) => {
            // Unread first
            if (b.unread_count !== a.unread_count) {
                return b.unread_count - a.unread_count;
            }
            // Then by timestamp
            return new Date(b.timestamp) - new Date(a.timestamp);
        });

        const bestChat = chats[0];
        const attendee = attendeeMap[bestChat.attendee_provider_id];
        const name = bestChat.name || attendee?.name || 'Unknown';
        const occupation = attendee?.specifics?.occupation || '';
        const pictureUrl = attendee?.picture_url || null;

        // Fetch latest message for this chat
        let lastMessage = '';
        let hasReplied = false;
        try {
            const msgResult = await unipileClient.getChatMessages(
                bestChat.id,
                account.unipile_account_id,
                { limit: 5 }
            );
            if (msgResult.items && msgResult.items.length > 0) {
                // Latest message
                lastMessage = msgResult.items[0].text || '';
                // Check if the other person has replied (any message not from self)
                hasReplied = msgResult.items.some(m => !m.is_sender);
            }
        } catch (err) {
            console.error(`[Dashboard] Error fetching messages for hero chat:`, err.message);
        }

        const heroLead = {
            name,
            personName: name,
            title: occupation,
            platform: account.platforms.name,
            platformDisplay: account.platforms.display_name,
            avatarUrl: pictureUrl || `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=2A2A2A&color=F5F5F5`,
            message: lastMessage,
            messageTimestamp: bestChat.timestamp,
            relativeTime: getRelativeTimeString(bestChat.timestamp),
            chatId: bestChat.id,
            accountId: account.id,
            hasReplied,
            unreadCount: bestChat.unread_count,
            score: hasReplied ? 75 : 50,
            scoreLabel: hasReplied ? getScoreLabel(75) : getScoreLabel(50),
            source: 'inbox'
        };

        console.log(`[Dashboard] Hero lead: ${heroLead.name} (hasReplied: ${hasReplied}, unread: ${bestChat.unread_count})`);

        return res.json({ leadData: heroLead });

    } catch (error) {
        console.error('[Dashboard] Error fetching hero lead:', error);
        return res.status(500).json({
            error: 'Failed to fetch hero lead',
            message: error.message
        });
    }
});

export default router;
