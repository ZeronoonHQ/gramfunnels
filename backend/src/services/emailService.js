import axios from 'axios';
import logger from '../utils/logger.js';

/**
 * Email service using Resend API
 * Handles sending campaign notifications and other transactional emails
 */
class EmailService {
    constructor() {
        this.apiKey = process.env.RESEND_API_KEY;
        this.fromEmail = 'GramFunnels Notifications <notifications@campaigns.gramfunnels.com>';
        this.replyToEmail = 'team@gramfunnels.com';
        this.defaultToEmail = process.env.NOTIFICATION_EMAIL || 'team@gramfunnels.com';
        this.apiUrl = 'https://api.resend.com/emails';

        if (!this.apiKey) {
            logger.warn('RESEND_API_KEY not found in environment variables. Email notifications will be disabled.');
        }
    }

    /**
     * Send an email using Resend API
     * @param {Object} params - Email parameters
     * @param {string} params.to - Recipient email address
     * @param {string} params.subject - Email subject
     * @param {string} params.html - HTML content
     * @param {string} [params.text] - Plain text content (optional but recommended for deliverability)
     * @param {string} [params.from] - Sender email (optional, uses default)
     * @returns {Promise<Object>} Response from Resend API
     */
    async sendEmail({ to, subject, html, text, from }) {
        if (!this.apiKey) {
            logger.warn('Email notification skipped - RESEND_API_KEY not configured');
            return { success: false, error: 'API key not configured' };
        }

        try {
            const emailData = {
                from: from || this.fromEmail,
                to: to || this.defaultToEmail,
                reply_to: this.replyToEmail,
                subject,
                html
            };

            // Add plain text version if provided (improves deliverability)
            if (text) {
                emailData.text = text;
            }

            const response = await axios.post(
                this.apiUrl,
                emailData,
                {
                    headers: {
                        'Authorization': `Bearer ${this.apiKey}`,
                        'Content-Type': 'application/json'
                    }
                }
            );

            logger.info('Email sent successfully', {
                to: to || this.defaultToEmail,
                subject,
                emailId: response.data.id,
                hasPlainText: !!text
            });

            return { success: true, data: response.data };
        } catch (error) {
            logger.error('Failed to send email', {
                error: error.message,
                response: error.response?.data,
                to: to || this.defaultToEmail,
                subject
            });

            return {
                success: false,
                error: error.response?.data || error.message
            };
        }
    }

