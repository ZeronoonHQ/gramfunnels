import { supabase } from '../src/config/supabase.js';

async function checkWorkflows() {
    console.log('🔍 Workflow Status Check\n');

    try {
        // Get all continuous workflows
        const { data: workflows, error } = await supabase
            .from('workflows')
            .select(`
                id,
                name,
                status,
                user_id,
                account_id,
                continuous_mode,
                created_at,
                updated_at,
                users!workflows_user_id_fkey(email),
                social_accounts!workflows_account_id_fkey(username, platform_name)
            `)
            .eq('continuous_mode', true)
            .order('status', { ascending: false })
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching workflows:', error);
            return;
        }

        if (!workflows || workflows.length === 0) {
            console.log('✅ No continuous workflows found');
            return;
        }

        // Group by status
        const byStatus = workflows.reduce((acc, w) => {
            acc[w.status] = acc[w.status] || [];
            acc[w.status].push(w);
            return acc;
        }, {});

        console.log('📊 Summary:');
        Object.entries(byStatus).forEach(([status, wfs]) => {
            console.log(`  ${status}: ${wfs.length}`);
        });
        console.log('');

        // Show running workflows in detail
        if (byStatus.running && byStatus.running.length > 0) {
            console.log('⚠️  RUNNING WORKFLOWS:\n');

            for (const wf of byStatus.running) {
                const age = Math.round((Date.now() - new Date(wf.created_at).getTime()) / 1000 / 60);
                console.log(`${wf.id}`);
                console.log(`  Name: ${wf.name}`);
                console.log(`  User: ${wf.users?.email || wf.user_id}`);
                console.log(`  Account: @${wf.social_accounts?.username} (${wf.social_accounts?.platform_name})`);
                console.log(`  Age: ${age} minutes`);
                console.log('');
            }

            // Check for recent scraping campaigns
            console.log('📋 Recent Scraping Campaigns:\n');

            const workflowIds = byStatus.running.map(w => w.id);
            const { data: campaigns } = await supabase
                .from('scraping_campaigns')
                .select('id, workflow_id, name, status, created_at, error_message')
                .in('progress_data->workflow_id', workflowIds)
                .order('created_at', { ascending: false })
                .limit(20);

            if (campaigns && campaigns.length > 0) {
                const campaignsByStatus = campaigns.reduce((acc, c) => {
                    acc[c.status] = acc[c.status] || [];
                    acc[c.status].push(c);
                    return acc;
                }, {});

                Object.entries(campaignsByStatus).forEach(([status, cmpgns]) => {
                    console.log(`  ${status}: ${cmpgns.length}`);
                    if (status === 'error') {
                        console.log(`    Recent errors:`);
                        cmpgns.slice(0, 3).forEach(c => {
                            console.log(`      - ${c.error_message?.substring(0, 80)}...`);
                        });
                    }
                });
                console.log('');
            }

            // Check pool health
            console.log('💧 Lead Pool Health:\n');

            for (const wf of byStatus.running) {
                const { data: pool } = await supabase
                    .from('workflow_lead_pool')
                    .select('id', { count: 'exact' })
                    .eq('workflow_id', wf.id)
                    .eq('status', 'pending');

                console.log(`  ${wf.name}: ${pool?.length || 0} leads in pool`);
            }
            console.log('');
        }

        // Show paused/stopped workflows
        const inactiveStatuses = ['paused', 'stopped', 'error'];
        const inactive = workflows.filter(w => inactiveStatuses.includes(w.status));

        if (inactive.length > 0) {
            console.log(`\n📦 Inactive Workflows (${inactive.length}):`);
            inactive.forEach(wf => {
                console.log(`  - ${wf.name} (${wf.status})`);
            });
            console.log('');
        }

        // Show recommendations
        console.log('💡 Recommendations:\n');

        if (byStatus.running && byStatus.running.length > 5) {
            console.log(`  ⚠️  You have ${byStatus.running.length} running workflows - consider reducing to 2-3`);
        }

        if (byStatus.running && byStatus.running.length === 0) {
            console.log(`  ✅ No running workflows - system is idle`);
        }

        if (byStatus.running && byStatus.running.length <= 3) {
            console.log(`  ✅ ${byStatus.running.length} running workflows - healthy level`);
        }

    } catch (error) {
        console.error('Error:', error);
    }

    process.exit(0);
}

checkWorkflows();
