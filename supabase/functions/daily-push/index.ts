// Envoie la notification de la question du jour.
// - Appelée toutes les heures par la base (pg_cron) avec le secret « cron_secret » :
//   à 8 h (heure de Paris) pour tout le monde, à 20 h seulement à ceux qui n'ont pas répondu.
// - Appelée par le bouton « Notification de test » de l'appli : seulement les téléphones en mode test.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { DAYS } from './days.ts';

const APP_URL = 'https://saikasouls.github.io/chemin-du-serpent/';
const MORNING_H = 8;
const EVENING_H = 20;

const MORNING = [
  'Réponds à la question du jour, guerrier !',
  "Ta question du jour t'attend sur le chemin du Serpent.",
  'Un nouveau défi est apparu ! Montre ta puissance.',
  'Concentre ton ki : la question du jour est là.',
  "Le chemin du Serpent s'allonge d'une boule aujourd'hui.",
  'Debout, guerrier ! Le Kaïo du Nord attend ta réponse.',
  "Une nouvelle boule s'est allumée sur le chemin !",
  'Ton niveau de puissance va-t-il encore grimper ?',
  'Entraînement du jour : une question, une seule chance.',
  'Pas de haricot magique pour celle-là : réfléchis bien !',
  "Les nuages s'écartent : la question du jour est prête.",
  'Un vrai Saiyan ne recule jamais devant une question.',
  'Question du jour arrivée plus vite qu\'une téléportation !',
  "Prêt à dépasser tes limites aujourd'hui ?",
  'Le dragon a parlé : nouvelle question disponible !',
  'Charge ton Kamehameha… et réponds à la question du jour !',
  "Une question t'attend au bout du chemin. En route !",
  'Ton entraînement quotidien commence maintenant, guerrier.',
  'Même Vegeta ferait une pause pour cette question.',
  'Nouvelle épreuve sur le chemin du Serpent !',
];
const EVENING = [
  "Le soleil se couche… ta question du jour t'attend encore.",
  "Il est encore temps, guerrier : tu n'as pas répondu aujourd'hui.",
  "Le Kaïo du Nord s'impatiente : pas encore de réponse !",
  "Ne laisse pas filer la journée : une question t'attend.",
  'Dernier appel avant la nuit : la question du jour est toujours là.',
  "Un guerrier finit toujours son entraînement. La question t'attend !",
  'Ta boule du jour brille encore sur le chemin du Serpent…',
];

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

function parisNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour) };
}

function message(day: (typeof DAYS)[number], slot: 'morning' | 'evening', test: boolean) {
  let title: string;
  let body = `Question ${day.n} · ${day.t} · ${day.d}`;
  if (slot === 'morning' && day.n === 1) {
    title = 'Joyeux anniversaire, guerrier !';
    body = "Le chemin du Serpent s'ouvre aujourd'hui : ta première question t'attend.";
  } else if (slot === 'morning' && day.n === DAYS.length) {
    title = 'Joyeux anniversaire, guerrier !';
    body = `Dernière question du chemin du Serpent : un an de questions, bravo ! (Question ${day.n})`;
  } else {
    const list = slot === 'morning' ? MORNING : EVENING;
    title = test ? list[Math.floor(Math.random() * list.length)] : list[(day.n - 1) % list.length];
  }
  return { title, body, url: APP_URL, tag: 'question-du-jour' };
}

const sb = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
  { auth: { persistSession: false } },
);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: CORS });
  if (req.method !== 'POST') return json({ error: 'POST seulement' }, 405);
  let input: { slot?: string; test?: boolean; wish?: number } = {};
  try { input = await req.json(); } catch { /* corps vide */ }

  const { data: secrets, error } = await sb.rpc('push_secrets');
  if (error || !secrets?.vapid_private) return json({ error: 'clés introuvables' }, 500);
  webpush.setVapidDetails(APP_URL, secrets.vapid_public, secrets.vapid_private);

  // Vœu fait à Shenron : Saika (téléphones en mode test) le reçoit, une seule fois par vœu.
  if (typeof input.wish === 'number') {
    const { data: w } = await sb.from('dragon').select('id, player, wish')
      .eq('id', input.wish).eq('kind', 'summon').is('notified_at', null).maybeSingle();
    if (!w) return json({ skipped: 'vœu introuvable ou déjà envoyé' });
    await sb.from('dragon').update({ notified_at: new Date().toISOString() }).eq('id', w.id);
    const { data: subs } = await sb.from('push_subs').select('*').eq('player', 'test');
    const wish = w.wish.length > 160 ? `${w.wish.slice(0, 157)}…` : w.wish;
    const payload = JSON.stringify({
      title: w.player === 'lui' ? 'Shenron a été invoqué !' : 'Shenron a été invoqué (test) !',
      body: `Son vœu : « ${wish} »`,
      url: APP_URL,
      tag: `voeu-${w.id}`,
    });
    return json({ wish: w.id, sent: await sendAll(subs ?? [], payload) });
  }

  const now = parisNow();
  const fromCron = req.headers.get('x-cron-secret') === secrets.cron_secret;
  let slot: 'morning' | 'evening' | null;
  let players: string[];
  const test = !fromCron && input.test === true;

  if (fromCron) {
    slot = input.slot === 'morning' || input.slot === 'evening' ? input.slot
      : now.hour === MORNING_H ? 'morning' : now.hour === EVENING_H ? 'evening' : null;
    if (!slot) return json({ skipped: 'pas l\'heure', now });
    players = ['lui', 'test'];
  } else if (test) {
    slot = input.slot === 'evening' ? 'evening' : 'morning';
    players = ['test'];
  } else {
    return json({ error: 'interdit' }, 403);
  }

  // Question du jour ; en test avant le 31 décembre, on prend un exemple.
  const day = DAYS.find((d) => d.date === now.date)
    ?? (test ? DAYS[Math.min(DAYS.length - 1, Math.max(0, DAYS.findIndex((d) => d.date > now.date)))] : null);
  if (!day) return json({ skipped: 'pas de question aujourd\'hui', now });

  const { data: subs } = await sb.from('push_subs').select('*').in('player', players);
  let answered = new Set<string>();
  if (slot === 'evening' && !test) {
    const { data } = await sb.from('answers').select('player').eq('question_id', day.id);
    answered = new Set((data ?? []).map((r: { player: string }) => r.player));
  }

  const payload = JSON.stringify(message(day, slot, test));
  const results = await sendAll((subs ?? []).filter((s) => !answered.has(s.player)), payload, 'question-du-jour');
  return json({ now, slot, question: day.n, skippedAnswered: [...answered], sent: results });
});

type Sub = { endpoint: string; player: string; p256dh: string; auth: string };
function sendAll(subs: Sub[], payload: string, topic?: string) {
  return Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        payload,
        { TTL: 6 * 3600, urgency: 'normal', ...(topic ? { topic } : {}) },
      );
      await sb.from('push_subs').update({ last_sent: new Date().toISOString() }).eq('endpoint', s.endpoint);
      return { player: s.player, ok: true };
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode;
      // Abonnement expiré ou retiré du téléphone : on l'oublie.
      if (status === 404 || status === 410) await sb.from('push_subs').delete().eq('endpoint', s.endpoint);
      return { player: s.player, ok: false, status };
    }
  }));
}
