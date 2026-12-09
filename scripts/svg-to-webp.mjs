import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const { default: sharp } = await import('sharp');

const TARGETS = [
  {
    label: 'flags',
    dir: path.join(REPO_ROOT, 'src/assets/flags/venezuela'),
    maxW: 600,
    maxH: 400,
  },
  {
    label: 'coats',
    dir: path.join(REPO_ROOT, 'src/assets/coats/venezuela'),
    maxW: 512,
    maxH: 512,
  },
];

let totalSvgBytes = 0;
let totalWebpBytes = 0;
let count = 0;

for (const group of TARGETS) {
  const files = (await fs.readdir(group.dir)).filter((f) => f.toLowerCase().endsWith('.svg')).sort();
  for (const file of files) {
    const svgPath = path.join(group.dir, file);
    const webpPath = path.join(group.dir, file.replace(/\.svg$/i, '.webp'));
    const svgStat = await fs.stat(svgPath);
    const svgBuf = await fs.readFile(svgPath);

    await sharp(svgBuf, { density: 200, limitInputPixels: false })
      .resize(group.maxW, group.maxH, {
        fit: 'inside',
        withoutEnlargement: false,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality: 86, alphaQuality: 95, effort: 5 })
      .toFile(webpPath);

    const webpStat = await fs.stat(webpPath);
    totalSvgBytes += svgStat.size;
    totalWebpBytes += webpStat.size;
    count += 1;
  }
}

console.log(
  `Converted ${count} SVG files to WebP (originals preserved): ${totalSvgBytes} B -> ${totalWebpBytes} B`
);
