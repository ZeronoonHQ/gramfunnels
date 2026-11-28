/**
 * Content Truncation Utility
 * Intelligently truncates website content to stay within OpenAI token limits
 */

/**
 * Priority order for page selection
 */
const PAGE_PRIORITIES = {
  homepage: 100,
  home: 100,
  index: 100,
  about: 90,
  'about-us': 90,
  services: 80,
  products: 80,
  solutions: 75,
  contact: 70,
  team: 65,
  pricing: 60,
};

/**
 * Estimate tokens from text (rough estimate: ~4 chars = 1 token)
 */
function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}

/**
 * Calculate page priority based on URL
 */
function calculatePagePriority(url) {
  const urlLower = url.toLowerCase();

  // Check if it's the homepage (root path)
  try {
    const urlObj = new URL(url);
    if (urlObj.pathname === '/' || urlObj.pathname === '') {
      return PAGE_PRIORITIES.homepage;
    }
  } catch (e) {
    // Invalid URL, continue with string matching
  }

  // Check against known priority keywords
  for (const [keyword, priority] of Object.entries(PAGE_PRIORITIES)) {
    if (urlLower.includes(keyword)) {
      return priority;
    }
  }

  // Default priority for other pages
  return 50;
}

/**
 * Truncate website content to stay within token limits
 * @param {Array} pages - Array of page objects with url, title, content
 * @param {number} maxTokens - Maximum tokens to include (default: 50000)
 * @returns {Object} Truncated content and metadata
 */
export function truncateContent(pages, maxTokens = 50000) {
  if (!pages || pages.length === 0) {
    return {
      content: '',
      metadata: {
        totalPages: 0,
        includedPages: 0,
        estimatedTokens: 0,
        truncated: false,
      },
    };
  }

  // Calculate priority and tokens for each page
  const pagesWithMetadata = pages.map(page => ({
    ...page,
    priority: calculatePagePriority(page.url),
    tokens: estimateTokens(page.content),
  }));

  // Sort by priority (descending)
  pagesWithMetadata.sort((a, b) => b.priority - a.priority);

  // Select pages until we hit the token limit
  const selectedPages = [];
  let totalTokens = 0;
  let truncated = false;

  for (const page of pagesWithMetadata) {
    const pageTokens = page.tokens;

    if (totalTokens + pageTokens <= maxTokens) {
      selectedPages.push(page);
      totalTokens += pageTokens;
    } else {
      // Check if we can include a partial version of this page
      const remainingTokens = maxTokens - totalTokens;
      if (remainingTokens > 500) { // Only include if we have at least 500 tokens left
        const partialChars = Math.floor(remainingTokens * 4);
        const partialContent = page.content.substring(0, partialChars);
        selectedPages.push({
          ...page,
          content: partialContent,
          tokens: remainingTokens,
        });
        totalTokens = maxTokens;
        truncated = true;
      }
      break;
    }
  }

  // Build the combined content string
  const contentParts = selectedPages.map(page => {
    return `
=== PAGE: ${page.title || 'Untitled'} ===
URL: ${page.url}

${page.content}
`;
  });

  const combinedContent = contentParts.join('\n\n---\n\n');

  return {
    content: combinedContent,
    metadata: {
      totalPages: pages.length,
      includedPages: selectedPages.length,
      estimatedTokens: totalTokens,
      truncated: truncated || selectedPages.length < pages.length,
    },
  };
}
