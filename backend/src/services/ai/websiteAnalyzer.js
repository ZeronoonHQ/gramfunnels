/**
 * OpenAI Website Analyzer Service
 * Extracts structured company data from website content using OpenAI
 */

import OpenAI from 'openai';
import logger from '../../utils/logger.js';

// Initialize OpenAI client
const getOpenAIClient = () => {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error('OPENAI_API_KEY is not configured');
  }
  return new OpenAI({ apiKey });
};

// System prompt for the AI analyst
const SYSTEM_PROMPT = `You are an expert business analyst specializing in B2B company analysis and sales intelligence. Your task is to analyze website content and extract structured information that would be useful for B2B sales and outreach campaigns.

Your analysis should be thorough, accurate, and actionable. Focus on identifying:
- The company's core business and industry (what they do, not who they serve)
- Target customer profiles - be VERY thorough here:
  * Target industries: The industries their CUSTOMERS/CLIENTS are in (not the company's own industry)
  * Job titles: Decision-makers they would contact for sales
  * Locations: Geographic regions they serve
  * Company types/sizes: Types of companies they target (enterprise, SMB, startups, etc.)
- Key themes, technologies, and keywords that define their business
- Companies or types of companies they likely want to avoid
- Value proposition, pain points solved, and unique differentiators
- Key messaging and campaign context

IMPORTANT: For target industries, be generous and thorough. Look for ANY indication of which industries their customers operate in. If they say "we help businesses" or serve B2B broadly, include major B2B industries like Technology, Financial Services, Healthcare, Manufacturing, Professional Services, Retail, etc. Only leave empty if truly no indication of customer industries.

Be conservative for other fields, but BE GENEROUS with target customer information since this is critical for sales targeting.`;

