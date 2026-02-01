import fs from 'fs-extra';
import { join } from 'path';

/**
 * Expo Project Integrator
 * Updates Expo project configuration with generated icons
 */

export async function integrateWithExpo(iconFiles, projectRoot, options = {}) {
    const results = {
        appJson: false,
        assets: false
    };

    try {
        // Update app.json with icon paths
        const appJsonPath = join(projectRoot, 'app.json');
        const appConfigPath = join(projectRoot, 'app.config.js');

        let configPath = null;
        let isJson = false;

        if (await fs.pathExists(appJsonPath)) {
            configPath = appJsonPath;
            isJson = true;
        } else if (await fs.pathExists(appConfigPath)) {
            configPath = appConfigPath;
            isJson = false;
        }

        if (configPath && isJson) {
            const appConfig = await fs.readJson(configPath);

            // Update expo config with icon paths
            if (!appConfig.expo) {
                appConfig.expo = {};
            }

            // Find the icon file
            const iconFile = iconFiles.find(f => f.filename === 'icon.png');
            const adaptiveIconFile = iconFiles.find(f => f.filename === 'adaptive-icon.png');
            const splashFile = iconFiles.find(f => f.filename === 'splash.png');

            if (iconFile) {
                appConfig.expo.icon = './assets/icon.png';
            }

            if (adaptiveIconFile) {
                if (!appConfig.expo.android) {
                    appConfig.expo.android = {};
                }
                appConfig.expo.android.adaptiveIcon = {
                    foregroundImage: './assets/adaptive-icon.png',
                    backgroundColor: '#FFFFFF'
                };
            }

            if (splashFile) {
                if (!appConfig.expo.splash) {
                    appConfig.expo.splash = {};
                }
                appConfig.expo.splash.image = './assets/splash.png';
                appConfig.expo.splash.resizeMode = 'contain';
                appConfig.expo.splash.backgroundColor = '#FFFFFF';
            }

            await fs.writeJson(configPath, appConfig, { spaces: 2 });
            results.appJson = true;
        }

        results.assets = true;

        return {
            success: true,
            results,
            message: 'Expo icons integrated successfully'
        };
    } catch (error) {
        return {
            success: false,
            error: error.message
        };
    }
}
