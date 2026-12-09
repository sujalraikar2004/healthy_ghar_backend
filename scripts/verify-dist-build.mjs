import { access } from 'node:fs/promises';
import { constants } from 'node:fs';

const required = ['dist/src/server.js', 'dist/src/app.js', 'dist/src/routes/index.js'];
for (const file of required) await access(file, constants.R_OK);
console.log(`Backend runtime verified: ${required.join(', ')}`);
