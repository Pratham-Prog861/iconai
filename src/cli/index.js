import { program } from 'commander';
import { generateAction } from './commands/generate.js';
import { configAction } from './commands/config.js';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { readFile } from 'fs/promises';

const __dirname = dirname(fileURLToPath(import.meta.url));
const pkg = JSON.parse(
  await readFile(join(__dirname, '../../package.json'))
);

program
  .name('iconai')
  .description('🚀 AI-powered icon generator for React, Next.js, and React Native')
  .version(pkg.version);

program
  .command('generate')
  .description('Generate icons from a text prompt')
  .requiredOption('-p, --prompt <string>', 'Description of the icon')
  .option('-o, --output <dir>', 'Output directory', './iconai-output')
  .option('--platform <types...>', 'Target platforms: nextjs, react, react-native, expo', ['nextjs'])
  .option('--model <name>', 'AI model', 'stable-diffusion-v1-5/stable-diffusion-v1-5')
  .option('--api-key <key>', 'Bytez API key')
  .option('--no-integrate', 'Skip project file updates')
  .action(generateAction);

program
  .command('config')
  .description('Configure IconAI settings')
  .option('--api-key <key>', 'Set Gemini API key')
  .action(configAction);

program.parse();