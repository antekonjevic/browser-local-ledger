// Generates the PNG and ICO icons in public/ from public/favicon.svg:
//   npx @vite-pwa/assets-generator
// A plain object rather than defineConfig(), so the generator runs through npx without being a
// dependency of the project.
const TILE = '#047857'; // The background colour of the icon's tile.

export default {
  images: ['public/favicon.svg'],
  preset: {
    // Browser and manifest icons: the rounded tile as drawn, edge to edge.
    transparent: { sizes: [64, 192, 512], favicons: [[48, 'favicon.ico']], padding: 0 },
    // Android crops maskable icons to a circle or other shape: the symbol sits inside the safe zone
    // on a solid tile colour.
    maskable: { sizes: [512], padding: 0.2, resizeOptions: { background: TILE } },
    // iOS rounds the corners itself and would show transparent ones as black.
    apple: { sizes: [180], padding: 0, resizeOptions: { background: TILE } },
  },
};
