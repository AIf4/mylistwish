// Genera los PNG de la PWA a partir de los SVG (usa sharp, incluido con Astro).
import sharp from 'sharp';

const salida = [
  ['public/icons/icon.svg', 'public/icons/icon-192.png', 192],
  ['public/icons/icon.svg', 'public/icons/icon-512.png', 512],
  ['public/icons/maskable.svg', 'public/icons/maskable-512.png', 512],
  ['public/icons/maskable.svg', 'public/icons/apple-touch-icon.png', 180],
];
for (const [src, dst, size] of salida) {
  await sharp(src, { density: 300 }).resize(size, size).png().toFile(dst);
  console.log('✓', dst);
}
