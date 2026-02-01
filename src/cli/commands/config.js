import chalk from 'chalk';
import { ConfigManager } from '../../utils/config-manager.js';

export async function configAction(options) {
    if (options.apiKey) {
        try {
            await ConfigManager.setApiKey(options.apiKey);
            console.log(chalk.green('✅ Bytez API key saved successfully!'));
            console.log(chalk.dim('Location: ~/.iconai-config.json'));
        } catch (error) {
            console.error(chalk.red(`❌ Failed to save config: ${error.message}`));
            process.exit(1);
        }
    } else {
        const apiKey = await ConfigManager.getApiKey();
        if (apiKey) {
            console.log(chalk.cyan('Current Bytez API key:'), chalk.bold(apiKey.substring(0, 4) + '...' + apiKey.substring(apiKey.length - 4)));
        } else {
            console.log(chalk.yellow('⚠️  No API key configured. Run "iconai config --api-key <key>" to set one.'));
        }
    }
}
