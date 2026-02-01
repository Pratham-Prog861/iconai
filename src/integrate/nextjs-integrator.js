import fs from 'fs-extra';
import { join, dirname, relative } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Next.js Project Integrator
 * Updates Next.js project files with generated icons
 */
export class NextJSIntegrator {
  constructor(projectRoot = process.cwd()) {
    this.projectRoot = projectRoot;
    this.publicDir = join(projectRoot, 'public');
    this.appDir = join(projectRoot, 'app');
    this.pagesDir = join(projectRoot, 'pages');
    this.srcDir = join(projectRoot, 'src');
  }

  /**
   * Update all Next.js project files with generated icons
   */
  async updateProjectFiles(iconFiles, options = {}) {
    const results = {
      manifest: false,
      layout: false,
      head: false,
      document: false
    };

    try {
      // 1. Update manifest.json
      if (await this._hasManifestFile()) {
        await this.updateManifest(iconFiles);
        results.manifest = true;
      }

      // 2. Update app/layout.jsx or pages/_app.js
      if (await this._hasAppLayout()) {
        await this.updateAppLayout(iconFiles);
        results.layout = true;
      } else if (await this._hasPagesApp()) {
        await this.updatePagesApp(iconFiles);
        results.layout = true;
      }

      // 3. Update app/head.jsx or pages/_document.js
      if (await this._hasAppHead()) {
        await this.updateAppHead(iconFiles);
        results.head = true;
      } else if (await this._hasPagesDocument()) {
        await this.updatePagesDocument(iconFiles);
        results.document = true;
      }

      // 4. Update next.config.js if needed
      if (await this._hasNextConfig()) {
        await this.updateNextConfig(iconFiles);
        results.nextConfig = true;
      }

      return {
        success: true,
        updatedFiles: Object.keys(results).filter(key => results[key]),
        results
      };

    } catch (error) {
      return {
        success: false,
        error: error.message,
        results
      };
    }
  }

  /**
   * Update manifest.json with icon paths
   */
  async updateManifest(iconFiles) {
    const manifestPath = join(this.publicDir, 'manifest.json');
    
    // Create manifest if it doesn't exist
    let manifest = {
      name: 'My App',
      short_name: 'App',
      description: 'My Next.js Application',
      start_url: '/',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#000000',
      icons: []
    };

    if (await fs.pathExists(manifestPath)) {
      manifest = await fs.readJson(manifestPath);
    }

    // Filter and map icon files for manifest
    const manifestIcons = iconFiles
      .filter(icon => icon.success)
      .map(icon => {
        const filename = icon.name;
        const sizes = `${icon.width}x${icon.height}`;
        const type = this._getMimeType(icon.name);
        
        return {
          src: `/${filename}`,
          sizes,
          type,
          purpose: this._getIconPurpose(icon.name)
        };
      });

    // Update icons array, avoiding duplicates
    const existingSizes = new Set(manifest.icons?.map(icon => icon.sizes) || []);
    const newIcons = manifestIcons.filter(icon => !existingSizes.has(icon.sizes));
    
    manifest.icons = [...(manifest.icons || []), ...newIcons];

    // Ensure required fields
    if (!manifest.name) manifest.name = 'My App';
    if (!manifest.short_name) manifest.short_name = 'App';
    if (!manifest.display) manifest.display = 'standalone';

    await fs.writeJson(manifestPath, manifest, { spaces: 2 });
    
    return {
      path: manifestPath,
      icons: manifest.icons.length,
      updated: newIcons.length
    };
  }

  /**
   * Update app/layout.jsx (App Router)
   */
  async updateAppLayout(iconFiles) {
    const layoutPaths = [
      join(this.appDir, 'layout.jsx'),
      join(this.appDir, 'layout.js'),
      join(this.appDir, 'layout.tsx'),
      join(this.appDir, 'layout.ts')
    ];

    let layoutPath;
    for (const path of layoutPaths) {
      if (await fs.pathExists(path)) {
        layoutPath = path;
        break;
      }
    }

    if (!layoutPath) {
      throw new Error('App layout file not found');
    }

    let content = await fs.readFile(layoutPath, 'utf8');
    
    // Check if viewport meta tag exists
    if (!content.includes('viewport')) {
      content = content.replace(
        /(<head>)/,
        `$1\n    <meta name="viewport" content="width=device-width, initial-scale=1" />`
      );
    }

    // Add favicon link if not present
    const hasFavicon = iconFiles.some(icon => 
      icon.name === 'favicon.ico' || icon.name.includes('favicon')
    );

    if (hasFavicon && !content.includes('favicon')) {
      const faviconLink = `\n    <link rel="icon" href="/favicon.ico" sizes="any" />`;
      
      if (content.includes('</head>')) {
        content = content.replace('</head>', `${faviconLink}\n  </head>`);
      } else if (content.includes('<head>')) {
        content = content.replace('<head>', `<head>${faviconLink}`);
      }
    }

    await fs.writeFile(layoutPath, content, 'utf8');
    
    return {
      path: layoutPath,
      addedFavicon: hasFavicon,
      addedViewport: content.includes('viewport')
    };
  }

