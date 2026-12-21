// Fait la liste des musiques du dossier musiques/ et l'écrit dans js/musiques.js.
// À relancer après avoir ajouté ou retiré une musique : node tools/list-music.mjs
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'musiques');
const all = readdirSync(dir).filter((f) => /\.(mp3|m4a|aac|ogg|wav)$/i.test(f)).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true }));
// Deux fichiers identiques : on n'en garde qu'un.
const seen = new Map();
const files = all.filter((f) => {
  const h = createHash('md5').update(readFileSync(join(dir, f))).digest('hex');
  if (seen.has(h)) { console.log(`${f}  ignorée : c'est la même que ${seen.get(h)}`); return false; }
  seen.set(h, f);
  return true;
});
for (const f of files) {
  const mo = statSync(join(dir, f)).size / 1024 / 1024;
  console.log(`${f}  ${mo.toFixed(1)} Mo${mo > 4 ? '  <- un peu lourd pour un téléphone' : ''}`);
}
const urls = files.map((f) => 'musiques/' + encodeURIComponent(f));
writeFileSync(join(root, 'js', 'musiques.js'),
  `// Fichier créé par tools/list-music.mjs : ne pas modifier à la main.\nwindow.DBZ_MUSIQUES = ${JSON.stringify(urls, null, 2)};\n`);
console.log(`${files.length} musique(s) écrite(s) dans js/musiques.js`);
