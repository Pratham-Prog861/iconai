import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';

// Mock external dependencies
jest.unstable_mockModule('sharp', () => {
  const mockInstance = {
    resize: jest.fn().mockReturnThis(),
    png: jest.fn().mockReturnThis(),
    jpeg: jest.fn().mockReturnThis(),
    webp: jest.fn().mockReturnThis(),
    toBuffer: jest.fn().mockResolvedValue(Buffer.from('processed-image')),
    metadata: jest.fn().mockResolvedValue({
      width: 1024,
      height: 1024,
      format: 'png'
    })
  };
  const mockSharp = jest.fn(() => mockInstance);
  return { default: mockSharp };
});

jest.unstable_mockModule('png-to-ico', () => ({
  default: jest.fn().mockResolvedValue(Buffer.from('ico-data'))
}));

jest.unstable_mockModule('fs-extra', () => ({
  default: {
    ensureDir: jest.fn().mockResolvedValue(),
    writeFile: jest.fn().mockResolvedValue(),
    pathExists: jest.fn().mockResolvedValue(true),
    remove: jest.fn().mockResolvedValue(),
    readdir: jest.fn().mockResolvedValue([]),
    readJson: jest.fn().mockResolvedValue({}),
    writeJson: jest.fn().mockResolvedValue()
  }
}));

// Import after mocks
const { ImageProcessor } = await import('../../src/core/image-processor.js');
const { default: sharp } = await import('sharp');
const { default: fs } = await import('fs-extra');
const { default: pngToIco } = await import('png-to-ico');

describe('ImageProcessor Unit Tests', () => {
  let imageProcessor;
  let mockImageBuffer;

  beforeEach(() => {
    jest.clearAllMocks();
    mockImageBuffer = Buffer.from('mock-image-data');
    imageProcessor = new ImageProcessor();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  describe('resizeImage Method', () => {
    it('should resize image correctly', async () => {
      const result = await imageProcessor.resizeImage(mockImageBuffer, 512, 512);

      expect(sharp).toHaveBeenCalledWith(mockImageBuffer);
      expect(sharp().resize).toHaveBeenCalledWith(512, 512, expect.objectContaining({
        fit: 'contain',
        withoutEnlargement: false
      }));
      expect(result.toString()).toBe('processed-image');
    });

    it('should handle different formats', async () => {
      await imageProcessor.resizeImage(mockImageBuffer, 100, 100, { format: 'webp' });
      expect(sharp().webp).toHaveBeenCalled();
    });
  });

  describe('generateFaviconIco Method', () => {
    it('should generate ICO from PNG buffer', async () => {
      const result = await imageProcessor.generateFaviconIco(mockImageBuffer);
      expect(pngToIco).toHaveBeenCalled();
      expect(result.toString()).toBe('ico-data');
    });
  });

  describe('generatePlatformSet Method', () => {
    it('should generate all icons in a platform config', async () => {
      const config = {
        name: 'Test',
        icons: [
          { name: 'icon1.png', width: 100, height: 100 },
          { name: 'icon2.png', width: 200, height: 200 }
        ]
      };

      const results = await imageProcessor.generatePlatformSet(mockImageBuffer, config, '/out');

      expect(results).toHaveLength(2);
      expect(fs.writeFile).toHaveBeenCalledTimes(2);
    });
  });
});