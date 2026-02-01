import fs from 'fs-extra';
import { join } from 'path';
import os from 'os';

const CONFIG_FILE = join(os.homedir(), '.iconai-config.json');

export class ConfigManager {
    static async getConfig() {
        try {
            if (await fs.pathExists(CONFIG_FILE)) {
                return await fs.readJson(CONFIG_FILE);
            }
        } catch (error) {
            // Ignore reading errors, return empty config
        }
        return {};
    }

    static async setApiKey(apiKey) {
        const config = await this.getConfig();
        config.apiKey = apiKey;
        await fs.writeJson(CONFIG_FILE, config, { spaces: 2 });
    }

    static async getApiKey() {
        const config = await this.getConfig();
        return config.apiKey || process.env.ICONAI_GEMINI_KEY;
    }
}
