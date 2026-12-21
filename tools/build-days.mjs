// Crée le calendrier des notifications (supabase/functions/daily-push/days.ts) depuis questions.json.
// Seulement le numéro, la date, le thème et la difficulté : jamais les réponses.
// Usage : node tools/build-days.mjs   (puis redéployer la fonction daily-push)
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const clean = (v) => String(v).trim().replace(/^'/, '');
const rows = JSON.parse(readFileSync(join(root, 'questions.json'), 'utf8'));
const THEMES = ['Dragon Ball', 'Dragon Ball Z', 'Super et Daima', 'GT / films et jeux', 'Coulisses et lore', 'Neko Majin'];
const DIFFS = { Facile: 'F', Moyen: 'M', Difficile: 'D' };

const start = clean(rows[0][1]);
let code = '';
rows.forEach(([id, date, , , , , , t, d], i) => {
  // Les questions doivent se suivre : N° 0, 1, 2… un jour après l'autre.
  const expected = new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10);
  if (Number(clean(id)) !== i || clean(date) !== expected) throw new Error(`Question ${i + 1} : numéro ou date hors suite (${clean(id)}, ${clean(date)})`);
  const ti = THEMES.indexOf(clean(t));
  if (ti < 0 || !DIFFS[clean(d)]) throw new Error(`Question ${i + 1} : thème ou difficulté inconnu`);
  code += ti + DIFFS[clean(d)];
});

writeFileSync(join(root, 'supabase', 'functions', 'daily-push', 'days.ts'), `// Calendrier des questions (sans les réponses). Créé par tools/build-days.mjs.
const START = '${start}';
const THEMES = ${JSON.stringify(THEMES)};
const DIFFS: Record<string, string> = { F: 'Facile', M: 'Moyen', D: 'Difficile' };
const CODE = '${code}';

export const DAYS = Array.from({ length: CODE.length / 2 }, (_, i) => ({
  n: i + 1,
  id: i,
  date: new Date(Date.parse(START) + i * 864e5).toISOString().slice(0, 10),
  t: THEMES[Number(CODE[i * 2])],
  d: DIFFS[CODE[i * 2 + 1]],
}));
`);
console.log(`${rows.length} jours écrits dans days.ts (du ${start})`);
