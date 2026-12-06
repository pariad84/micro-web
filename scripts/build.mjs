import { readFileSync } from 'node:fs';
import { gzipSync, brotliCompressSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { build } from 'esbuild';

const __dirname = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dirname, '..');
const pkg = JSON.parse(readFileSync(resolve(rootDir, 'package.json'), 'utf8'));

const targets = [
    { src: 'mw.js', out: 'mw.min.js' },
    { src: 'plugins/mw.store.js', out: 'plugins/mw.store.min.js' },
    { src: 'plugins/mw.router.js', out: 'plugins/mw.router.min.js' },
    { src: 'plugins/mw.ui.js', out: 'plugins/mw.ui.min.js' },
    { src: 'plugins/mw.grid.js', out: 'plugins/mw.grid.min.js' },
    { src: 'plugins/mw.form.js', out: 'plugins/mw.form.min.js' }
];

const kb = (bytes) => `${(bytes / 1024).toFixed(2)} KB (${bytes} B)`;

for (const item of targets) {
    const entry = resolve(rootDir, item.src);
    const outfile = resolve(rootDir, item.out);

    await build({
        entryPoints: [entry],
        outfile,
        bundle: false,
        minify: true,
        target: ['es2018'],
        legalComments: 'none',
        banner: {
            js: `/*! ${pkg.name} ${item.out} v${pkg.version} | ${pkg.license} License */`
        }
    });

    const rawBuf = readFileSync(entry);
    const minBuf = readFileSync(outfile);
    const gzipBuf = gzipSync(minBuf, { level: 9 });
    const brBuf = brotliCompressSync(minBuf);

    console.log(`Built ${item.out} (v${pkg.version})`);
    console.log(`  raw    : ${kb(rawBuf.length)}`);
    console.log(`  min    : ${kb(minBuf.length)}`);
    console.log(`  gzip   : ${kb(gzipBuf.length)}`);
    console.log(`  brotli : ${kb(brBuf.length)}`);
}
