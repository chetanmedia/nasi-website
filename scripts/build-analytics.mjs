// Bundles scripts/analytics/ph.js (posthog-js) into dist/ph.js for every page.
import { build } from 'esbuild'
await build({ entryPoints: ['scripts/analytics/ph.js'], outfile: 'dist/ph.js', bundle: true, minify: true, format: 'iife', target: 'es2018', legalComments: 'none' })
console.log('analytics: dist/ph.js')
