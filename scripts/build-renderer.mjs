import esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outDir = path.join(rootDir, 'src', 'dist');
const outFile = path.join(outDir, 'bundle.js');

fs.mkdirSync(outDir, { recursive: true });

await esbuild.build({
  entryPoints: [path.join(rootDir, 'src', 'game', 'main.js')],
  bundle: true,
  format: 'iife',
  globalName: 'StitchAndSpark',
  outfile: outFile,
  target: ['chrome120'],
  sourcemap: false,
  minify: true,
  logLevel: 'info',
});

console.log(`Renderer bundle written to ${outFile}`);