  /**
   * Update pages/_app.js (Pages Router)
   */
  async updatePagesApp(iconFiles) {
    const appPaths = [
      join(this.pagesDir, '_app.jsx'),
      join(this.pagesDir, '_app.js'),
      join(this.pagesDir, '_app.tsx'),
      join(this.pagesDir, '_app.ts'),
      join(this.srcDir, 'pages', '_app.jsx'),
      join(this.srcDir, 'pages', '_app.js'),
      join(this.srcDir, 'pages', '_app.tsx'),
      join(this.srcDir, 'pages', '_app.ts')
    ];

    let appPath;
    for (const path of appPaths) {
      if (await fs.pathExists(path)) {
        appPath = path;
        break;
      }
    }

    if (!appPath) return null;

    let content = await fs.readFile(appPath, 'utf8');
    
    // We'll need to update Head component in _app.js
    // This is more complex and might need manual intervention
    console.log('⚠️  Please manually update Head component in pages/_app.js');
    console.log('   Add: <link rel="icon" href="/favicon.ico" />');
    
    return {
      path: appPath,
      needsManualUpdate: true
    };
  }

  /**
   * Update app/head.jsx
   */
  async updateAppHead(iconFiles) {
    const headPaths = [
      join(this.appDir, 'head.jsx'),
      join(this.appDir, 'head.js'),
      join(this.appDir, 'head.tsx'),
      join(this.appDir, 'head.ts')
    ];

    let headPath;
    for (const path of headPaths) {
      if (await fs.pathExists(path)) {
        headPath = path;
        break;
      }
    }

    if (!headPath) return null;

    let content = await fs.readFile(headPath, 'utf8');
    
    // Add favicon meta tags
    const iconTags = this._generateIconMetaTags(iconFiles);
    
    if (!content.includes('favicon') && iconTags) {
      // Find a good place to insert - typically before the closing tag
      if (content.includes('export default')) {
        const lines = content.split('\n');
        const exportIndex = lines.findIndex(line => line.includes('export default'));
        
        if (exportIndex > 0) {
          lines.splice(exportIndex, 0, ...iconTags.split('\n'));
          content = lines.join('\n');
        }
      }
    }

    await fs.writeFile(headPath, content, 'utf8');
    
    return {
      path: headPath,
      addedIcons: iconTags ? true : false
    };
  }

  /**
   * Update pages/_document.js
   */
  async updatePagesDocument(iconFiles) {
    const docPaths = [
      join(this.pagesDir, '_document.jsx'),
      join(this.pagesDir, '_document.js'),
      join(this.pagesDir, '_document.tsx'),
      join(this.pagesDir, '_document.ts'),
      join(this.srcDir, 'pages', '_document.jsx'),
      join(this.srcDir, 'pages', '_document.js'),
      join(this.srcDir, 'pages', '_document.tsx'),
      join(this.srcDir, 'pages', '_document.ts')
    ];

    let docPath;
    for (const path of docPaths) {
      if (await fs.pathExists(path)) {
        docPath = path;
        break;
      }
    }

    if (!docPath) return null;

    console.log('⚠️  Updating _document.js requires manual editing');
    console.log('   Add icon links to the Head component in the Document');
    
    return {
      path: docPath,
      needsManualUpdate: true
    };
  }

  /**
   * Update next.config.js for PWA support
   */
  async updateNextConfig(iconFiles) {
    const configPaths = [
      join(this.projectRoot, 'next.config.js'),
      join(this.projectRoot, 'next.config.mjs'),
      join(this.projectRoot, 'next.config.ts'),
      join(this.projectRoot, 'next.config.cjs')
    ];

    let configPath;
    for (const path of configPaths) {
      if (await fs.pathExists(path)) {
        configPath = path;
        break;
      }
    }

    if (!configPath) return null;

    let content = await fs.readFile(configPath, 'utf8');
    
    // Check for @ducanh2912/next-pwa or next-pwa
    const hasPWA = content.includes('next-pwa') || content.includes('withPWA');
    
    if (!hasPWA && iconFiles.length > 0) {
      console.log('💡 Consider adding PWA support with next-pwa:');
      console.log('   npm install next-pwa');
      console.log('   See: https://github.com/shadowwalker/next-pwa');
    }

    return {
      path: configPath,
      hasPWA
    };
  }

