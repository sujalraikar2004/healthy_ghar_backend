import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';

async function collectJavaScript(directory) {
  const entries = await readdir(directory, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const filePath = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...await collectJavaScript(filePath));
    else if (entry.name.endsWith('.js')) files.push(filePath);
  }
  return files;
}

const files = await collectJavaScript('backend');
if (files.length === 0) throw new Error('No JavaScript backend source files found.');
for (const file of files) {
  await stat(file);
}
console.log(`JavaScript backend source verified: ${files.length} files.`);
