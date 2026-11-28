-- Fix Contact List Duplicates and Unique Constraint

-- Step 1: Drop the old unique constraint that includes platform_id
DROP INDEX IF EXISTS idx_contact_unique;

-- Step 2: Remove duplicates, keeping only the earliest entry for each username per list
DELETE FROM contact_list_contacts
WHERE id IN (
    SELECT id
    FROM (
        SELECT id,
               ROW_NUMBER() OVER (
                   PARTITION BY contact_list_id, platform_username
                   ORDER BY created_at ASC
               ) AS row_num
        FROM contact_list_contacts
    ) t
    WHERE row_num > 1
);

-- Step 3: Create new unique constraint on just contact_list_id and platform_username
CREATE UNIQUE INDEX idx_contact_unique ON contact_list_contacts(contact_list_id, platform_username);

-- Step 4: Update contact counts to reflect actual unique contacts
UPDATE contact_lists cl
SET contact_count = (
    SELECT COUNT(*)
    FROM contact_list_contacts
    WHERE contact_list_id = cl.id
)
WHERE EXISTS (
    SELECT 1
    FROM contact_list_contacts
    WHERE contact_list_id = cl.id
);