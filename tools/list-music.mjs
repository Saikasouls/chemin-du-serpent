// Fait la liste des musiques du dossier musiques/ et l'écrit dans js/musiques.js.
// À relancer après avoir ajouté ou retiré une musique : node tools/list-music.mjs
import { readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'musiques');
const files = readdirSync(dir).filter((f) => /\.(mp3|m4a|aac|ogg|wav)$/i.test(f)).sort();
for (const f of files) {
  const mo = statSync(join(dir, f)).size / 1024 / 1024;
  console.log(`${f}  ${mo.toFixed(1)} Mo${mo > 4 ? '  <- un peu lourd pour un téléphone' : ''}`);
}
const urls = files.map((f) => 'musiques/' + encodeURIComponent(f));
writeFileSync(join(root, 'js', 'musiques.js'),
  `// Fichier créé par tools/list-music.mjs : ne pas modifier à la main.\nwindow.DBZ_MUSIQUES = ${JSON.stringify(urls, null, 2)};\n`);
console.log(`${files.length} musique(s) écrite(s) dans js/musiques.js`);