    /**
     * Send notification when a DM campaign is created
     * @param {Object} campaign - Campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {string} campaign.platform - Platform (twitter/instagram)
     * @param {number} campaign.target_count - Target lead count
     * @param {Object} account - Social account data
     * @param {string} account.username - Account username
     * @param {string} userEmail - User's email address
     */
    async sendDMCampaignCreatedNotification(campaign, account, userEmail) {
        const subject = `Campaign Created 🎉: ${campaign.name}`;

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #1D9BF0 0%, #0D7DC7 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .detail-row { margin: 15px 0; padding: 15px; background: white; border-radius: 8px; border-left: 4px solid #1D9BF0; }
                    .detail-label { font-weight: 600; color: #666; font-size: 12px; text-transform: uppercase; margin-bottom: 5px; }
                    .detail-value { font-size: 16px; color: #333; }
                    .platform-badge { display: inline-block; padding: 5px 12px; background: #1D9BF0; color: white; border-radius: 20px; font-size: 12px; margin-top: 5px; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #1D9BF0; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">🎉 Campaign Created Successfully!</h1>
                    </div>
                    <div class="content">
                        <p style="font-size: 16px; margin-bottom: 25px;">Your DM campaign has been created and is ready to go!</p>

                        <div class="detail-row">
                            <div class="detail-label">Campaign Name</div>
                            <div class="detail-value">${campaign.name}</div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Social Account</div>
                            <div class="detail-value">
                                @${account.username}
                                <span class="platform-badge">${campaign.platform.toUpperCase()}</span>
                            </div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Target Leads</div>
                            <div class="detail-value">${campaign.target_count?.toLocaleString() || 'N/A'} leads</div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Status</div>
                            <div class="detail-value">${campaign.run_immediately ? '✅ Running' : '⏸️ Draft'}</div>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666;">
                            ${campaign.run_immediately
                                ? 'Your campaign is now running and messages will be sent according to your schedule and account limits.'
                                : 'You can start your campaign from the dashboard when you\'re ready.'}
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">View Campaign Dashboard</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Campaign Created Successfully!

Your DM campaign has been created and is ready to go!

Campaign Name: ${campaign.name}
Social Account: @${account.username} (${campaign.platform.toUpperCase()})
Target Leads: ${campaign.target_count?.toLocaleString() || 'N/A'} leads
Status: ${campaign.run_immediately ? 'Running' : 'Draft'}

${campaign.run_immediately
    ? 'Your campaign is now running and messages will be sent according to your schedule and account limits.'
    : 'You can start your campaign from the dashboard when you\'re ready.'}

View Campaign Dashboard: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send notification when a scraping campaign is created
     * @param {Object} campaign - Scraping campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {number} campaign.target_count - Target lead count
     * @param {string} campaign.source_type - Source type (followers/keyword_search/etc)
     * @param {Object} account - Social account data
     * @param {string} account.username - Account username
     * @param {string} account.platform_name - Platform name
     * @param {string} userEmail - User's email address
     */
    async sendScrapingCampaignCreatedNotification(campaign, account, userEmail) {
        const subject = `Lead Scraping Started 🔍: ${campaign.name}`;

        const sourceTypeLabels = {
            'followers': 'Followers',
            'following': 'Following',
            'keyword_search': 'Keyword Search',
            'advanced_search': 'Advanced Search',
            'hashtag': 'Hashtag Posts'
        };

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #16A34A 0%, #15803D 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .detail-row { margin: 15px 0; padding: 15px; background: white; border-radius: 8px; border-left: 4px solid #16A34A; }
                    .detail-label { font-weight: 600; color: #666; font-size: 12px; text-transform: uppercase; margin-bottom: 5px; }
                    .detail-value { font-size: 16px; color: #333; }
                    .platform-badge { display: inline-block; padding: 5px 12px; background: #16A34A; color: white; border-radius: 20px; font-size: 12px; margin-top: 5px; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #16A34A; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                    .status-badge { display: inline-block; padding: 5px 12px; background: #F59E0B; color: white; border-radius: 20px; font-size: 12px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">🔍 Lead Scraping Started!</h1>
                    </div>
                    <div class="content">
                        <p style="font-size: 16px; margin-bottom: 25px;">Your lead scraping campaign has been created and is now collecting leads.</p>

                        <div class="detail-row">
                            <div class="detail-label">Campaign Name</div>
                            <div class="detail-value">${campaign.name}</div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Social Account</div>
                            <div class="detail-value">
                                @${account.username}
                                <span class="platform-badge">${account.platform_name?.toUpperCase() || 'TWITTER'}</span>
                            </div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Scraping Method</div>
                            <div class="detail-value">${sourceTypeLabels[campaign.source_type] || campaign.source_type}</div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Target Count</div>
                            <div class="detail-value">${campaign.target_count?.toLocaleString() || 'N/A'} leads</div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Status</div>
                            <div class="detail-value"><span class="status-badge">⚡ RUNNING</span></div>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666;">
                            Your scraping campaign is now running in the background. You'll receive another notification when lead collection is complete.
                            You can then use these leads to create a DM campaign.
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">View Scraping Progress</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Lead Scraping Started!

Your lead scraping campaign has been created and is now collecting leads.

Campaign Name: ${campaign.name}
Social Account: @${account.username} (${account.platform_name?.toUpperCase() || 'TWITTER'})
Scraping Method: ${sourceTypeLabels[campaign.source_type] || campaign.source_type}
Target Count: ${campaign.target_count?.toLocaleString() || 'N/A'} leads
Status: RUNNING

Your scraping campaign is now running in the background. You'll receive another notification when lead collection is complete. You can then use these leads to create a DM campaign.

View Scraping Progress: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send notification when a DM campaign is completed
     * @param {Object} campaign - Campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {Object} stats - Campaign statistics
     * @param {number} stats.sent - Successfully sent messages
     * @param {number} stats.failed - Failed messages
     * @param {number} stats.skipped - Skipped messages
     * @param {number} stats.total - Total leads
     * @param {string} stats.duration - Campaign duration
     * @param {string} userEmail - User's email address
     */
    async sendDMCampaignCompletedNotification(campaign, stats, userEmail) {
        const subject = `Campaign Completed ✅: ${campaign.name}`;
        const successRate = stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0;

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #16A34A 0%, #15803D 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin: 25px 0; }
                    .stat-card { background: white; padding: 20px; border-radius: 8px; text-align: center; border-left: 4px solid #16A34A; }
                    .stat-value { font-size: 32px; font-weight: bold; color: #16A34A; margin-bottom: 5px; }
                    .stat-label { font-size: 12px; color: #666; text-transform: uppercase; font-weight: 600; }
                    .detail-row { margin: 15px 0; padding: 15px; background: white; border-radius: 8px; border-left: 4px solid #16A34A; }
                    .detail-label { font-weight: 600; color: #666; font-size: 12px; text-transform: uppercase; margin-bottom: 5px; }
                    .detail-value { font-size: 16px; color: #333; }
                    .success-badge { display: inline-block; padding: 8px 16px; background: #16A34A; color: white; border-radius: 20px; font-size: 14px; font-weight: 600; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #16A34A; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                    .summary { background: #F0FDF4; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #16A34A; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">✅ Campaign Completed!</h1>
                        <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your DM campaign has finished successfully</p>
                    </div>
                    <div class="content">
                        <div class="summary">
                            <div style="text-align: center; margin-bottom: 15px;">
                                <span class="success-badge">${successRate}% Success Rate</span>
                            </div>
                            <h2 style="margin: 0 0 10px 0; font-size: 20px; color: #333; text-align: center;">${campaign.name}</h2>
                            <p style="text-align: center; color: #666; font-size: 14px; margin: 0;">Completed ${stats.duration || 'just now'}</p>
                        </div>

                        <div class="stats-grid">
                            <div class="stat-card">
                                <div class="stat-value">${stats.sent.toLocaleString()}</div>
                                <div class="stat-label">✉️ Messages Sent</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-value">${stats.total.toLocaleString()}</div>
                                <div class="stat-label">👥 Total Leads</div>
                            </div>
                            <div class="stat-card" style="border-left-color: #DC2626;">
                                <div class="stat-value" style="color: #DC2626;">${stats.failed.toLocaleString()}</div>
                                <div class="stat-label">❌ Failed</div>
                            </div>
                            <div class="stat-card" style="border-left-color: #F59E0B;">
                                <div class="stat-value" style="color: #F59E0B;">${stats.skipped.toLocaleString()}</div>
                                <div class="stat-label">⏭️ Skipped</div>
                            </div>
                        </div>

                        <div class="detail-row">
                            <div class="detail-label">Campaign Status</div>
                            <div class="detail-value">
                                <span style="color: #16A34A; font-weight: 600;">✅ Completed</span>
                            </div>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666; text-align: center;">
                            Great job! Your campaign has reached all targeted leads. You can now review the results and plan your next campaign.
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">View Campaign Results</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Campaign Completed!

Your DM campaign has finished successfully

${successRate}% Success Rate
${campaign.name}
Completed ${stats.duration || 'just now'}

CAMPAIGN STATISTICS:
- Messages Sent: ${stats.sent.toLocaleString()}
- Total Leads: ${stats.total.toLocaleString()}
- Failed: ${stats.failed.toLocaleString()}
- Skipped: ${stats.skipped.toLocaleString()}

Campaign Status: Completed

Great job! Your campaign has reached all targeted leads. You can now review the results and plan your next campaign.

View Campaign Results: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send notification when a scraping campaign is completed
     * @param {Object} campaign - Campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {Object} stats - Campaign statistics
     * @param {number} stats.collected - Total leads collected
     * @param {number} stats.qualified - Qualified leads (after filtering)
     * @param {string} stats.duration - Campaign duration
     * @param {string} userEmail - User's email address
     */
    async sendScrapingCampaignCompletedNotification(campaign, stats, userEmail) {
        const subject = `Lead Scraping Completed ✅: ${campaign.name}`;
        const qualificationRate = stats.collected > 0 ? Math.round((stats.qualified / stats.collected) * 100) : 0;

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #0D47A1 0%, #1565C0 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin: 25px 0; }
                    .stat-card { background: white; padding: 20px; border-radius: 8px; text-align: center; border-left: 4px solid #0D47A1; }
                    .stat-value { font-size: 32px; font-weight: bold; color: #0D47A1; margin-bottom: 5px; }
                    .stat-label { font-size: 12px; color: #666; text-transform: uppercase; font-weight: 600; }
                    .success-badge { display: inline-block; padding: 8px 16px; background: #0D47A1; color: white; border-radius: 20px; font-size: 14px; font-weight: 600; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #0D47A1; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                    .summary { background: #EFF6FF; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #0D47A1; }
                    .next-steps { background: white; padding: 20px; border-radius: 8px; margin-top: 20px; border: 1px solid #E5E7EB; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">🎉 Lead Scraping Complete!</h1>
                        <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your leads are ready to use</p>
                    </div>
                    <div class="content">
                        <div class="summary">
                            <div style="text-align: center; margin-bottom: 15px;">
                                <span class="success-badge">${qualificationRate}% Qualification Rate</span>
                            </div>
                            <h2 style="margin: 0 0 10px 0; font-size: 20px; color: #333; text-align: center;">${campaign.name}</h2>
                            <p style="text-align: center; color: #666; font-size: 14px; margin: 0;">Completed ${stats.duration || 'just now'}</p>
                        </div>

                        <div class="stats-grid">
                            <div class="stat-card">
                                <div class="stat-value">${stats.collected.toLocaleString()}</div>
                                <div class="stat-label">🔍 Leads Collected</div>
                            </div>
                            <div class="stat-card" style="border-left-color: #16A34A;">
                                <div class="stat-value" style="color: #16A34A;">${stats.qualified.toLocaleString()}</div>
                                <div class="stat-label">✅ Qualified Leads</div>
                            </div>
                        </div>

                        <div class="next-steps">
                            <h3 style="margin: 0 0 15px 0; font-size: 16px; color: #333;">📢 Next Steps</h3>
                            <ul style="margin: 0; padding-left: 20px; color: #666; font-size: 14px;">
                                <li style="margin-bottom: 8px;">Review your collected leads in the dashboard</li>
                                <li style="margin-bottom: 8px;">Create a DM campaign to reach out to these leads</li>
                                <li>Personalize your message templates for better engagement</li>
                            </ul>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666; text-align: center;">
                            Your leads are now available to use in your DM campaigns. Start reaching out and growing your network!
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">View Scraped Leads</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Lead Scraping Complete!

Your leads are ready to use

${qualificationRate}% Qualification Rate
${campaign.name}
Completed ${stats.duration || 'just now'}

SCRAPING STATISTICS:
- Leads Collected: ${stats.collected.toLocaleString()}
- Qualified Leads: ${stats.qualified.toLocaleString()}

NEXT STEPS:
- Review your collected leads in the dashboard
- Create a DM campaign to reach out to these leads
- Personalize your message templates for better engagement

Your leads are now available to use in your DM campaigns. Start reaching out and growing your network!

View Scraped Leads: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send notification when a DM campaign is stopped
     * @param {Object} campaign - Campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {Object} stats - Campaign statistics
     * @param {number} stats.sent - Successfully sent messages
     * @param {number} stats.failed - Failed messages
     * @param {number} stats.skipped - Skipped messages
     * @param {number} stats.total - Total leads
     * @param {string} userEmail - User's email address
     */
    async sendDMCampaignStoppedNotification(campaign, stats, userEmail) {
        const subject = `Campaign Stopped: ${campaign.name}`;
        const progressPercent = stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0;

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #DC2626 0%, #B91C1C 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin: 25px 0; }
                    .stat-card { background: white; padding: 20px; border-radius: 8px; text-align: center; border-left: 4px solid #DC2626; }
                    .stat-value { font-size: 32px; font-weight: bold; color: #DC2626; margin-bottom: 5px; }
                    .stat-label { font-size: 12px; color: #666; text-transform: uppercase; font-weight: 600; }
                    .progress-badge { display: inline-block; padding: 8px 16px; background: #DC2626; color: white; border-radius: 20px; font-size: 14px; font-weight: 600; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #DC2626; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                    .summary { background: #FEF2F2; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #DC2626; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">⛔ Campaign Stopped</h1>
                        <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your DM campaign has been stopped</p>
                    </div>
                    <div class="content">
                        <div class="summary">
                            <div style="text-align: center; margin-bottom: 15px;">
                                <span class="progress-badge">${progressPercent}% Completed Before Stop</span>
                            </div>
                            <h2 style="margin: 0 0 10px 0; font-size: 20px; color: #333; text-align: center;">${campaign.name}</h2>
                            <p style="text-align: center; color: #666; font-size: 14px; margin: 0;">Stopped by user</p>
                        </div>

                        <div class="stats-grid">
                            <div class="stat-card">
                                <div class="stat-value">${stats.sent.toLocaleString()}</div>
                                <div class="stat-label">✉️ Messages Sent</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-value">${stats.total.toLocaleString()}</div>
                                <div class="stat-label">👥 Total Leads</div>
                            </div>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666; text-align: center;">
                            Your campaign has been stopped. You can review the results in your dashboard or start a new campaign.
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">View Campaign Dashboard</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Campaign Stopped

Your DM campaign has been stopped

${progressPercent}% Completed Before Stop
${campaign.name}
Stopped by user

CAMPAIGN STATISTICS:
- Messages Sent: ${stats.sent.toLocaleString()}
- Total Leads: ${stats.total.toLocaleString()}

Your campaign has been stopped. You can review the results in your dashboard or start a new campaign.

View Campaign Dashboard: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send notification when a DM campaign is paused
     * @param {Object} campaign - Campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {Object} stats - Campaign statistics
     * @param {number} stats.sent - Successfully sent messages
     * @param {number} stats.total - Total leads
     * @param {string} userEmail - User's email address
     */
    async sendDMCampaignPausedNotification(campaign, stats, userEmail) {
        const subject = `️Campaign Paused ⏸: ${campaign.name}`;
        const progressPercent = stats.total > 0 ? Math.round((stats.sent / stats.total) * 100) : 0;

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 15px; margin: 25px 0; }
                    .stat-card { background: white; padding: 20px; border-radius: 8px; text-align: center; border-left: 4px solid #F59E0B; }
                    .stat-value { font-size: 32px; font-weight: bold; color: #F59E0B; margin-bottom: 5px; }
                    .stat-label { font-size: 12px; color: #666; text-transform: uppercase; font-weight: 600; }
                    .progress-badge { display: inline-block; padding: 8px 16px; background: #F59E0B; color: white; border-radius: 20px; font-size: 14px; font-weight: 600; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #F59E0B; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                    .summary { background: #FFFBEB; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #F59E0B; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">⏸️ Campaign Paused</h1>
                        <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your DM campaign has been paused</p>
                    </div>
                    <div class="content">
                        <div class="summary">
                            <div style="text-align: center; margin-bottom: 15px;">
                                <span class="progress-badge">${progressPercent}% Complete</span>
                            </div>
                            <h2 style="margin: 0 0 10px 0; font-size: 20px; color: #333; text-align: center;">${campaign.name}</h2>
                            <p style="text-align: center; color: #666; font-size: 14px; margin: 0;">Paused by user</p>
                        </div>

                        <div class="stats-grid">
                            <div class="stat-card">
                                <div class="stat-value">${stats.sent.toLocaleString()}</div>
                                <div class="stat-label">✉️ Messages Sent</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-value">${stats.total - stats.sent}</div>
                                <div class="stat-label">⏳ Remaining</div>
                            </div>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666; text-align: center;">
                            Your campaign is now paused. You can resume it anytime from your dashboard to continue where you left off.
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">Resume Campaign</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Campaign Paused

Your DM campaign has been paused

${progressPercent}% Complete
${campaign.name}
Paused by user

CAMPAIGN STATISTICS:
- Messages Sent: ${stats.sent.toLocaleString()}
- Remaining: ${stats.total - stats.sent}

Your campaign is now paused. You can resume it anytime from your dashboard to continue where you left off.

Resume Campaign: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send notification when a scraping campaign is stopped
     * @param {Object} campaign - Campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {Object} stats - Campaign statistics
     * @param {number} stats.collected - Leads collected before stopping
     * @param {string} userEmail - User's email address
     */
    async sendScrapingCampaignStoppedNotification(campaign, stats, userEmail) {
        const subject = `Lead Scraping Stopped ⛔: ${campaign.name}`;

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #DC2626 0%, #B91C1C 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .stat-card { background: white; padding: 20px; border-radius: 8px; text-align: center; border-left: 4px solid #DC2626; margin: 25px 0; }
                    .stat-value { font-size: 32px; font-weight: bold; color: #DC2626; margin-bottom: 5px; }
                    .stat-label { font-size: 12px; color: #666; text-transform: uppercase; font-weight: 600; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #DC2626; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                    .summary { background: #FEF2F2; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #DC2626; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">⛔ Scraping Stopped</h1>
                        <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your lead scraping campaign has been stopped</p>
                    </div>
                    <div class="content">
                        <div class="summary">
                            <h2 style="margin: 0 0 10px 0; font-size: 20px; color: #333; text-align: center;">${campaign.name}</h2>
                            <p style="text-align: center; color: #666; font-size: 14px; margin: 0;">Stopped by user</p>
                        </div>

                        <div class="stat-card">
                            <div class="stat-value">${stats.collected.toLocaleString()}</div>
                            <div class="stat-label">🔍 Leads Collected Before Stop</div>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666; text-align: center;">
                            Your scraping campaign has been stopped. The collected leads are available in your dashboard.
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">View Collected Leads</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Scraping Stopped

Your lead scraping campaign has been stopped

${campaign.name}
Stopped by user

SCRAPING STATISTICS:
- Leads Collected Before Stop: ${stats.collected.toLocaleString()}

Your scraping campaign has been stopped. The collected leads are available in your dashboard.

View Collected Leads: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send notification when a scraping campaign is paused
     * @param {Object} campaign - Campaign data
     * @param {string} campaign.id - Campaign ID
     * @param {string} campaign.name - Campaign name
     * @param {Object} stats - Campaign statistics
     * @param {number} stats.collected - Leads collected so far
     * @param {string} userEmail - User's email address
     */
    async sendScrapingCampaignPausedNotification(campaign, stats, userEmail) {
        const subject = `️Lead Scraping Paused ⏸: ${campaign.name}`;

        const html = `
            <!DOCTYPE html>
            <html>
            <head>
                <style>
                    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
                    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
                    .header { background: linear-gradient(135deg, #F59E0B 0%, #D97706 100%); color: white; padding: 30px; border-radius: 10px 10px 0 0; text-align: center; }
                    .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
                    .stat-card { background: white; padding: 20px; border-radius: 8px; text-align: center; border-left: 4px solid #F59E0B; margin: 25px 0; }
                    .stat-value { font-size: 32px; font-weight: bold; color: #F59E0B; margin-bottom: 5px; }
                    .stat-label { font-size: 12px; color: #666; text-transform: uppercase; font-weight: 600; }
                    .footer { text-align: center; margin-top: 30px; padding-top: 20px; border-top: 1px solid #ddd; color: #666; font-size: 14px; }
                    .button { display: inline-block; padding: 12px 24px; background: #F59E0B; color: white; text-decoration: none; border-radius: 6px; margin-top: 20px; }
                    .summary { background: #FFFBEB; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #F59E0B; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="header">
                        <h1 style="margin: 0; font-size: 28px;">⏸️ Scraping Paused</h1>
                        <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your lead scraping campaign has been paused</p>
                    </div>
                    <div class="content">
                        <div class="summary">
                            <h2 style="margin: 0 0 10px 0; font-size: 20px; color: #333; text-align: center;">${campaign.name}</h2>
                            <p style="text-align: center; color: #666; font-size: 14px; margin: 0;">Paused by user</p>
                        </div>

                        <div class="stat-card">
                            <div class="stat-value">${stats.collected.toLocaleString()}</div>
                            <div class="stat-label">🔍 Leads Collected So Far</div>
                        </div>

                        <p style="margin-top: 30px; font-size: 14px; color: #666; text-align: center;">
                            Your scraping campaign is now paused. You can resume it anytime from your dashboard to continue collecting leads.
                        </p>

                        <div style="text-align: center;">
                            <a href="https://gramfunnels.com/dashboard" class="button">Resume Scraping</a>
                        </div>
                    </div>
                    <div class="footer">
                        <p>GramFunnels</p>
                         
                    </div>
                </div>
            </body>
            </html>
        `;

        const text = `
Scraping Paused

Your lead scraping campaign has been paused

${campaign.name}
Paused by user

SCRAPING STATISTICS:
- Leads Collected So Far: ${stats.collected.toLocaleString()}

Your scraping campaign is now paused. You can resume it anytime from your dashboard to continue collecting leads.

Resume Scraping: https://gramfunnels.com/dashboard

---
GramFunnels
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    async sendWelcomeEmail({ userEmail, fullName }) {
        const subject = "Welcome to GramFunnels! 🎉";

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to GramFunnels</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 0;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header with Gradient -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center;">
                            <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: 700;">Welcome to GramFunnels!</h1>
                            <p style="color: #ffffff; margin: 10px 0 0 0; font-size: 18px; opacity: 0.9;">Your Instagram automation journey starts now</p>
                        </td>
                    </tr>

                    <!-- Content -->
                    <tr>
                        <td style="padding: 40px 30px;">
                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                                Hi ${fullName || 'there'},
                            </p>

                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                                Thank you for signing up! We're excited to help you automate your Instagram outreach and grow your business.
                            </p>

                            <!-- Trial Info Box -->
                            <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #667eea15 0%, #764ba215 100%); border-radius: 8px; margin: 30px 0;">
                                <tr>
                                    <td style="padding: 25px; text-align: center;">
                                        <h2 style="color: #667eea; margin: 0 0 10px 0; font-size: 24px; font-weight: 700;">50 Free DMs</h2>
                                        <p style="color: #666666; margin: 0; font-size: 16px;">Your trial credits are ready to use!</p>
                                    </td>
                                </tr>
                            </table>

                            <h3 style="color: #333333; font-size: 20px; font-weight: 600; margin: 30px 0 15px 0;">🚀 Getting Started</h3>

                            <ol style="color: #333333; font-size: 16px; line-height: 1.8; margin: 0 0 20px 0; padding-left: 20px;">
                                <li style="margin-bottom: 10px;"><strong>Connect your Instagram account</strong> - Link your Instagram profile to start automating</li>
                                <li style="margin-bottom: 10px;"><strong>Create your first campaign</strong> - Set up targeted DM campaigns or scrape leads</li>
                                <li style="margin-bottom: 10px;"><strong>Track your results</strong> - Monitor campaign performance in real-time</li>
                            </ol>

                            <!-- CTA Button -->
                            <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
                                <tr>
                                    <td align="center">
                                        <a href="https://gramfunnels.com/dashboard" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; padding: 15px 40px; border-radius: 8px; font-size: 16px; font-weight: 600;">Go to Dashboard</a>
                                    </td>
                                </tr>
                            </table>

                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 30px 0 20px 0;">
                                If you have any questions or need help getting started, our team is here to support you!
                            </p>

                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0;">
                                Best regards,<br>
                                <strong>The GramFunnels Team</strong>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                            <p style="color: #999999; font-size: 14px; line-height: 1.6; margin: 0 0 10px 0;">
                                Need help? Contact us at <a href="mailto:team@gramfunnels.com" style="color: #667eea; text-decoration: none;">team@gramfunnels.com</a>
                            </p>
                            <p style="color: #999999; font-size: 12px; line-height: 1.6; margin: 0;">
                                © 2024 GramFunnels. All rights reserved.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `.trim();

        const text = `
Welcome to GramFunnels!

Hi ${fullName || 'there'},

Thank you for signing up! We're excited to help you automate your Instagram outreach and grow your business.

YOUR TRIAL:
You have 50 free DMs ready to use!

GETTING STARTED:
1. Connect your Instagram account - Link your Instagram profile to start automating
2. Create your first campaign - Set up targeted DM campaigns or scrape leads
3. Track your results - Monitor campaign performance in real-time

Go to Dashboard: https://gramfunnels.com/dashboard

If you have any questions or need help getting started, our team is here to support you!

Best regards,
The GramFunnels Team

---
Need help? Contact us at team@gramfunnels.com
© 2024 GramFunnels. All rights reserved.
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    async sendWelcomeEmailWithPassword({ userEmail, fullName, tempPassword }) {
        const subject = "Welcome to GramFunnels - Your Account Details";

        const html = `
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Welcome to GramFunnels</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f5f5f5;">
    <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f5f5f5; padding: 40px 0;">
        <tr>
            <td align="center">
                <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);">
                    <!-- Header with Gradient -->
                    <tr>
                        <td style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 40px 30px; text-align: center;">
                            <h1 style="color: #ffffff; margin: 0; font-size: 32px; font-weight: 700;">Welcome to GramFunnels!</h1>
                            <p style="color: #ffffff; margin: 10px 0 0 0; font-size: 18px; opacity: 0.9;">Your account has been created successfully</p>
                        </td>
                    </tr>

                    <!-- Content -->
                    <tr>
                        <td style="padding: 40px 30px;">
                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                                Hi ${fullName || 'there'},
                            </p>

                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0 0 20px 0;">
                                Thank you for your payment! Your GramFunnels account has been created and your 30-day trial has started.
                            </p>

                            <!-- Login Credentials Box -->
                            <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9f9f9; border: 2px solid #667eea; border-radius: 8px; margin: 30px 0;">
                                <tr>
                                    <td style="padding: 25px;">
                                        <h2 style="color: #667eea; margin: 0 0 15px 0; font-size: 20px; font-weight: 600;">Your Login Credentials</h2>
                                        <p style="color: #333333; margin: 0 0 10px 0; font-size: 16px;">
                                            <strong>Email:</strong> ${userEmail}
                                        </p>
                                        <p style="color: #333333; margin: 0 0 15px 0; font-size: 16px;">
                                            <strong>Temporary Password:</strong> <code style="background-color: #ffffff; padding: 5px 10px; border-radius: 4px; font-family: monospace; color: #667eea; font-size: 18px;">${tempPassword}</code>
                                        </p>
                                        <p style="color: #e74c3c; margin: 0; font-size: 14px; line-height: 1.5;">
                                            ⚠️ <strong>Important:</strong> Please change your password immediately after logging in for security purposes.
                                        </p>
                                    </td>
                                </tr>
                            </table>

                            <!-- Trial Info Box -->
                            <table width="100%" cellpadding="0" cellspacing="0" style="background: linear-gradient(135deg, #667eea15 0%, #764ba215 100%); border-radius: 8px; margin: 30px 0;">
                                <tr>
                                    <td style="padding: 25px; text-align: center;">
                                        <h2 style="color: #667eea; margin: 0 0 10px 0; font-size: 24px; font-weight: 700;">30-Day Trial Active</h2>
                                        <p style="color: #666666; margin: 0; font-size: 16px;">Full access to all GramFunnels features</p>
                                    </td>
                                </tr>
                            </table>

                            <h3 style="color: #333333; font-size: 20px; font-weight: 600; margin: 30px 0 15px 0;">🚀 Getting Started</h3>

                            <ol style="color: #333333; font-size: 16px; line-height: 1.8; margin: 0 0 20px 0; padding-left: 20px;">
                                <li style="margin-bottom: 10px;"><strong>Log in to your dashboard</strong> - Use the credentials above</li>
                                <li style="margin-bottom: 10px;"><strong>Change your password</strong> - Update to a secure password of your choice</li>
                                <li style="margin-bottom: 10px;"><strong>Connect your Instagram account</strong> - Link your Instagram profile to start automating</li>
                                <li style="margin-bottom: 10px;"><strong>Create your first campaign</strong> - Set up targeted DM campaigns or scrape leads</li>
                            </ol>

                            <!-- CTA Button -->
                            <table width="100%" cellpadding="0" cellspacing="0" style="margin: 30px 0;">
                                <tr>
                                    <td align="center">
                                        <a href="https://gramfunnels.com/login" style="display: inline-block; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; padding: 15px 40px; border-radius: 8px; font-size: 16px; font-weight: 600;">Login Now</a>
                                    </td>
                                </tr>
                            </table>

                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 30px 0 20px 0;">
                                If you have any questions or need help getting started, our team is here to support you!
                            </p>

                            <p style="color: #333333; font-size: 16px; line-height: 1.6; margin: 0;">
                                Best regards,<br>
                                <strong>The GramFunnels Team</strong>
                            </p>
                        </td>
                    </tr>

                    <!-- Footer -->
                    <tr>
                        <td style="background-color: #f9f9f9; padding: 30px; text-align: center; border-top: 1px solid #e5e5e5;">
                            <p style="color: #999999; font-size: 14px; line-height: 1.6; margin: 0 0 10px 0;">
                                Need help? Contact us at <a href="mailto:team@gramfunnels.com" style="color: #667eea; text-decoration: none;">team@gramfunnels.com</a>
                            </p>
                            <p style="color: #999999; font-size: 12px; line-height: 1.6; margin: 0;">
                                © 2024 GramFunnels. All rights reserved.
                            </p>
                        </td>
                    </tr>
                </table>
            </td>
        </tr>
    </table>
</body>
</html>
        `.trim();

        const text = `
Welcome to GramFunnels!

Hi ${fullName || 'there'},

Thank you for your payment! Your GramFunnels account has been created and your 30-day trial has started.

YOUR LOGIN CREDENTIALS:
Email: ${userEmail}
Temporary Password: ${tempPassword}

⚠️ IMPORTANT: Please change your password immediately after logging in for security purposes.

YOUR TRIAL:
30-Day Trial Active - Full access to all GramFunnels features

GETTING STARTED:
1. Log in to your dashboard - Use the credentials above
2. Change your password - Update to a secure password of your choice
3. Connect your Instagram account - Link your Instagram profile to start automating
4. Create your first campaign - Set up targeted DM campaigns or scrape leads

Login Now: https://gramfunnels.com/login

If you have any questions or need help getting started, our team is here to support you!

Best regards,
The GramFunnels Team

---
Need help? Contact us at team@gramfunnels.com
© 2024 GramFunnels. All rights reserved.
        `.trim();

        return await this.sendEmail({
            to: userEmail,
            subject,
            html,
            text
        });
    }

    /**
     * Send alert when infinite outreach campaign skips hashtag source due to low credits
     */
    async sendCreditLimitAlert({ to, campaignName, skippedSource, fallbackSource, creditsAvailable, creditsNeeded }) {
        const subject = `⚠️ Campaign "${campaignName}" - Hashtag Source Skipped`;

        const html = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }
        .content { background: #f8f9fa; padding: 30px; border-radius: 0 0 8px 8px; }
        .warning-box { background: #FEF3C7; border-left: 4px solid #F59E0B; padding: 16px; margin: 20px 0; border-radius: 4px; }
        .cta-button { display: inline-block; background: #3B82F6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; font-weight: 600; }
        .tip-box { background: #E0E7FF; border-left: 4px solid #6366F1; padding: 12px; margin: 20px 0; border-radius: 4px; font-size: 14px; }
        .footer { text-align: center; margin-top: 30px; color: #6B7280; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1 style="margin: 0; font-size: 24px;">⚠️ Hashtag Source Skipped</h1>
        </div>
        <div class="content">
            <p>Hi there,</p>

            <p>Your infinite outreach campaign <strong>"${campaignName}"</strong> attempted to scrape leads from hashtag source <strong>#${skippedSource}</strong> but you don't have enough credits.</p>

            <div class="warning-box">
                <strong>What Happened:</strong><br><br>
                • Credits needed: <strong>~${creditsNeeded}</strong><br>
                • Current available credits: <strong>${creditsAvailable}</strong><br>
                • Action taken: <strong>Skipped to next source (${fallbackSource})</strong>
            </div>

            <p><strong>Your campaign is still running</strong> using the fallback source. However, to use all your hashtag sources, you'll need to purchase more credits.</p>

            <a href="${process.env.FRONTEND_URL || 'https://gramfunnels.com'}/billing" class="cta-button">
                Purchase More Credits
            </a>

            <div class="tip-box">
                💡 <strong>Tip:</strong> Hashtag sources cost 1 credit per lead. Followers and following sources are free!
            </div>

            <p>Best regards,<br>The GramFunnels Team</p>
        </div>
        <div class="footer">
            Need help? Contact us at team@gramfunnels.com<br>
            © 2024 GramFunnels. All rights reserved.
        </div>
    </div>
</body>
</html>
        `.trim();

        const text = `
⚠️ Hashtag Source Skipped - Low Credits

Hi there,

Your infinite outreach campaign "${campaignName}" attempted to scrape leads from hashtag source #${skippedSource} but you don't have enough credits.

WHAT HAPPENED:
• Credits needed: ~${creditsNeeded}
• Current available credits: ${creditsAvailable}
• Action taken: Skipped to next source (${fallbackSource})

Your campaign is still running using the fallback source. However, to use all your hashtag sources, you'll need to purchase more credits.

Purchase More Credits: ${process.env.FRONTEND_URL || 'https://gramfunnels.com'}/billing

💡 TIP: Hashtag sources cost 1 credit per lead. Followers and following sources are free!

Best regards,
The GramFunnels Team

---
Need help? Contact us at team@gramfunnels.com
© 2024 GramFunnels. All rights reserved.
        `.trim();

        return await this.sendEmail({
            to,
            subject,
            html,
            text
        });
    }
}

// Export singleton instance
const emailService = new EmailService();
export default emailService;