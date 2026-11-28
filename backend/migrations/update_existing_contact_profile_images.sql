-- Update existing contacts to extract profile_image_url from profile_data

UPDATE contact_list_contacts
SET profile_image_url = COALESCE(
    profile_data->'raw'->>'profile_picture_url',
    profile_data->>'profileImage',
    profile_data->>'profile_pic_url',
    profile_data->>'profile_image_url'
)
WHERE profile_image_url IS NULL
  AND profile_data IS NOT NULL
  AND (
    profile_data->'raw'->>'profile_picture_url' IS NOT NULL
    OR profile_data->>'profileImage' IS NOT NULL
    OR profile_data->>'profile_pic_url' IS NOT NULL
    OR profile_data->>'profile_image_url' IS NOT NULL
  );

-- Also update other missing fields from profile_data
UPDATE contact_list_contacts
SET
    display_name = COALESCE(
        display_name,
        profile_data->>'displayName',
        profile_data->>'name',
        profile_data->'raw'->>'name'
    ),
    bio = COALESCE(
        bio,
        profile_data->>'bio',
        profile_data->'raw'->>'bio'
    ),
    followers_count = COALESCE(
        NULLIF(followers_count, 0),
        CAST(profile_data->>'followersCount' AS INTEGER),
        CAST(profile_data->>'followers_count' AS INTEGER),
        CAST(profile_data->'raw'->>'followers_count' AS INTEGER)
    ),
    following_count = COALESCE(
        NULLIF(following_count, 0),
        CAST(profile_data->>'followingCount' AS INTEGER),
        CAST(profile_data->>'following_count' AS INTEGER),
        CAST(profile_data->'raw'->>'following_count' AS INTEGER)
    ),
    is_verified = COALESCE(
        is_verified,
        CAST(profile_data->>'isVerified' AS BOOLEAN),
        CAST(profile_data->>'is_verified' AS BOOLEAN),
        CAST(profile_data->'raw'->>'is_verified' AS BOOLEAN),
        false
    )
WHERE profile_data IS NOT NULL;
