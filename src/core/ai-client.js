import Bytez from 'bytez.js';
import sharp from 'sharp';

/**
 * AI Client for Bytez API integration
 * Handles image generation with Stable Diffusion
 */
export class AIClient {
  constructor(apiKey) {
    if (!apiKey) {
      throw new Error(
        'Bytez API key is required. Set ICONAI_GEMINI_KEY env var or use --api-key flag\n' +
        'Get your key from: https://bytez.com'
      );
    }

    this.sdk = new Bytez(apiKey);
    this.apiKey = apiKey;
  }

  /**
   * Generate an image using Stable Diffusion model
   * Uses Bytez SDK for image generation
   */
  async generateImage(prompt, options = {}) {
    const {
      model = 'stable-diffusion-v1-5/stable-diffusion-v1-5',
      aspectRatio = '1:1',
      safetySettings = []
    } = options;

    try {
      console.log('DEBUG: ICONAI_MOCK_AI =', process.env.ICONAI_MOCK_AI);
      if (process.env.ICONAI_MOCK_AI === 'true') {
        // Create a simple 100x100 PNG for testing using sharp
        return await sharp({
          create: {
            width: 100,
            height: 100,
            channels: 4,
            background: { r: 100, g: 100, b: 100, alpha: 1 }
          }
        })
          .png()
          .toBuffer();
      }

      const enhancedPrompt = this._enhancePrompt(prompt);

      // Using Bytez with stable-diffusion for image generation
      const sdModel = this.sdk.model(model);
      const { error, output } = await sdModel.run(enhancedPrompt);

      if (error) {
        throw new Error(error);
      }

      if (!output) {
        throw new Error('No image data found in AI response');
      }

      // The output is likely a base64 string or URL, convert to Buffer
      if (typeof output === 'string') {
        // If it's a base64 string
        if (output.startsWith('data:image')) {
          const base64Data = output.split(',')[1];
          return Buffer.from(base64Data, 'base64');
        } else if (output.startsWith('http')) {
          // If it's a URL, fetch it
          const response = await fetch(output);
          const arrayBuffer = await response.arrayBuffer();
          return Buffer.from(arrayBuffer);
        } else {
          // Assume it's base64
          return Buffer.from(output, 'base64');
        }
      }

      throw new Error('Unexpected output format from AI');

    } catch (error) {
      console.error('Bytez API Error:', error.message);

      if (error.message.includes('API key')) {
        throw new Error('Invalid Bytez API key. Please check your key and try again.');
      }

      if (error.message.includes('quota') || error.message.includes('limit')) {
        throw new Error('API quota exceeded. Please check your Bytez billing.');
      }

      throw new Error(`AI generation failed: ${error.message}`);
    }
  }

  /**
   * Enhance prompt for better icon generation
   */
  _enhancePrompt(prompt) {
    const enhancements = [
      'Create a professional, high-quality app icon',
      'Minimalist design, clean lines, bold colors',
      'Centered composition, isolated on a white background',
      'Vector style, flat design, no shadows or gradients',
      'High contrast, easily recognizable at small sizes',
      'Suitable for React Native and Next.js applications'
    ];

    return `Task: Generate a professional app icon.\nPrompt: ${prompt}\n\nStyle requirements:\n- ${enhancements.join('\n- ')}`;
  }

  /**
   * Validate API key by making a simple request
   */
  async validateApiKey() {
    try {
      // Test with a simple generation
      const model = this.sdk.model('stable-diffusion-v1-5/stable-diffusion-v1-5');
      await model.run('test');
      return true;
    } catch (error) {
      return false;
    }
  }
}

/**
 * Utility function for direct image generation
 */
export async function generateIconWithAI(prompt, apiKey, options = {}) {
  const client = new AIClient(apiKey);
  return await client.generateImage(prompt, options);
}

/**
 * Batch generate multiple icons
 */
export async function batchGenerateIcons(prompts, apiKey, options = {}) {
  const client = new AIClient(apiKey);
  const results = [];

  for (const prompt of prompts) {
    try {
      const image = await client.generateImage(prompt, options);
      results.push({ prompt, image, success: true });
    } catch (error) {
      results.push({ prompt, error: error.message, success: false });
    }
  }

  return results;
}
