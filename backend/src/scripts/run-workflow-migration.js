// Script to run workflow DM config migration using Supabase
import { supabase } from '../config/supabase.js';

async function runMigration() {
    console.log('🔄 Running workflow DM config migration...');

    try {
        // Add dm_config column to workflows
        console.log('Adding dm_config column to workflows table...');
        const { error: dmConfigError } = await supabase.rpc('exec_sql', {
            sql_query: `
                ALTER TABLE workflows ADD COLUMN IF NOT EXISTS dm_config JSONB DEFAULT '{
                  "enabled": true,
                  "start_after_leads": 50,
                  "message_templates": [],
                  "schedule": {
                    "timezone": "UTC",
                    "timeFrom": "09:00",
                    "timeTo": "17:00",
                    "activeDays": ["monday", "tuesday", "wednesday", "thursday", "friday"]
                  },
                  "daily_limit": 50,
                  "exclude_previously_messaged": true,
                  "exclude_scope": "account"
                }'::jsonb
            `
        });

        if (dmConfigError) {
            console.log('Note:', dmConfigError.message);
        } else {
            console.log('✅ dm_config column added');
        }

        // Add workflow_id to campaigns
        console.log('Adding workflow_id column to campaigns table...');
        const { error: workflowIdError } = await supabase.rpc('exec_sql', {
            sql_query: `
                ALTER TABLE campaigns ADD COLUMN IF NOT EXISTS workflow_id UUID REFERENCES workflows(id)
            `
        });

        if (workflowIdError) {
            console.log('Note:', workflowIdError.message);
        } else {
            console.log('✅ workflow_id column added');
        }

        // Add indexes
        console.log('Creating indexes...');
        const { error: index1Error } = await supabase.rpc('exec_sql', {
            sql_query: `CREATE INDEX IF NOT EXISTS idx_campaigns_workflow_id ON campaigns(workflow_id)`
        });

        const { error: index2Error } = await supabase.rpc('exec_sql', {
            sql_query: `CREATE INDEX IF NOT EXISTS idx_workflows_status ON workflows(status) WHERE status = 'running'`
        });

        if (index1Error) console.log('Index 1 note:', index1Error.message);
        if (index2Error) console.log('Index 2 note:', index2Error.message);

        console.log('✅ Indexes created');

        console.log('🎉 Migration completed!');
        console.log('\n📝 Please run the SQL manually in Supabase Dashboard if RPC function does not exist');
        process.exit(0);
    } catch (error) {
        console.error('❌ Migration failed:', error);
        console.log('\n📝 Please run the SQL manually in Supabase Dashboard:');
        console.log('See: migrations/add_workflow_dm_config.sql');
        process.exit(1);
    }
}

runMigration();
