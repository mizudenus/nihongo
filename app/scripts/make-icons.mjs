import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const pub = join(root, 'public');

if (!existsSync(pub)) mkdirSync(pub, { recursive: true });

const jobs = [
  ['icon.svg', 'icon-192.png', 192],
  ['icon.svg', 'icon-512.png', 512],
  ['favicon.svg', 'apple-touch-icon.png', 180],
  ['icon-maskable.svg', 'icon-maskable-512.png', 512],
];

for (const [source, target, size] of jobs) {
  if (!size) continue;
  const input = join(pub, source);
  const output = join(pub, target);
  execFileSync('convert', ['-background', 'none', input, '-resize', `${size}x${size}`, output], { stdio: 'inherit' });
  console.log(`icon: ${target} (${size}x${size})`);
}
