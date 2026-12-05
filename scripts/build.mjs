import { readFileSync } from 'node:fs';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));

const entry = resolve(rootDir, 'mw.js');
const outfile = resolve(rootDir, 'mw.min.js');

await build({
    entryPoints: [entry],
    outfile,
    bundle: false,
    minify: true,
    target: ['es2018'],
    legalComments: 'none',
    banner: {
        js: `/*! ${pkg.name} v${pkg.version} | ${pkg.license} License */`
    }
});

const rawBuf = readFileSync(entry);
const minBuf = readFileSync(outfile);
const gzipBuf = gzipSync(minBuf, { level: 9 });
const brBuf = brotliCompressSync(minBuf);

const kb = (bytes) => `${(bytes / 1024).toFixed(2)} KB (${bytes} B)`;

console.log(`Built mw.min.js (v${pkg.version})`);
console.log(`  raw    : ${kb(rawBuf.length)}`);
console.log(`  min    : ${kb(minBuf.length)}`);
console.log(`  gzip   : ${kb(gzipBuf.length)}`);
console.log(`  brotli : ${kb(brBuf.length)}`);
