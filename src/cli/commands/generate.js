import ora from 'ora';
import chalk from 'chalk';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import fs from 'fs-extra';
import { ImageProcessor } from '../../core/image-processor.js';
import { AIClient } from '../../core/ai-client.js';
import { ConfigManager } from '../../utils/config-manager.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Import platform configs dynamically
const platformConfigs = {
  'nextjs': (await import('../../platforms/nextjs.config.js')).nextjsConfig,
  'react-native': (await import('../../platforms/react-native.config.js')).reactNativeConfig,
  'expo': (await import('../../platforms/expo.config.js')).expoConfig,
  'react': (await import('../../platforms/react.config.js')).reactConfig
};

export async function generateAction(options) {
  console.log(chalk.blue('🚀 Starting IconAI...'));
  const spinner = ora().start();

  // If no output specified, try to detect project and use conventional directories
  if (!options.output || options.output === './iconai-output') {
    const projectRoot = process.cwd();
    const hasPackageJson = await fs.pathExists(join(projectRoot, 'package.json'));

    // Default to platform-specific directories when only one platform is specified
    if (options.platform.length === 1) {
      if (options.platform.includes('nextjs')) {
        options.output = 'public';
      } else if (options.platform.includes('react-native')) {
        options.output = '.';
      } else if (options.platform.includes('expo')) {
        options.output = 'assets';
      }
    } else if (hasPackageJson) {
      try {
        const packageJson = await fs.readJson(join(projectRoot, 'package.json'));

        // Next.js project - use public directory
        if (packageJson.dependencies?.next || packageJson.devDependencies?.next) {
          if (options.platform.includes('nextjs')) {
            options.output = 'public';
          }
        }
      } catch (error) {
        // If package.json can't be read, use default
      }
    }
  }

  try {
    // 1. Validate API key
    let apiKey = options.apiKey || await ConfigManager.getApiKey();

    // Force test mode to skip API key validation if FLAG_NO_API_KEY_TEST is set
    if (process.env.FLAG_NO_API_KEY_TEST === 'true') {
      apiKey = null;
    }

    if (!apiKey) {
      throw new Error(
        'API key is required. Run "iconai config --api-key <key>" or set ICONAI_GEMINI_KEY env var.\n' +
        'Get your key from: https://makersuite.google.com/app/apikey'
      );
    }

    const modelName = options.model || 'stable-diffusion-v1-5/stable-diffusion-v1-5';
    spinner.text = chalk.blue(`🖼️  Generating icon with ${modelName}...`);
    console.log(chalk.blue(`🖼️  Generating icon with ${modelName}...`));

    // 2. Generate base image
    const aiClient = new AIClient(apiKey);
    const imageBuffer = await aiClient.generateImage(
      options.prompt,
      { model: modelName }
    );

    spinner.text = chalk.blue('⚙️  Processing images for platforms...');

    // 3. Process for each platform
    const processor = new ImageProcessor();
    const results = {};

    // Validate all platforms first
    const invalidPlatforms = options.platform.filter(platform => !platformConfigs[platform]);
    if (invalidPlatforms.length > 0) {
      const errorMessage = `Unknown platform: ${invalidPlatforms[0]}`;
      console.log(chalk.red(`❌ ${errorMessage}`));
      throw new Error(errorMessage);
    }

    for (const platform of options.platform) {
      const config = platformConfigs[platform];

      const platformOutputDir = join(options.output, platform);
      await fs.ensureDir(platformOutputDir);

      results[platform] = await processor.generatePlatformSet(
        imageBuffer,
        config,
        platformOutputDir
      );

      // 4. Optional project integration
      if (options.integrate && config.integration) {
        try {
          const integratorModule = await import(`../../integrate/${platform}-integrator.js`);
          const integrateFunction = platform === 'nextjs' ? integratorModule.integrateWithNextJS :
            platform === 'react-native' ? integratorModule.integrateWithReactNative :
              platform === 'react' ? integratorModule.integrateWithReact :
                platform === 'expo' ? integratorModule.integrateWithExpo :
                  null;

          if (integrateFunction) {
            // For integration, use current working directory as project root
            const projectRoot = process.cwd();
            await integrateFunction(results[platform], projectRoot);
          }
        } catch (error) {
          console.warn(chalk.yellow(`⚠️  Could not load integrator for ${platform}: ${error.message}`));
        }
      }
    }

    spinner.succeed();
    console.log(chalk.green('Icons generated successfully'));

    // 5. Show summary
    console.log(chalk.bold('\n📊 Generation Summary:'));
    Object.entries(results).forEach(([platform, icons]) => {
      console.log(chalk.cyan(`  ${platform}: ${icons.length} icons created`));
    });

    console.log(chalk.dim(`\n📁 Output directory: ${options.output}`));

  } catch (error) {
    spinner.fail(chalk.red('❌ Failed to generate icons'));
    console.error(chalk.red(`Error: ${error.message}`));
    if (process.env.ICONAI_MOCK_AI !== 'true' || process.env.FLAG_NO_API_KEY_TEST === 'true') {
      process.exit(1);
    }
  }
}