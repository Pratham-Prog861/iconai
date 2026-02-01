export const nextjsConfig = {
  name: 'Next.js',
  icons: [
    { name: 'favicon.ico', width: 32, height: 32, sizes: [16, 32, 48] },
    { name: 'icon-192.png', width: 192, height: 192 },
    { name: 'icon-512.png', width: 512, height: 512 },
    { name: 'apple-touch-icon.png', width: 180, height: 180 },
    { name: 'icon.svg', width: 512, height: 512 }
  ],
  outputDir: 'public',
  integration: {
    manifest: 'public/manifest.json',
    document: 'app/layout.jsx'
  }
};