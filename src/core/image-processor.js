import sharp from 'sharp';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs-extra';
import pngToIco from 'png-to-ico';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Image Processor for resizing and converting images
 * Uses Sharp for high-performance image processing
 */
export class ImageProcessor {
  constructor() {
    this.supportedFormats = ['png', 'jpg', 'jpeg', 'webp', 'svg', 'ico'];
  }

  /**
   * Resize an image buffer to specified dimensions
   */
  async resizeImage(inputBuffer, width, height, options = {}) {
    const {
      format = 'png',
      quality = 90,
      fit = 'contain',
      background = { r: 0, g: 0, b: 0, alpha: 0 }, // Default to transparent
      position = 'center'
    } = options;

    if (!Buffer.isBuffer(inputBuffer)) {
      throw new Error('Input must be a Buffer containing image data');
    }

    try {
      let pipeline = sharp(inputBuffer)
        .resize(width, height, {
          fit,
          background,
          position,
          withoutEnlargement: false // Allow enlargement for small AI outputs if needed
        });

      // Handle specific formats
      if (format === 'png') {
        pipeline = pipeline.png({
          compressionLevel: 9,
          palette: true,
          quality: Math.min(quality, 100)
        });
      } else if (format === 'webp') {
        pipeline = pipeline.webp({
          quality,
          lossless: false,
          effort: 6
        });
      } else if (format === 'jpeg' || format === 'jpg') {
        pipeline = pipeline.jpeg({
          quality,
          progressive: true
        });
      }

      return await pipeline.toBuffer();
    } catch (error) {
      throw new Error(`Failed to process image (${width}x${height}): ${error.message}`);
    }
  }

  /**
   * Generate a favicon.ico file from PNG buffer
   * ICO files can contain multiple sizes
   */
  async generateFaviconIco(pngBuffer, sizes = [16, 32, 48, 64]) {
    try {
      // Generate each size as PNG first
      const pngBuffers = await Promise.all(
        sizes.map(size => this.resizeImage(pngBuffer, size, size, { format: 'png' }))
      );

      // Convert the array of PNG buffers to a single ICO buffer
      return await pngToIco(pngBuffers);
    } catch (error) {
      throw new Error(`Favicon generation failed: ${error.message}`);
    }
  }

  /**
   * Generate all icons for a specific platform
   */
  async generatePlatformSet(baseImage, platformConfig, outputDir) {
    const results = [];

    if (!platformConfig?.icons) {
      throw new Error('Invalid platform configuration provided');
    }

    await fs.ensureDir(outputDir);

    for (const icon of platformConfig.icons) {
      try {
        const outputPath = join(outputDir, icon.name);
        await fs.ensureDir(dirname(outputPath));

        let buffer;

        if (icon.name.endsWith('.ico')) {
          buffer = await this.generateFaviconIco(baseImage, icon.sizes || [16, 32, 48]);
        } else {
          const format = this._getFormatFromFilename(icon.name);
          buffer = await this.resizeImage(
            baseImage,
            icon.width,
            icon.height,
            { format }
          );
        }

        await fs.writeFile(outputPath, buffer);
        const stats = await fs.stat(outputPath);

        results.push({
          path: outputPath,
          width: icon.width,
          height: icon.height,
          name: icon.name,
          size: stats.size,
          format: this._getFormatFromFilename(icon.name),
          success: true
        });

      } catch (error) {
        results.push({
          name: icon.name,
          error: error.message,
          success: false
        });
      }
    }

    return results;
  }

  /**
   * Helper: Get format from filename
   */
  _getFormatFromFilename(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    const formatMap = {
      'png': 'png',
      'jpg': 'jpeg',
      'jpeg': 'jpeg',
      'webp': 'webp',
      'svg': 'svg'
    };
    return formatMap[ext] || 'png';
  }
}

/**
 * Utility function for quick icon generation
 */
export async function generateIconSet(baseImage, config, outputDir) {
  const processor = new ImageProcessor();
  return await processor.generatePlatformSet(baseImage, config, outputDir);
}
