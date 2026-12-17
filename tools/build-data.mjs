// Transforme questions.json (lisible) en js/data.js (brouillé, pour que les réponses
// ne soient pas lisibles en ouvrant le code de l'appli).
// Usage : node tools/build-data.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KEY = 'kamehameha';
const rows = JSON.parse(readFileSync(join(root, 'questions.json'), 'utf8'));
const clean = (v) => String(v).trim().replace(/^'/, '');
const data = rows.map(([id, date, q, a, w1, w2, w3, t, d, n, s]) => ({
  id: Number(id), date: clean(date), q: clean(q), a: clean(a),
  w: [w1, w2, w3].map(clean), t: clean(t), d: clean(d), n: clean(n), s: clean(s),
}));
const bytes = Buffer.from(JSON.stringify(data), 'utf8');
for (let i = 0; i < bytes.length; i++) bytes[i] ^= KEY.charCodeAt(i % KEY.length);
writeFileSync(join(root, 'js', 'data.js'), `window.DBZ_DATA="${bytes.toString('base64')}";\n`);
console.log(`${data.length} questions écrites dans js/data.js`);
