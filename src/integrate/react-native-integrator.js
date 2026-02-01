import fs from 'fs-extra';
import { join, dirname, basename } from 'path';
import { fileURLToPath } from 'url';
import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);
const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * React Native & Expo Project Integrator
 * Updates React Native project files with generated icons
 */
export class ReactNativeIntegrator {
  constructor(projectRoot = process.cwd()) {
    this.projectRoot = projectRoot;
    this.isExpo = null;
    this.projectType = null;
  }

  /**
   * Initialize the integrator (async setup)
   */
  async init() {
    this.isExpo = await this._isExpoProject();
    this.projectType = this.isExpo ? 'expo' : 'react-native';
  }

  /**
   * Update all React Native project files
   */
  async updateProjectFiles(iconFiles, options = {}) {
    const results = {
      android: false,
      ios: false,
      appJson: false,
      config: false,
      assets: false
    };

    try {
      // Copy icons to appropriate directories
      await this.copyIconsToProject(iconFiles);
      results.assets = true;

      // Update configuration files based on project type
      if (this.isExpo) {
        const expoResult = await this.updateExpoConfig(iconFiles);
        results.config = expoResult.success;
      } else {
        const androidResult = await this.updateAndroidConfig(iconFiles);
        const iosResult = await this.updateIOSConfig(iconFiles);
        results.android = androidResult.success;
        results.ios = iosResult.success;
      }

      // Update app.json/app.config.js
      const appConfigResult = await this.updateAppConfig(iconFiles);
      results.appJson = appConfigResult.success;

      // Run platform-specific commands if requested
      if (options.runCommands) {
        await this.runPlatformCommands();
      }

      return {
        success: true,
        projectType: this.projectType,
        updatedFiles: Object.keys(results).filter(key => results[key]),
        results
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        projectType: this.projectType,
        results
      };
    }
  }

  /**
   * Copy generated icons to project directories
   */
  async copyIconsToProject(iconFiles) {
    const copyOperations = [];

    for (const icon of iconFiles) {
      if (!icon.success) continue;

      const sourcePath = icon.path;
      const projectPath = this._getProjectIconPath(icon.name);

      if (projectPath) {
        await fs.ensureDir(dirname(projectPath));
        await fs.copy(sourcePath, projectPath);
        copyOperations.push({
          from: basename(sourcePath),
          to: projectPath.replace(this.projectRoot, ''),
          success: true
        });
      }
    }

    return {
      copied: copyOperations.length,
      operations: copyOperations
    };
  }

  /**
   * Update Expo configuration (app.json/app.config.js)
   */
  async updateExpoConfig(iconFiles) {
    const configPaths = [
      join(this.projectRoot, 'app.json'),
      join(this.projectRoot, 'app.config.js'),
      join(this.projectRoot, 'app.config.ts'),
      join(this.projectRoot, 'app.config.json')
    ];

    let configPath;
    let config;

    for (const path of configPaths) {
      if (await fs.pathExists(path)) {
        configPath = path;

        if (path.endsWith('.js') || path.endsWith('.ts')) {
          // For JS/TS configs, we need to parse them differently
          const content = await fs.readFile(path, 'utf8');

          // Simple extraction - for complex configs, manual update might be needed
          if (path.endsWith('.js')) {
            try {
              // Remove module.exports and require statements for parsing
              const jsonStr = content
                .replace(/module\.exports\s*=\s*/, '')
                .replace(/export\s+default\s*/, '');

              // This is a simplified approach - might not work for all cases
              config = eval(`(${jsonStr})`);
            } catch (e) {
              console.warn('⚠️  Could not parse JS config automatically');
              console.log('   Please update icon configuration manually in:', path);
              return { success: false, needsManualUpdate: true };
            }
          }
        } else {
          config = await fs.readJson(path);
        }
        break;
      }
    }

    if (!configPath) {
      throw new Error('Expo config file not found');
    }

    // Find Android and iOS icons
    const androidIcon = iconFiles.find(icon =>
      icon.name.includes('android') && icon.name.includes('ic_launcher')
    );

    const iosIcon = iconFiles.find(icon =>
      icon.name.includes('ios') && icon.name.includes('AppIcon')
    );

    // Update Expo config
    if (!config.expo) config.expo = {};

    // Android configuration
    if (androidIcon) {
      config.expo.android = config.expo.android || {};
      config.expo.android.icon = this._getRelativeIconPath(androidIcon.name);

      // For adaptive icons
      if (options.adaptive) {
        config.expo.android.adaptiveIcon = config.expo.android.adaptiveIcon || {};
        config.expo.android.adaptiveIcon.foregroundImage = this._getRelativeIconPath(androidIcon.name);
        config.expo.android.adaptiveIcon.backgroundColor = options.androidBackground || '#FFFFFF';
      }
    }

    // iOS configuration
    if (iosIcon) {
      config.expo.ios = config.expo.ios || {};
      config.expo.ios.icon = this._getRelativeIconPath(iosIcon.name);
    }

    // Write updated config
    if (configPath.endsWith('.json')) {
      await fs.writeJson(configPath, config, { spaces: 2 });
    } else {
      // For JS configs, we might need to update manually
      console.log('⚠️  Please update Expo config manually in:', configPath);
      console.log('   Add icon configuration to expo object:');
      console.log(JSON.stringify({
        android: config.expo.android,
        ios: config.expo.ios
      }, null, 2));

      return {
        success: true,
        needsManualUpdate: true,
        configPath,
        config: config.expo
      };
    }

    return {
      success: true,
      configPath,
      updated: {
        android: !!androidIcon,
        ios: !!iosIcon
      }
    };
  }

