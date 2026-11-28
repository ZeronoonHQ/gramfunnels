import { supabase } from '../src/config/supabase.js';

async function clearCampaigns() {
    console.log('Clearing stale scraping campaigns...\n');

    try {
        // Get all queued or in-progress campaigns
        const { data: campaigns, error: fetchError } = await supabase
            .from('scraping_campaigns')
            .select('id, status, created_at')
            .in('status', ['queued', 'in_progress', 'error'])
            .order('created_at', { ascending: false });

        if (fetchError) {
            throw fetchError;
        }

        console.log(`Found ${campaigns.length} campaigns in queued/in_progress/error status\n`);

        if (campaigns.length === 0) {
            console.log('No campaigns to clear!');
            process.exit(0);
        }

        // Show what we're about to clear
        console.log('Campaigns to be cleared:');
        campaigns.slice(0, 10).forEach(c => {
            console.log(`  - ${c.id.substring(0, 8)}... (${c.status})`);
        });
        if (campaigns.length > 10) {
            console.log(`  ... and ${campaigns.length - 10} more`);
        }

        // Update all to cancelled
        const { data: updated, error: updateError } = await supabase
            .from('scraping_campaigns')
            .update({
                status: 'cancelled',
                error_message: 'Cleared during queue cleanup',
                completed_at: new Date().toISOString()
            })
            .in('status', ['queued', 'in_progress', 'error'])
            .select('id');

        if (updateError) {
            throw updateError;
        }

        console.log(`\n✅ Cleared ${updated.length} scraping campaigns`);

        // Also pause any running workflows to prevent new campaigns from being created
        const { data: workflows, error: workflowError } = await supabase
            .from('workflows')
            .select('id, name, status')
            .eq('status', 'active');

        if (!workflowError && workflows.length > 0) {
            console.log(`\nFound ${workflows.length} active workflows:`);
            workflows.forEach(w => {
                console.log(`  - ${w.name} (${w.id})`);
            });

            console.log('\nTo prevent new campaigns, you may want to pause these workflows from the UI.');
        }

        console.log('\n✅ Cleanup complete!');
        process.exit(0);

    } catch (error) {
        console.error('Error clearing campaigns:', error);
        process.exit(1);
    }
}

clearCampaigns();
