import { cp, mkdir, rm } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const output = resolve(root, 'dist');
await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
const files = ['index.html', 'styles.css', 'experience.css', 'context-lab.css', 'serving-lab.css', 'themes.css', 'app.js', 'experience.js', 'visual-labs.js', 'context-lab.js', 'serving-lab.js', 'assets', 'GenRec- An LLM-Backed Recommendation Ranker at Netflix.pdf'];
for (const file of files) await cp(resolve(root, file), resolve(output, file), { recursive: true });
console.log('Built dist/ — upload its contents to any static host.');
