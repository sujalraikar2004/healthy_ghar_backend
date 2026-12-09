import { cp, mkdir, rm } from 'node:fs/promises';

await mkdir('dist', { recursive: true });
await cp('backend/src', 'dist/src', { recursive: true, force: true });
await cp('backend/scripts', 'dist/scripts', { recursive: true, force: true });
await rm('dist/scripts/seed.js', { force: true });

console.log('JavaScript backend source copied to dist/.');