// User prompt template
const createUserPrompt = (content, url) => `Analyze the following website content from ${url} and extract structured company information.

Website Content:
${content}

Extract the following information in valid JSON format:

{
  "companyName": "The official company name (string or null)",
  "industry": "Primary industry/sector THIS COMPANY BELONGS TO (e.g., 'SaaS', 'E-commerce', 'Healthcare Technology', string or null)",
  "companyDescription": "A concise 2-3 sentence description of what the company does and who they serve (string or null)",
  "targetJobTitles": ["Array of relevant job titles this company would target for outreach (e.g., 'VP of Sales', 'Marketing Director'). Include 3-8 titles if identifiable, empty array otherwise."],
  "targetLocations": ["Array of geographic locations or regions this company targets (e.g., 'United States', 'San Francisco Bay Area', 'Europe'). Empty array if not specified."],
  "targetIndustries": ["CRITICAL: Array of industries that are this company's CUSTOMERS/CLIENTS - NOT the company's own industry. Look for phrases like 'we serve', 'industries we work with', 'our clients include', 'perfect for companies in'. Examples: If a SaaS company says 'we help healthcare and finance companies', return ['Healthcare', 'Financial Services']. If an agency says 'we work with e-commerce and retail brands', return ['E-commerce', 'Retail']. Include 2-8 industries if mentioned, empty array if not specified. BE GENEROUS - if they mention serving businesses in general, include common B2B industries like 'Technology', 'Professional Services', 'Manufacturing', 'Financial Services', 'Healthcare', 'Retail'."],
  "companyTypes": ["Array of company types they target (e.g., 'Enterprise', 'Mid-Market', 'Startups', 'B2B SaaS'). Empty array if not clear."],
  "companySizes": ["Array of company size ranges they target (e.g., '1-50', '51-200', '201-1000', '1000+'). Empty array if not specified."],
  "excludedCompaniesKeywords": ["Array of keywords for companies they likely want to avoid (e.g., 'competitor', 'consulting', 'agency'). Be conservative - only include obvious exclusions. Max 5 keywords."],
  "trackKeywords": ["Array of 5-10 important keywords, technologies, or themes that define this company's business (e.g., 'artificial intelligence', 'customer success', 'cloud infrastructure'). These should be specific and relevant to their value proposition."],
  "painPoints": "A clear description of the main pain points or problems this company's offering solves for their customers. Be specific about the challenges their solution addresses. (string or null)",
  "offerDetails": "A concise description of what this company is offering - their product or service. Focus on what it is and how it works. (string or null)",
  "valueProposition": "The unique value proposition - what makes their offering valuable and why customers should choose it. Include quantifiable benefits if mentioned (e.g., '10x faster', '40% cost reduction'). (string or null)",
  "keyMessaging": "Key messaging points or themes that should be emphasized in outreach (e.g., 'ROI-focused', 'easy integration', 'proven results', 'scalable solution'). (string or null)",
  "uniqueDifferentiators": "What makes this company different from competitors - unique features, approaches, or advantages they highlight. (string or null)"
}

Important guidelines:
- Return ONLY valid JSON, no additional text or markdown
- Use null for missing string fields, empty arrays [] for missing array fields
- Be specific and actionable in your extractions
- CRITICAL: Distinguish between the company's industry and targetIndustries (their customers' industries)
  - "industry" = what industry THIS company is in (e.g., "SaaS", "Marketing Agency")
  - "targetIndustries" = what industries their CUSTOMERS are in (e.g., ["Healthcare", "Financial Services", "Retail"])
- For targetIndustries, be generous - look for ANY mention of customer industries, client types, or who they serve
  - Check for: "we serve", "perfect for", "industries we work with", "our clients", "designed for", "ideal for companies in"
  - If they serve B2B broadly, include common industries: Technology, Financial Services, Healthcare, Manufacturing, Retail, Professional Services
  - Only return empty array if truly no indication of target customer industries
- For targetJobTitles, focus on decision-makers and relevant stakeholders their sales team would contact
- For companyTypes, look for mentions like "enterprise", "startups", "SMBs", "Fortune 500", etc.
- For companySizes, look for employee count ranges they mention serving
- For trackKeywords, include both technical terms and business concepts
- For excludedCompaniesKeywords, only include clear exclusions (competitors, irrelevant industries)
- For pain points, focus on customer challenges the company explicitly addresses
- For value proposition, look for metrics, statistics, or specific benefits mentioned
- For unique differentiators, focus on what they say sets them apart from alternatives
- Keep descriptions concise and focused on actionable information for sales outreach

EXAMPLES to clarify targetIndustries:
1. If website says "We're a SaaS platform for restaurants and hospitality businesses"
   → industry: "SaaS", targetIndustries: ["Food & Beverage", "Hospitality", "Restaurants"]
2. If website says "Marketing agency helping tech startups grow"
   → industry: "Marketing Agency", targetIndustries: ["Technology", "SaaS"]
3. If website says "AI sales automation for B2B companies"
   → industry: "SaaS", targetIndustries: ["Technology", "Professional Services", "Financial Services", "Healthcare", "Manufacturing", "B2B Services"] (be generous for B2B)
4. If website says "We work with Fortune 500 companies" but doesn't specify industries
   → targetIndustries: ["Technology", "Financial Services", "Healthcare", "Retail", "Manufacturing", "Professional Services"] (include major sectors)`;

/**
 * Analyze website content and extract structured data
 * @param {string} content - Website content to analyze
 * @param {string} url - Original website URL
 * @returns {Promise<Object>} Extracted data and metadata
 */
