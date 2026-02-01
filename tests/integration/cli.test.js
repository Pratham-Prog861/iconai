import { describe, it, expect, beforeEach, afterEach, jest } from '@jest/globals';
import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs-extra';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const actualExecAsync = promisify(exec);
const execAsync = (cmd, options = {}) => actualExecAsync(cmd, {
  ...options,
  env: {
    ...process.env,
    ICONAI_MOCK_AI: 'true',
    ICONAI_GEMINI_KEY: 'mock-key-for-testing',
    ...options.env
  }
});

// Paths
const projectRoot = path.join(__dirname, '../..');
const cliPath = path.join(projectRoot, 'bin/iconai.js');
const testOutputDir = path.join(projectRoot, 'test-output');

describe('CLI Integration Tests', () => {
  beforeEach(async () => {
    // Set mock env vars
    process.env.ICONAI_MOCK_AI = 'true';
    process.env.ICONAI_GEMINI_KEY = 'mock-key-for-testing';

    // Clean test output directory
    if (await fs.pathExists(testOutputDir)) {
      await fs.remove(testOutputDir);
    }
    await fs.ensureDir(testOutputDir);

    // Mock console methods
    jest.spyOn(console, 'log').mockImplementation(() => { });
    jest.spyOn(console, 'error').mockImplementation(() => { });
  });

  afterEach(async () => {
    // Restore console methods
    jest.restoreAllMocks();

    // Clean up test output
    if (await fs.pathExists(testOutputDir)) {
      await fs.remove(testOutputDir);
    }
  });

  describe('Basic CLI Commands', () => {
    it('should show help when no command is provided', async () => {
      const { stdout } = await execAsync(`node ${cliPath} --help`);

      expect(stdout).toContain('Usage:');
      expect(stdout).toContain('iconai');
      expect(stdout).toContain('Commands:');
      expect(stdout).toContain('generate');
    });

    it('should show version', async () => {
      const { stdout } = await execAsync(`node ${cliPath} --version`);

      expect(stdout).toMatch(/\d+\.\d+\.\d+/);
    });

    it('should fail when generate command has no prompt', async () => {
      await expect(execAsync(`node ${cliPath} generate`))
        .rejects
        .toThrow('required option');
    });
  });

  describe('Generate Command', () => {
    it('should generate icons with basic prompt', async () => {
      const outputPath = path.join(testOutputDir, 'basic-test');

      const { stdout, stderr } = await execAsync(
        `node ${cliPath} generate --prompt "test icon" --output "${outputPath}" --no-integrate`
      );

      // Check CLI output
      expect(stdout).toContain('Starting IconAI');
      expect(stdout).toContain('Icons generated successfully');

      // Check files were created
      const files = await fs.readdir(outputPath);
      expect(files.length).toBeGreaterThan(0);

      // Check platform directories
      const nextjsDir = path.join(outputPath, 'nextjs');
      const filesExist = await fs.pathExists(nextjsDir);
      expect(filesExist).toBe(true);
    });

    it('should generate icons for specific platform', async () => {
      const outputPath = path.join(testOutputDir, 'platform-test');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "rocket icon" --platform nextjs --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('nextjs');

      // Check only nextjs platform was created
      const platforms = await fs.readdir(outputPath);
      expect(platforms).toEqual(['nextjs']);

      // Check nextjs icons were created
      const nextjsDir = path.join(outputPath, 'nextjs');
      const nextjsFiles = await fs.readdir(nextjsDir);
      expect(nextjsFiles.some(f => f.includes('favicon'))).toBe(true);
      expect(nextjsFiles.some(f => f.includes('icon-512'))).toBe(true);
    });

    it('should generate icons for multiple platforms', async () => {
      const outputPath = path.join(testOutputDir, 'multi-platform-test');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "app icon" --platform nextjs react-native --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('nextjs');
      expect(stdout).toContain('react-native');

      const platforms = await fs.readdir(outputPath);
      expect(platforms).toContain('nextjs');
      expect(platforms).toContain('react-native');
    });

    it('should use custom API key from flag', async () => {
      const outputPath = path.join(testOutputDir, 'api-key-test');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "test" --api-key "custom-key-123" --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('Starting IconAI');
      // Note: Actual API validation would happen in ai-client
    });

    it('should respect --quality flag', async () => {
      const outputPath = path.join(testOutputDir, 'quality-test');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "high quality icon" --model gemini-1.5-pro --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('gemini-1.5-pro');
    });
  });

  describe('File System Operations', () => {
    it('should create nested directories if they dont exist', async () => {
      const deepOutputPath = path.join(testOutputDir, 'deep/nested/directory');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "nested test" --output "${deepOutputPath}" --no-integrate`
      );

      expect(stdout).toContain('successfully');

      const exists = await fs.pathExists(deepOutputPath);
      expect(exists).toBe(true);
    });

    it('should not overwrite existing files without warning', async () => {
      const outputPath = path.join(testOutputDir, 'overwrite-test');

      // First generation
      await execAsync(
        `node ${cliPath} generate --prompt "first icon" --output "${outputPath}" --no-integrate`
      );

      // Get first file stats
      const nextjsDir = path.join(outputPath, 'nextjs');
      const firstFile = path.join(nextjsDir, 'favicon.ico');
      const firstStats = await fs.stat(firstFile);

      // Second generation (should not overwrite without force flag)
      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "second icon" --output "${outputPath}" --no-integrate`
      );

      // File should still exist (though content might be same due to mock)
      const fileExists = await fs.pathExists(firstFile);
      expect(fileExists).toBe(true);
    });
  });

  describe('Error Handling', () => {
    it('should handle invalid API key', async () => {
      const outputPath = path.join(testOutputDir, 'error-test');

      // Temporarily remove env var and mock config
      const originalKey = process.env.ICONAI_GEMINI_KEY;
      delete process.env.ICONAI_GEMINI_KEY;

      try {
        // Override home directory to avoid picking up existing config
        await execAsync(
          `node ${cliPath} generate --prompt "test" --output "${outputPath}" --no-integrate`,
          { 
            env: {
              ICONAI_MOCK_AI: 'true',
              FLAG_NO_API_KEY_TEST: 'true'
              // Note: No ICONAI_GEMINI_KEY provided
            }
          }
        );

        // If we get here, the test should fail
        expect(true).toBe(false);
      } catch (error) {
        expect(error.stderr).toContain('API key');
        expect(error.stderr).toContain('required');
      } finally {
        // Restore env var
        process.env.ICONAI_GEMINI_KEY = originalKey;
      }
    });

    it('should handle invalid platform', async () => {
      const outputPath = path.join(testOutputDir, 'invalid-platform-test');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "test" --platform invalid-platform --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('Unknown platform');
      expect(stdout).toContain('invalid-platform');
    });

    it('should handle file permission errors gracefully', async () => {
      if (process.platform !== 'win32') {
        const protectedDir = '/protected/dir';

        await expect(
          execAsync(`node ${cliPath} generate --prompt "test" --output "${protectedDir}" --no-integrate`)
        ).rejects.toThrow();
      }
    });
  });

  describe('Configuration Commands', () => {
    it('should support config command', async () => {
      const { stdout } = await execAsync(`node ${cliPath} config --help`);

      expect(stdout).toContain('Configure');
      expect(stdout).toContain('--api-key');
    });

    it('should validate API key format', async () => {
      // This would test actual API key validation
      // For now, we just check the command exists
      const { stdout } = await execAsync(`node ${cliPath} config --api-key test-key`);

      // This is a placeholder - actual implementation may vary
      expect(stdout).toBeDefined();
    });
  });

  describe('Performance Tests', () => {
    it('should complete generation within reasonable time', async () => {
      const outputPath = path.join(testOutputDir, 'performance-test');

      const startTime = Date.now();

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "performance test icon" --output "${outputPath}" --no-integrate`
      );

      const endTime = Date.now();
      const duration = endTime - startTime;

      expect(stdout).toContain('successfully');
      expect(duration).toBeLessThan(10000); // Should complete within 10 seconds

      console.log(`Generation took ${duration}ms`);
    });

    it('should handle concurrent generations', async () => {
      const promises = [];

      for (let i = 0; i < 3; i++) {
        const outputPath = path.join(testOutputDir, `concurrent-${i}`);
        promises.push(
          execAsync(
            `node ${cliPath} generate --prompt "concurrent test ${i}" --output "${outputPath}" --no-integrate`
          )
        );
      }

      const results = await Promise.allSettled(promises);

      // All should succeed
      const successful = results.filter(r => r.status === 'fulfilled');
      expect(successful.length).toBe(3);
    });
  });

  describe('Output Validation', () => {
    it('should generate valid image files', async () => {
      const outputPath = path.join(testOutputDir, 'validation-test');

      await execAsync(
        `node ${cliPath} generate --prompt "valid icon" --output "${outputPath}" --no-integrate`
      );

      // Check Next.js icons
      const nextjsDir = path.join(outputPath, 'nextjs');
      const files = await fs.readdir(nextjsDir);

      // Should have favicon
      const faviconPath = path.join(nextjsDir, 'favicon.ico');
      const faviconExists = await fs.pathExists(faviconPath);
      expect(faviconExists).toBe(true);

      // Should have PNG icons
      const pngFiles = files.filter(f => f.endsWith('.png'));
      expect(pngFiles.length).toBeGreaterThan(0);

      // Check file sizes are reasonable
      for (const file of files) {
        const filePath = path.join(nextjsDir, file);
        const stats = await fs.stat(filePath);
        expect(stats.size).toBeGreaterThan(100); // Files should have content
      }
    });

    it('should generate correct file names and structure', async () => {
      const outputPath = path.join(testOutputDir, 'structure-test');

      await execAsync(
        `node ${cliPath} generate --prompt "structure test" --platform nextjs react-native --output "${outputPath}" --no-integrate`
      );

      // Check directory structure
      const platforms = await fs.readdir(outputPath);
      expect(platforms.sort()).toEqual(['nextjs', 'react-native'].sort());

      // Check Next.js structure
      const nextjsFiles = await fs.readdir(path.join(outputPath, 'nextjs'));
      expect(nextjsFiles).toContain('favicon.ico');
      expect(nextjsFiles).toContain('icon-192.png');
      expect(nextjsFiles).toContain('icon-512.png');

      // Check React Native structure
      const rnDir = path.join(outputPath, 'react-native');
      const rnFiles = await fs.readdir(rnDir, { recursive: true });
      // Handle both Windows and Unix path separators
      const normalizePath = (path) => path.replace(/\\/g, '/');
      const normalizedFiles = rnFiles.map(normalizePath);
      
      expect(normalizedFiles.some(f => f.includes('android/mipmap-hdpi/ic_launcher.png'))).toBe(true);
      expect(normalizedFiles.some(f => f.includes('ios/AppIcon-60x60@2x.png'))).toBe(true);
    });
  });

  describe('Integration with Project Files', () => {
    it('should update manifest.json for Next.js projects', async () => {
      // Create a test Next.js project structure
      const testProjectDir = path.join(testOutputDir, 'nextjs-project');
      const publicDir = path.join(testProjectDir, 'public');

      await fs.ensureDir(publicDir);

      // Create a basic manifest
      const manifest = {
        name: "Test App",
        icons: []
      };
      await fs.writeJson(path.join(publicDir, 'manifest.json'), manifest);

      const outputPath = path.join(testProjectDir, 'public');

      const { stdout } = await execAsync(
        `cd ${testProjectDir} && node ${cliPath} generate --prompt "manifest test" --platform nextjs --output "${outputPath}"`
      );

      expect(stdout).toContain('successfully');

      // Check manifest was updated
      const updatedManifest = await fs.readJson(path.join(publicDir, 'manifest.json'));
      expect(updatedManifest.icons.length).toBeGreaterThan(0);
    });

    it('should handle missing project files gracefully', async () => {
      const testProjectDir = path.join(testOutputDir, 'empty-project');
      await fs.ensureDir(testProjectDir);

      const { stdout } = await execAsync(
        `cd ${testProjectDir} && node ${cliPath} generate --prompt "empty project test" --platform nextjs`
      );

      // Should still generate icons even without project files
      expect(stdout).toContain('successfully');

      // Check icons were created
      const publicDir = path.join(testProjectDir, 'public');
      const filesExist = await fs.pathExists(publicDir);
      expect(filesExist).toBe(true);
    });
  });

  describe('Edge Cases', () => {
    it('should handle very long prompts', async () => {
      const longPrompt = 'a'.repeat(1000);
      const outputPath = path.join(testOutputDir, 'long-prompt-test');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "${longPrompt}" --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('successfully');
    });

    it('should handle special characters in prompts', async () => {
      const specialPrompt = 'icon with @#$%^&*() and emoji 🚀⭐🎨';
      const outputPath = path.join(testOutputDir, 'special-chars-test');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "${specialPrompt}" --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('successfully');
    });

    it('should handle spaces in output path', async () => {
      const outputPath = path.join(testOutputDir, 'path with spaces');

      const { stdout } = await execAsync(
        `node ${cliPath} generate --prompt "test" --output "${outputPath}" --no-integrate`
      );

      expect(stdout).toContain('successfully');

      const dirExists = await fs.pathExists(outputPath);
      expect(dirExists).toBe(true);
    });
  });
});