  /**
   * Update Android configuration (React Native CLI)
   */
  async updateAndroidConfig(iconFiles) {
    const androidDir = join(this.projectRoot, 'android');

    if (!(await fs.pathExists(androidDir))) {
      return { success: false, error: 'Android directory not found' };
    }

    // Update AndroidManifest.xml if needed
    const manifestPath = join(androidDir, 'app/src/main/AndroidManifest.xml');

    if (await fs.pathExists(manifestPath)) {
      let manifest = await fs.readFile(manifestPath, 'utf8');

      // Check for icon configuration
      if (!manifest.includes('android:icon')) {
        // Add icon attribute to application tag
        manifest = manifest.replace(
          /<application([^>]*)>/,
          '<application$1 android:icon="@mipmap/ic_launcher">'
        );

        await fs.writeFile(manifestPath, manifest, 'utf8');
      }
    }

    // Update build.gradle for adaptive icons if needed
    const buildGradlePath = join(androidDir, 'app/build.gradle');

    if (await fs.pathExists(buildGradlePath) && options.adaptive) {
      let buildGradle = await fs.readFile(buildGradlePath, 'utf8');

      if (!buildGradle.includes('adaptive-icon')) {
        // This would need more complex gradle configuration
        console.log('💡 For adaptive icons, update build.gradle manually');
      }
    }

    return {
      success: true,
      manifestUpdated: await fs.pathExists(manifestPath),
      needsGradleUpdate: options.adaptive
    };
  }

  /**
   * Update iOS configuration (React Native CLI)
   */
  async updateIOSConfig(iconFiles) {
    const iosDir = join(this.projectRoot, 'ios');

    if (!(await fs.pathExists(iosDir))) {
      return { success: false, error: 'iOS directory not found' };
    }

    // Find Xcode project file
    const xcodeprojFiles = await fs.readdir(iosDir);
    const xcodeproj = xcodeprojFiles.find(file => file.endsWith('.xcodeproj'));

    if (!xcodeproj) {
      return { success: false, error: 'Xcode project not found' };
    }

    // Update Images.xcassets if icons were generated
    const assetsDir = join(iosDir, `${xcodeproj.replace('.xcodeproj', '')}/Images.xcassets`);

    if (await fs.pathExists(assetsDir)) {
      // Check if AppIcon.appiconset exists
      const appIconDir = join(assetsDir, 'AppIcon.appiconset');

      if (await fs.pathExists(appIconDir)) {
        // Update Contents.json with new icons
        const contentsPath = join(appIconDir, 'Contents.json');

        if (await fs.pathExists(contentsPath)) {
          const contents = await fs.readJson(contentsPath);

          // Update image filenames in contents
          const iosIcons = iconFiles.filter(icon =>
            icon.name.includes('ios') && icon.name.includes('AppIcon')
          );

          if (iosIcons.length > 0) {
            // This is complex - would need to match icons to specific sizes
            console.log('⚠️  iOS AppIcon configuration requires manual Xcode updates');
            console.log('   Replace icons in:', appIconDir);

            return {
              success: true,
              needsManualUpdate: true,
              assetsDir: appIconDir,
              iconCount: iosIcons.length
            };
          }
        }
      }
    }

    return {
      success: true,
      xcodeProject: xcodeproj,
      needsManualUpdate: true
    };
  }

