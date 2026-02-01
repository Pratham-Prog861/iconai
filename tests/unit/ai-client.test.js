import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

// Mock the @google/genai SDK
jest.unstable_mockModule('@google/genai', () => ({
  GoogleGenAI: jest.fn().mockImplementation(() => ({
    models: {
      generateImages: jest.fn().mockResolvedValue({
        generatedImages: [
          {
            image: {
              buffer: Buffer.from('mock-image-data')
            }
          }
        ]
      }),
      generateContent: jest.fn().mockResolvedValue({
        response: {
          text: () => 'Mock AI response'
        }
      })
    }
  }))
}));

// Now import the client - must be dynamic or after the mock
const { AIClient } = await import('../../src/core/ai-client.js');

describe('AIClient Unit Tests', () => {
  let aiClient;
  const mockApiKey = 'test-api-key-123';

  beforeEach(() => {
    jest.clearAllMocks();
    aiClient = new AIClient(mockApiKey);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('Constructor', () => {
    it('should create instance with API key', () => {
      expect(aiClient).toBeInstanceOf(AIClient);
      expect(aiClient.apiKey).toBe(mockApiKey);
    });

    it('should throw error when no API key is provided', () => {
      expect(() => new AIClient()).toThrow('Gemini API key is required');
    });
  });

  describe('generateImage Method', () => {
    it('should call generateImages with correct parameters', async () => {
      const prompt = 'test icon prompt';
      const result = await aiClient.generateImage(prompt);

      expect(result).toBeInstanceOf(Buffer);
      expect(result.toString()).toBe('mock-image-data');
    });

    it('should handle API errors gracefully', async () => {
      const { GoogleGenAI } = await import('@google/genai');
      GoogleGenAI.mockImplementationOnce(() => ({
        models: {
          generateImages: jest.fn().mockRejectedValue(new Error('API quota exceeded'))
        }
      }));

      const errorClient = new AIClient(mockApiKey);
      await expect(errorClient.generateImage('test'))
        .rejects
        .toThrow('API quota exceeded. Please check your Google Cloud billing.');
    });
  });

  describe('validateApiKey Method', () => {
    it('should return true for valid API key', async () => {
      const isValid = await aiClient.validateApiKey();
      expect(isValid).toBe(true);
    });

    it('should return false for invalid API key', async () => {
      const { GoogleGenAI } = await import('@google/genai');
      GoogleGenAI.mockImplementationOnce(() => ({
        models: {
          generateContent: jest.fn().mockRejectedValue(new Error('Invalid key'))
        }
      }));

      const errorClient = new AIClient('bad-key');
      const isValid = await errorClient.validateApiKey();
      expect(isValid).toBe(false);
    });
  });
});