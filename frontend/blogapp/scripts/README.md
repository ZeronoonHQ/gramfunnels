# Google Search Console URL Submission Script

This script automatically submits URLs to Google Search Console API for faster indexing.

## Setup Instructions

### 1. Enable Google Search Console API

1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select an existing one
3. Enable the **Indexing API** (not Search Console API)
   - Navigate to "APIs & Services" > "Library"
   - Search for "Indexing API"
   - Click "Enable"

### 2. Create Service Account

1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "Service Account"
3. Name it (e.g., "search-console-indexing")
4. Click "Create and Continue"
5. Skip optional steps and click "Done"

### 3. Download Service Account Key

1. Click on the service account you just created
2. Go to the "Keys" tab
3. Click "Add Key" > "Create New Key"
4. Select "JSON" format
5. Download the file and save it securely (e.g., `~/search-console-key.json`)

### 4. Add Service Account to Search Console

1. Go to [Google Search Console](https://search.google.com/search-console)
2. Select your property
3. Go to "Settings" > "Users and permissions"
4. Click "Add user"
5. Paste the service account email (from the JSON key file, looks like: `name@project-id.iam.gserviceaccount.com`)
6. Set permission to "Owner"
7. Click "Add"

### 5. Set Environment Variable

Add this to your `~/.bashrc`, `~/.zshrc`, or shell config:

```bash
export GOOGLE_APPLICATION_CREDENTIALS="/path/to/your/service-account-key.json"
```

Or set it temporarily for the current session:

```bash
export GOOGLE_APPLICATION_CREDENTIALS="$HOME/search-console-key.json"
```

### 6. Install Dependencies

```bash
npm install googleapis
```

## Usage

### Submit Default Blog Post URLs

```bash
ts-node scripts/submit-to-google-search-console.ts
```

### Submit Specific URLs

```bash
ts-node scripts/submit-to-google-search-console.ts https://yourdomain.com/page1 https://yourdomain.com/page2
```

### Submit All New Blog Posts

Edit the script and update the `BLOG_POST_SLUGS` array with your new post slugs, then run:

```bash
ts-node scripts/submit-to-google-search-console.ts
```

## Configuration

Edit the script to customize:

- `SITE_URL`: Your website domain
- `BLOG_POST_SLUGS`: Array of blog post slugs to submit

## Important Notes

### Rate Limits

- Google Indexing API has a quota of **200 requests per day** for free tier
- The script includes automatic rate limiting (400ms delay between requests)
- For more requests, you may need to request a quota increase

### API Limitations

- The Indexing API is primarily for **job posting** and **livestream** structured data
- For regular web pages, Google recommends using **sitemaps** instead
- However, it can still be used for urgent indexing requests

### Alternative: Use Sitemaps

For most use cases, using sitemaps is recommended:

1. Generate a sitemap.xml with your blog URLs
2. Submit sitemap to Google Search Console
3. Ping Google when sitemap updates:
   ```bash
   curl "https://www.google.com/ping?sitemap=https://yourdomain.com/sitemap.xml"
   ```

## Troubleshooting

### "Permission denied" error

- Ensure the service account email is added to Search Console
- Verify the service account has "Owner" permissions

### "Credentials file not found"

- Check that `GOOGLE_APPLICATION_CREDENTIALS` points to the correct file
- Verify the file exists and is readable

### "API not enabled" error

- Enable the **Indexing API** in Google Cloud Console (not Search Console API)

### "Quota exceeded" error

- You've reached the daily limit of 200 requests
- Wait 24 hours or request a quota increase

## Example Workflow

After publishing new blog posts:

1. Update `BLOG_POST_SLUGS` in the script with new post slugs
2. Run the submission script
3. Check Google Search Console after a few hours to verify indexing status

## Monitoring

Check indexing status in Google Search Console:
- Go to "URL Inspection" tool
- Enter the URL you submitted
- Check "Coverage" and "Last crawl" information