  /**
   * Update app.json for React Native CLI
   */
  async updateAppConfig(iconFiles) {
    const appJsonPath = join(this.projectRoot, 'app.json');

    if (!(await fs.pathExists(appJsonPath))) {
      return { success: false, error: 'app.json not found' };
    }

    const appJson = await fs.readJson(appJsonPath);

    // Update display name if provided
    if (options.appName) {
      appJson.displayName = options.appName;
      appJson.name = options.appName.toLowerCase().replace(/\s+/g, '-');
    }

    await fs.writeJson(appJsonPath, appJson, { spaces: 2 });

    return {
      success: true,
      appName: appJson.displayName || appJson.name
    };
  }

  /**
   * Run platform-specific commands (pod install, gradle sync)
   */
  async runPlatformCommands() {
    const commands = [];

    // iOS: pod install
    const iosDir = join(this.projectRoot, 'ios');
    if (await fs.pathExists(iosDir)) {
      commands.push({
        name: 'iOS Pod Install',
        command: 'cd ios && pod install',
        platform: 'ios'
      });
    }

    // Android: gradle sync
    const androidDir = join(this.projectRoot, 'android');
    if (await fs.pathExists(androidDir)) {
      commands.push({
        name: 'Android Gradle Sync',
        command: 'cd android && ./gradlew clean',
        platform: 'android'
      });
    }

    // Execute commands if confirmed
    if (options.autoRunCommands) {
      for (const cmd of commands) {
        try {
          console.log(`🚀 Running: ${cmd.name}`);
          const { stdout, stderr } = await execAsync(cmd.command);
          console.log(`✅ ${cmd.name} completed`);
          if (stderr) console.warn(stderr);
        } catch (error) {
          console.error(`❌ ${cmd.name} failed:`, error.message);
        }
      }
    } else {
      console.log('\n💡 Recommended next steps:');
      commands.forEach(cmd => {
        console.log(`   ${cmd.command}`);
      });
    }

    return {
      suggestedCommands: commands.map(cmd => cmd.command)
    };
  }

  /**
   * Check if project is Expo-based
   */
  async _isExpoProject() {
    const expoFiles = [
      join(this.projectRoot, 'app.json'),
      join(this.projectRoot, 'app.config.js'),
      join(this.projectRoot, 'app.config.ts'),
      join(this.projectRoot, 'expo-config.json')
    ];

    for (const file of expoFiles) {
      if (await fs.pathExists(file)) {
        const content = await fs.readFile(file, 'utf8');
        if (content.includes('"expo"') || content.includes('expo:')) {
          return true;
        }
      }
    }

    // Check package.json for expo dependency
    const pkgPath = join(this.projectRoot, 'package.json');
    if (await fs.pathExists(pkgPath)) {
      const pkg = await fs.readJson(pkgPath);
      if (pkg.dependencies && (pkg.dependencies.expo || pkg.dependencies['expo-constants'])) {
        return true;
      }
    }

    return false;
  }

  /**
   * Get project-relative path for an icon
   */
  _getProjectIconPath(iconName) {
    if (iconName.includes('android/')) {
      // iconName already includes 'android/' prefix like 'android/mipmap-mdpi/ic_launcher.png'
      // Just append to android resources directory
      const relativePath = iconName.replace('android/', '');
      return join(this.projectRoot, 'android/app/src/main/res', relativePath);
    } else if (iconName.includes('ios/')) {
      // iconName already includes 'ios/' prefix
      return join(this.projectRoot, iconName);
    } else if (this.isExpo) {
      return join(this.projectRoot, 'assets', iconName);
    } else {
      return join(this.projectRoot, 'assets/images', iconName);
    }
  }

  /**
   * Get relative path for Expo config
   */
  _getRelativeIconPath(iconName) {
    if (this.isExpo) {
      return `./assets/${iconName}`;
    } else if (iconName.includes('android')) {
      return `./android/app/src/main/res/${iconName}`;
    } else {
      return `./assets/${iconName}`;
    }
  }
}

/**
 * Quick integration function
 */
export async function integrateWithReactNative(iconFiles, projectRoot, options = {}) {
  const integrator = new ReactNativeIntegrator(projectRoot);
  await integrator.init();
  return await integrator.updateProjectFiles(iconFiles, options);
}

/**
 * Detect React Native project type
 */
export async function detectReactNativeProject(projectRoot) {
  const integrator = new ReactNativeIntegrator(projectRoot);
  return {
    type: integrator.projectType,
    isExpo: integrator.isExpo,
    hasAndroid: await fs.pathExists(join(projectRoot, 'android')),
    hasIOS: await fs.pathExists(join(projectRoot, 'ios'))
  };
}