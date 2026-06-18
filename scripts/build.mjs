import { build } from 'esbuild';
import { copyFileSync, mkdirSync, existsSync, rmSync, cpSync } from 'fs';
import { resolve } from 'path';

const root = resolve(import.meta.dirname, '..');
const dist = resolve(root, 'dist');

function copyAssets() {
  const panelDir = resolve(dist, 'panel');
  const pickerDir = resolve(dist, 'picker');
  const imageDir = resolve(dist, 'src/image');
  mkdirSync(panelDir, { recursive: true });
  mkdirSync(pickerDir, { recursive: true });
  mkdirSync(imageDir, { recursive: true });
  copyFileSync(resolve(root, 'src/panel/panel.html'), resolve(panelDir, 'panel.html'));
  copyFileSync(resolve(root, 'src/picker/picker.html'), resolve(pickerDir, 'picker.html'));
  copyFileSync(resolve(root, 'public/manifest.json'), resolve(dist, 'manifest.json'));
  copyFileSync(resolve(root, 'src/image/ico.png'), resolve(dist, 'ico.png'));
  copyFileSync(resolve(root, 'src/image/ico.svg'), resolve(imageDir, 'ico.svg'));
  // Copy _locales for i18n
  const localesDir = resolve(root, 'public/_locales');
  if (existsSync(localesDir)) {
    cpSync(localesDir, resolve(dist, '_locales'), { recursive: true });
  }
}

async function main() {
  if (existsSync(dist)) rmSync(dist, { recursive: true });
  mkdirSync(dist, { recursive: true });

  const common = {
    bundle: true,
    target: 'chrome100',
    logLevel: 'info',
  };

  await build({
    ...common,
    entryPoints: [resolve(root, 'src/content/content.ts')],
    outfile: resolve(dist, 'content.js'),
    format: 'iife',
  });

  await build({
    ...common,
    entryPoints: [resolve(root, 'src/background/service-worker.ts')],
    outfile: resolve(dist, 'service-worker.js'),
    format: 'esm',
  });

  await build({
    ...common,
    entryPoints: [resolve(root, 'src/panel/panel.ts')],
    outdir: resolve(dist, 'panel'),
    format: 'esm',
    entryNames: '[name]',
    loader: { '.css': 'css' },
  });

  await build({
    ...common,
    entryPoints: [resolve(root, 'src/picker/picker.ts')],
    outdir: resolve(dist, 'picker'),
    format: 'esm',
    entryNames: '[name]',
  });

  copyAssets();
  console.log('Build complete -> dist/');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
