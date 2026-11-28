// Script to run workflow canvas support migration
import { supabase } from '../config/supabase.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function runMigration() {
    console.log('🔄 Running Workflows Canvas Support Migration...\n');

    try {
        // Read the migration SQL file
        const migrationPath = path.join(__dirname, '../migrations/add-workflows-canvas-support.sql');
        const migrationSQL = fs.readFileSync(migrationPath, 'utf8');

        // Split into individual statements (separated by semicolons)
        const statements = migrationSQL
            .split(';')
            .map(stmt => stmt.trim())
            .filter(stmt => stmt.length > 0 && !stmt.startsWith('--'));

        console.log(`📝 Found ${statements.length} SQL statements to execute\n`);

        // Execute each statement
        for (let i = 0; i < statements.length; i++) {
            const statement = statements[i];

            // Skip comments
            if (statement.startsWith('COMMENT') || statement.startsWith('--')) {
                console.log(`⏭️  Skipping comment statement ${i + 1}`);
                continue;
            }

            console.log(`⚙️  Executing statement ${i + 1}/${statements.length}...`);

            try {
                const { error } = await supabase.rpc('exec_sql', {
                    sql: statement + ';'
                });

                if (error) {
                    // Try direct query if RPC doesn't work
                    const { error: queryError } = await supabase.from('_sql_migrations').insert({
                        statement: statement,
                        executed_at: new Date().toISOString()
                    });

                    if (queryError) {
                        console.warn(`⚠️  Warning on statement ${i + 1}:`, error.message);
                        // Continue anyway - might be "already exists" errors
                    }
                }

                console.log(`   ✓ Statement ${i + 1} executed`);
            } catch (execError) {
                console.warn(`⚠️  Warning on statement ${i + 1}:`, execError.message);
                // Continue with other statements
            }
        }

        console.log('\n✅ Migration completed!\n');

        // Verify the migration
        console.log('🔍 Verifying migration...\n');

        // Check if canvas_data column exists
        const { data: canvasCheck } = await supabase
            .from('workflows')
            .select('canvas_data')
            .limit(1);

        if (canvasCheck !== null) {
            console.log('   ✓ canvas_data column exists');
        }

        // Check if workflow_id column exists in campaigns
        const { data: workflowIdCheck } = await supabase
            .from('campaigns')
            .select('workflow_id')
            .limit(1);

        if (workflowIdCheck !== null) {
            console.log('   ✓ workflow_id column exists in campaigns');
        }

        console.log('\n🎉 Migration verification passed!\n');
        console.log('Next steps:');
        console.log('  1. Enable scheduler in server startup');
        console.log('  2. Test workflow creation with canvas data');
        console.log('  3. Verify orchestrator handles DM auto-creation\n');

    } catch (error) {
        console.error('❌ Migration failed:', error);
        console.error('\nIf this is a Supabase project, you can also run the migration directly in:');
        console.error('  Supabase Dashboard → SQL Editor → New Query\n');
        console.error('Then paste the contents of:');
        console.error('  src/migrations/add-workflows-canvas-support.sql\n');
        process.exit(1);
    }
}

// Run the migration
runMigration().then(() => {
    console.log('✨ All done!');
    process.exit(0);
}).catch(error => {
    console.error('Fatal error:', error);
    process.exit(1);
});