  /**
   * Generate HTML meta tags for icons
   */
  _generateIconMetaTags(iconFiles) {
    const tags = [];
    
    // Favicon
    const favicon = iconFiles.find(icon => 
      icon.name === 'favicon.ico' || icon.name.includes('favicon')
    );
    
    if (favicon) {
      tags.push(`    <link rel="icon" href="/favicon.ico" sizes="any" />`);
      tags.push(`    <link rel="icon" href="/icon.svg" type="image/svg+xml" />`);
    }

    // Apple touch icon
    const appleIcon = iconFiles.find(icon => 
      icon.name.includes('apple-touch-icon')
    );
    
    if (appleIcon) {
      tags.push(`    <link rel="apple-touch-icon" href="/${appleIcon.name}" />`);
    }

    // Web app manifest
    if (iconFiles.some(icon => icon.name.includes('manifest'))) {
      tags.push(`    <link rel="manifest" href="/manifest.json" />`);
    }

    // Theme color
    tags.push(`    <meta name="theme-color" content="#000000" />`);

    return tags.length > 0 ? tags.join('\n') : null;
  }

  /**
   * Get MIME type from filename
   */
  _getMimeType(filename) {
    const ext = filename.split('.').pop().toLowerCase();
    
    const mimeTypes = {
      'png': 'image/png',
      'jpg': 'image/jpeg',
      'jpeg': 'image/jpeg',
      'webp': 'image/webp',
      'svg': 'image/svg+xml',
      'ico': 'image/x-icon'
    };

    return mimeTypes[ext] || 'image/png';
  }

  /**
   * Determine icon purpose for manifest
   */
  _getIconPurpose(filename) {
    if (filename.includes('maskable')) return 'maskable';
    if (filename.includes('apple')) return 'any';
    return 'any';
  }

  /**
   * Check if files exist
   */
  async _hasManifestFile() {
    return await fs.pathExists(join(this.publicDir, 'manifest.json'));
  }

  async _hasAppLayout() {
    const paths = [
      join(this.appDir, 'layout.jsx'),
      join(this.appDir, 'layout.js'),
      join(this.appDir, 'layout.tsx'),
      join(this.appDir, 'layout.ts')
    ];
    
    for (const path of paths) {
      if (await fs.pathExists(path)) return true;
    }
    return false;
  }

  async _hasPagesApp() {
    const paths = [
      join(this.pagesDir, '_app.jsx'),
      join(this.pagesDir, '_app.js'),
      join(this.pagesDir, '_app.tsx'),
      join(this.pagesDir, '_app.ts'),
      join(this.srcDir, 'pages', '_app.jsx'),
      join(this.srcDir, 'pages', '_app.js'),
      join(this.srcDir, 'pages', '_app.tsx'),
      join(this.srcDir, 'pages', '_app.ts')
    ];
    
    for (const path of paths) {
      if (await fs.pathExists(path)) return true;
    }
    return false;
  }

  async _hasAppHead() {
    const paths = [
      join(this.appDir, 'head.jsx'),
      join(this.appDir, 'head.js'),
      join(this.appDir, 'head.tsx'),
      join(this.appDir, 'head.ts')
    ];
    
    for (const path of paths) {
      if (await fs.pathExists(path)) return true;
    }
    return false;
  }

  async _hasPagesDocument() {
    const paths = [
      join(this.pagesDir, '_document.jsx'),
      join(this.pagesDir, '_document.js'),
      join(this.pagesDir, '_document.tsx'),
      join(this.pagesDir, '_document.ts'),
      join(this.srcDir, 'pages', '_document.jsx'),
      join(this.srcDir, 'pages', '_document.js'),
      join(this.srcDir, 'pages', '_document.tsx'),
      join(this.srcDir, 'pages', '_document.ts')
    ];
    
    for (const path of paths) {
      if (await fs.pathExists(path)) return true;
    }
    return false;
  }

  async _hasNextConfig() {
    const paths = [
      join(this.projectRoot, 'next.config.js'),
      join(this.projectRoot, 'next.config.mjs'),
      join(this.projectRoot, 'next.config.ts'),
      join(this.projectRoot, 'next.config.cjs')
    ];
    
    for (const path of paths) {
      if (await fs.pathExists(path)) return true;
    }
    return false;
  }
}

/**
 * Quick integration function
 */
export async function integrateWithNextJS(iconFiles, projectRoot, options = {}) {
  const integrator = new NextJSIntegrator(projectRoot);
  return await integrator.updateProjectFiles(iconFiles, options);
}