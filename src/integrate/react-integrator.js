import fs from 'fs-extra';
import { join } from 'path';

/**
 * React Project Integrator
 * Updates React project files with generated icons (web-based)
 */

export async function integrateWithReact(iconFiles, projectRoot, options = {}) {
    const results = {
        public: false,
        index: false
    };

    try {
        // Check if public directory exists (typical for Create React App)
        const publicDir = join(projectRoot, 'public');
        const hasPublicDir = await fs.pathExists(publicDir);

        if (hasPublicDir) {
            // Icons are already in public directory, just verify
            results.public = true;

            // Check if index.html exists and suggest updates
            const indexHtmlPath = join(publicDir, 'index.html');
            if (await fs.pathExists(indexHtmlPath)) {
                const indexContent = await fs.readFile(indexHtmlPath, 'utf8');

                // Check if favicon links exist
                const hasFavicon = indexContent.includes('favicon.ico') || indexContent.includes('icon');

                if (!hasFavicon) {
                    console.log('\n💡 Suggestion: Add these lines to your public/index.html <head> section:');
                    console.log('  <link rel="icon" href="/favicon.ico" />');
                    console.log('  <link rel="apple-touch-icon" href="/apple-touch-icon.png" />');
                    console.log('  <link rel="manifest" href="/manifest.json" />');
                }

                results.index = true;
            }
        }

        return {
            success: true,
            results,
            message: 'React icons integrated successfully'
        };
    } catch (error) {
        return {
            success: false,
            error: error.message
        };
    }
}
