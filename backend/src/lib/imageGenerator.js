/**
 * AWS Bedrock Image Generation Service
 *
 * Uses Amazon Titan Image Generator G1 v2 for text-to-image generation.
 * Generates featured images for blog posts.
 */

import { BedrockRuntimeClient, InvokeModelCommand } from '@aws-sdk/client-bedrock-runtime';
import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import crypto from 'crypto';

const bedrockClient = new BedrockRuntimeClient({
  region: process.env.AWS_REGION || 'us-east-1'
});

const s3Client = new S3Client({
  region: process.env.AWS_REGION || 'us-east-1'
});

const TITAN_IMAGE_MODEL_ID = 'amazon.titan-image-generator-v2:0';
const S3_BUCKET = process.env.AWS_S3_BUCKET || 'gramfunnels-blog-images';

/**
 * Generate an image using Amazon Titan Image Generator
 *
 * @param {string} prompt - Text description of the image to generate
 * @param {object} options - Generation options
 * @returns {Promise<{imageUrl: string, s3Key: string}>} Generated image URL and S3 key
 */
export async function generateBlogImage(prompt, options = {}) {
  const {
    width = 1024,
    height = 1024,
    numberOfImages = 1,
    cfgScale = 8.0,  // How closely to follow the prompt (1-10)
    seed = Math.floor(Math.random() * 2147483647)
  } = options;

  console.log('[Image Generator] Generating image with Titan...');
  console.log('[Image Generator] Prompt:', prompt);

  try {
    // Build request body for Titan Image Generator
    const requestBody = {
      taskType: 'TEXT_IMAGE',
      textToImageParams: {
        text: prompt,
        negativeText: 'low quality, blurry, pixelated, distorted, watermark, text, logo, bad anatomy'
      },
      imageGenerationConfig: {
        numberOfImages,
        width,
        height,
        cfgScale,
        seed
      }
    };

    // Call Bedrock
    const command = new InvokeModelCommand({
      modelId: TITAN_IMAGE_MODEL_ID,
      contentType: 'application/json',
      accept: 'application/json',
      body: JSON.stringify(requestBody)
    });

    const response = await bedrockClient.send(command);
    const responseBody = JSON.parse(new TextDecoder().decode(response.body));

    if (!responseBody.images || responseBody.images.length === 0) {
      throw new Error('No images generated');
    }

    // Get the base64 image
    const base64Image = responseBody.images[0];
    const imageBuffer = Buffer.from(base64Image, 'base64');

    // Generate unique filename
    const imageHash = crypto.createHash('md5').update(imageBuffer).digest('hex');
    const timestamp = Date.now();
    const s3Key = `blog-images/${timestamp}-${imageHash}.png`;

    // Upload to S3
    console.log('[Image Generator] Uploading to S3...');
    const uploadCommand = new PutObjectCommand({
      Bucket: S3_BUCKET,
      Key: s3Key,
      Body: imageBuffer,
      ContentType: 'image/png',
      CacheControl: 'max-age=31536000', // Cache for 1 year
      Metadata: {
        prompt: prompt.replace(/[\r\n\t]/g, ' ').substring(0, 1000), // Sanitize: remove newlines/tabs
        generatedAt: new Date().toISOString()
      }
    });

    await s3Client.send(uploadCommand);

    // Construct public URL
    const imageUrl = `https://${S3_BUCKET}.s3.${process.env.AWS_REGION || 'us-east-1'}.amazonaws.com/${s3Key}`;

    console.log('[Image Generator] Image generated and uploaded successfully');
    console.log('[Image Generator] URL:', imageUrl);

    return {
      imageUrl,
      s3Key,
      width,
      height
    };
  } catch (error) {
    console.error('[Image Generator] Error:', error);
    throw new Error(`Image generation failed: ${error.message}`);
  }
}

/**
 * Generate a featured image prompt based on blog post content
 *
 * @param {string} title - Blog post title
 * @param {string} excerpt - Blog post excerpt
 * @param {string[]} keywords - Target keywords
 * @returns {string} Image generation prompt
 */
export function createImagePrompt(title, excerpt, keywords) {
  // Create a descriptive but generic prompt that represents the topic
  const keywordText = keywords.slice(0, 3).join(', ');

  // Focus on professional, business-oriented imagery
  const prompt = `Professional high-quality hero image for a blog post about ${keywordText}.
Modern, clean design with a technology and business theme.
Digital illustration style, vibrant colors, professional lighting.
No text, no people faces, abstract and conceptual representation.`;

  return prompt.trim();
}

/**
 * Generate and attach a featured image to a blog post
 *
 * @param {object} blogPost - Blog post object with title, excerpt, targetKeywords
 * @returns {Promise<object>} Updated blog post with featuredImage data
 */
export async function generateFeaturedImage(blogPost) {
  try {
    const prompt = createImagePrompt(
      blogPost.title,
      blogPost.excerpt || blogPost.metaDescription,
      blogPost.targetKeywords || []
    );

    const imageData = await generateBlogImage(prompt, {
      width: 1152,
      height: 768, // Landscape format, Titan-compatible size
      cfgScale: 8.0
    });

    return {
      ...blogPost,
      featuredImage: imageData.imageUrl,
      featuredImageS3Key: imageData.s3Key,
      featuredImageWidth: imageData.width,
      featuredImageHeight: imageData.height
    };
  } catch (error) {
    console.warn('[Image Generator] Failed to generate featured image, continuing without it:', error.message);
    // Don't fail the entire blog generation if image generation fails
    return blogPost;
  }
}