export async function analyzeWebsite(content, url) {
  const startTime = Date.now();

  try {
    if (!content || content.trim().length === 0) {
      throw {
        code: 'EXTRACTION_FAILED',
        message: 'No content provided for analysis',
      };
    }

    const client = getOpenAIClient();

    logger.info(`Starting OpenAI analysis for URL: ${url}`);
    logger.info(`Content length: ${content.length} characters`);

    // Call OpenAI API
    const completion = await client.chat.completions.create({
      model: 'gpt-4-turbo-preview',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: createUserPrompt(content, url) },
      ],
      temperature: 0.3,
      max_tokens: 3000, // Increased from 2000 to accommodate objective fields
      response_format: { type: 'json_object' },
    });

    const analysisTime = Date.now() - startTime;

    // Parse the response
    const responseContent = completion.choices[0].message.content;
    let extractedData;

    try {
      extractedData = JSON.parse(responseContent);
    } catch (parseError) {
      logger.error('Failed to parse OpenAI response:', responseContent);
      throw {
        code: 'EXTRACTION_FAILED',
        message: 'Failed to parse AI response',
        details: parseError.message,
      };
    }

    // Validate and normalize the data
    const normalizedData = {
      companyName: extractedData.companyName || null,
      industry: extractedData.industry || null,
      companyDescription: extractedData.companyDescription || null,
      targetJobTitles: Array.isArray(extractedData.targetJobTitles)
        ? extractedData.targetJobTitles
        : [],
      targetLocations: Array.isArray(extractedData.targetLocations)
        ? extractedData.targetLocations
        : [],
      targetIndustries: Array.isArray(extractedData.targetIndustries)
        ? extractedData.targetIndustries
        : [],
      companyTypes: Array.isArray(extractedData.companyTypes)
        ? extractedData.companyTypes
        : [],
      companySizes: Array.isArray(extractedData.companySizes)
        ? extractedData.companySizes
        : [],
      excludedCompaniesKeywords: Array.isArray(extractedData.excludedCompaniesKeywords)
        ? extractedData.excludedCompaniesKeywords
        : [],
      trackKeywords: Array.isArray(extractedData.trackKeywords)
        ? extractedData.trackKeywords
        : [],
      painPoints: extractedData.painPoints || null,
      offerDetails: extractedData.offerDetails || null,
      valueProposition: extractedData.valueProposition || null,
      keyMessaging: extractedData.keyMessaging || null,
      uniqueDifferentiators: extractedData.uniqueDifferentiators || null,
    };

    // Check which fields are missing
    const missingFields = [];
    if (!normalizedData.companyName) missingFields.push('companyName');
    if (!normalizedData.industry) missingFields.push('industry');
    if (!normalizedData.companyDescription) missingFields.push('companyDescription');
    if (normalizedData.targetJobTitles.length === 0) missingFields.push('targetJobTitles');
    if (normalizedData.targetIndustries.length === 0) missingFields.push('targetIndustries');
    if (normalizedData.trackKeywords.length === 0) missingFields.push('trackKeywords');
    if (!normalizedData.painPoints) missingFields.push('painPoints');
    if (!normalizedData.offerDetails) missingFields.push('offerDetails');
    if (!normalizedData.valueProposition) missingFields.push('valueProposition');

    const isPartial = missingFields.length > 0;

    logger.info(`Analysis completed in ${analysisTime}ms`);
    logger.info(`Missing fields: ${missingFields.join(', ') || 'none'}`);

    return {
      success: true,
      data: normalizedData,
      partial: isPartial,
      missing: missingFields,
      metadata: {
        tokensUsed: completion.usage?.total_tokens || 0,
        model: completion.model,
        analysisTime,
      },
    };

  } catch (error) {
    const analysisTime = Date.now() - startTime;

    // Handle known error types
    if (error.code) {
      throw error;
    }

    // Handle OpenAI-specific errors
    if (error.status === 429 || error.message?.includes('quota')) {
      throw {
        code: 'OPENAI_QUOTA_EXCEEDED',
        message: 'OpenAI API quota exceeded. Please try again later.',
        details: error.message,
      };
    }

    if (error.status === 401) {
      throw {
        code: 'EXTRACTION_FAILED',
        message: 'OpenAI API authentication failed',
        details: error.message,
      };
    }

    // Generic extraction error
    logger.error('OpenAI analysis error:', error);
    throw {
      code: 'EXTRACTION_FAILED',
      message: 'Failed to analyze website content',
      details: error.message,
    };
  }
}
