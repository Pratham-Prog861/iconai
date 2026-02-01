export const reactConfig = {
    name: 'React',
    icons: [
        { name: 'favicon.ico', width: 32, height: 32, sizes: [16, 32, 48] },
        { name: 'logo192.png', width: 192, height: 192 },
        { name: 'logo512.png', width: 512, height: 512 },
        { name: 'favicon-16x16.png', width: 16, height: 16 },
        { name: 'favicon-32x32.png', width: 32, height: 32 },
        { name: 'apple-touch-icon.png', width: 180, height: 180 },
        { name: 'icon.svg', width: 512, height: 512 }
    ],
    outputDir: 'public',
    integration: {
        manifest: 'public/manifest.json',
        indexHtml: 'index.html'
    }
};
