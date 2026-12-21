(() => {
  'use strict';

  const CFG = window.DBZ_CONFIG;
  const Q = decodeData(window.DBZ_DATA);
  const $ = (sel, root = document) => root.querySelector(sel);

  const THEMES = {
    'Dragon Ball': '#F08A1C',
    'Dragon Ball Z': '#2059C7',
    'Super et Daima': '#8A3FD1',
    'GT / films et jeux': '#D2322B',
    'Coulisses et lore': '#13917A',
    'Neko Majin': '#E0508F',
  };
  const DIFFS = { Facile: 1, Moyen: 2, Difficile: 3 };

  // ---------- Joueur : « lui » par défaut, « test » avec ?joueur=test ----------
  const url = new URL(location.href);
  const asked = url.searchParams.get('joueur');
  if (asked === 'test' || asked === 'lui') {
    localStorage.setItem('dbz_player', asked);
    url.searchParams.delete('joueur');
    // Un téléphone qui passe en test n'est pas le sien : on oublie ce qu'il y avait gardé pour lui.
    if (asked === 'test') ['dbz_answers_lui', 'dbz_pending_lui', 'dbz_welcomed_lui', 'dbz_form_lui', 'dbz_dragon_lui', 'dbz_intro_power_lui', 'dbz_intro_dragon_lui'].forEach((k) => localStorage.removeItem(k));
  }
  const PLAYER = localStorage.getItem('dbz_player') || 'lui';
  const TEST = PLAYER === 'test';
  // En test, ?jour=2027-01-05 fait comme si on était ce jour-là (pour vérifier le mode 'date').
  const fakeDay = url.searchParams.get('jour');
  if (fakeDay && /^\d{4}-\d{2}-\d{2}$/.test(fakeDay)) sessionStorage.setItem('dbz_fake_day', fakeDay);
  else if (fakeDay) sessionStorage.removeItem('dbz_fake_day'); // ?jour=non arrête la simulation
  url.searchParams.delete('jour');
  // En test, l'adresse garde ?joueur=test et le manifeste de test est utilisé : sur iPhone, l'appli
  // ajoutée à l'écran d'accueil a sa propre mémoire, elle doit donc rouvrir elle aussi en mode test.
  if (TEST) {
    url.searchParams.set('joueur', 'test');
    document.querySelector('link[rel="manifest"]').href = 'manifest-test.webmanifest';
  }
  history.replaceState(null, '', url);
  const FORCE_DATE = TEST ? sessionStorage.getItem('dbz_fake_day') : null;
  const MODE = TEST ? (FORCE_DATE ? 'date' : 'suite') : CFG.UNLOCK_MODE;

  const KEY_ANS = `dbz_answers_${PLAYER}`;
  const KEY_PENDING = `dbz_pending_${PLAYER}`;
  const KEY_WELCOME = `dbz_welcomed_${PLAYER}`;

  const S = {
    answers: readJSON(KEY_ANS, {}),
    pending: readJSON(KEY_PENDING, []),
    view: 'path',
    filters: { theme: 'all', result: 'all', diff: 'all' },
    sort: 'recent',
  };

  // ---------- Utilitaires ----------
  function decodeData(b64) {
    const key = 'kamehameha';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i) ^ key.charCodeAt(i % key.length);
    return JSON.parse(new TextDecoder().decode(bytes));
  }
  // Texte affiché : espace insécable avant ? ! : ; » et après «, pour ne jamais les laisser seuls en début de ligne.
  function txt(s) {
    return esc(s).replace(/ ([?!:;»])/g, '\u00A0$1').replace(/« /g, '«\u00A0');
  }
  function readJSON(k, fallback) {
    try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; }
  }
  function save() {
    localStorage.setItem(KEY_ANS, JSON.stringify(S.answers));
    localStorage.setItem(KEY_PENDING, JSON.stringify(S.pending));
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function today() {
    if (FORCE_DATE) return FORCE_DATE;
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function frDate(iso, withYear = false) {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(withYear ? { year: 'numeric' } : {}) });
  }
  function seeded(seed) {
    return () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function choicesOf(q) {
    const list = [q.a, ...q.w];
    const rnd = seeded(q.id * 9973 + 17);
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function chip(theme) { return `<span class="chip" style="--c:${THEMES[theme] || '#777'}">${esc(theme)}</span>`; }
  function diffDots(d) {
    const n = DIFFS[d] || 1;
    return `<span class="diff" aria-label="Difficulté : ${esc(d)}">${[1, 2, 3].map((k) => `<i class="${k <= n ? 'on' : ''}"></i>`).join('')} ${esc(d)}</span>`;
  }
  let toastTimer;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2800);
  }
  function hostOf(link) { try { return new URL(link).hostname.replace(/^www\./, ''); } catch { return 'source'; } }

  // ---------- Déblocage ----------
  const isDone = (q) => Boolean(S.answers[q.id]);
  function firstUnanswered() { return Q.findIndex((q) => !isDone(q)); }
  function stateOf(i) {
    const q = Q[i];
    if (isDone(q)) return S.answers[q.id].ok ? 'ok' : 'ko';
    if (MODE === 'suite') return i === firstUnanswered() ? 'open' : 'locked';
    return q.date <= today() ? 'open' : 'locked';
  }
  function currentIndex() {
    if (MODE === 'suite') return firstUnanswered();
    const t = today();
    const todayIdx = Q.findIndex((q) => q.date === t && !isDone(q));
    if (todayIdx >= 0) return todayIdx;
    const open = Q.findIndex((q, i) => stateOf(i) === 'open');
    if (open >= 0) return open;
    return Q.findIndex((q) => !isDone(q)); // prochaine à venir
  }
  function untilUnlock(q) {
    const [y, m, d] = q.date.split('-').map(Number);
    const ms = new Date(y, m - 1, d).getTime() - Date.now();
    if (FORCE_DATE || ms <= 0) return `Le ${frDate(q.date)}`;
    const h = Math.floor(ms / 3600000);
    const min = Math.floor((ms % 3600000) / 60000);
    if (h >= 48) return `Le ${frDate(q.date)}`;
    return h > 0 ? `Dans ${h} h ${String(min).padStart(2, '0')}` : `Dans ${min} min`;
  }

  // ---------- Score ----------
  function renderScore(bump) {
    const done = Q.filter(isDone);
    const ok = done.filter((q) => S.answers[q.id].ok).length;
    $('#scoreText').textContent = `${ok} / ${done.length}`;
    if (typeof updatePowerDot === 'function' && S.dragon) updatePowerDot();
    if (bump) {
      const el = $('.score');
      el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump');
    }
  }

  // ---------- Le chemin du Serpent ----------
  const DY = 124;
  const TOP = 260;
  const BODY = 50; // largeur du corps du serpent
  let layout = null;

  function buildLayout() {
    const W = Math.min(document.documentElement.clientWidth, 520);
    const amp = Math.min(W * 0.27, 130);
    const pts = Q.map((q, i) => ({ x: W / 2 + amp * Math.sin(i * 0.78), y: TOP + i * DY }));
    const last = pts[pts.length - 1];
    const start = { x: W / 2, y: 160 };
    const head = { x: W / 2, y: last.y + 165 };
    const H = head.y + 340;
    return { W, H, pts, start, head };
  }

  const fmt = (p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;

  // Courbe douce qui passe par tous les points (Catmull-Rom → Bézier).
  function curve(points) {
    const segs = [];
    for (let i = 0; i < points.length - 1; i++) {
      const p0 = points[i - 1] || points[i];
      const p1 = points[i];
      const p2 = points[i + 1];
      const p3 = points[i + 2] || p2;
      segs.push([p1,
        { x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 },
        { x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 },
        p2]);
    }
    const d = `M${fmt(points[0])}` + segs.map(([, c1, c2, p2]) => ` C${fmt(c1)} ${fmt(c2)} ${fmt(p2)}`).join('');
    return { d, segs };
  }

  // Point et direction sur un morceau de courbe.
  function along([a, b, c, e], t) {
    const u = 1 - t;
    const x = u * u * u * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t * t * t * e.x;
    const y = u * u * u * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t * t * t * e.y;
    const dx = 3 * u * u * (b.x - a.x) + 6 * u * t * (c.x - b.x) + 3 * t * t * (e.x - c.x);
    const dy = 3 * u * u * (b.y - a.y) + 6 * u * t * (c.y - b.y) + 3 * t * t * (e.y - c.y);
    const l = Math.hypot(dx, dy) || 1;
    return { x, y, tx: dx / l, ty: dy / l };
  }

  // Nageoires pointues des deux côtés du corps, couchées vers la queue.
  function fins(segs) {
    const h = BODY / 2 + 1;
    let d = '';
    segs.forEach((s, k) => {
      if (k === 0) return;
      for (let t = 0.1; t < 1; t += 0.2) for (const side of [1, -1]) {
        const p = along(s, t);
        const nx = -p.ty * side;
        const ny = p.tx * side;
        const a = { x: p.x + nx * h - p.tx * 9, y: p.y + ny * h - p.ty * 9 };
        const b = { x: p.x + nx * h + p.tx * 9, y: p.y + ny * h + p.ty * 9 };
        const tip = { x: p.x + nx * (h + 16) - p.tx * 13, y: p.y + ny * (h + 16) - p.ty * 13 };
        d += `M${fmt(a)}L${fmt(tip)}L${fmt(b)}Z`;
      }
    });
    return `<path d="${d}" fill="#4C7CC2" stroke="#1F3F73" stroke-width="3" stroke-linejoin="round"/>`;
  }

  function puff(x, y, s) {
    return `<g transform="translate(${x.toFixed(0)},${y.toFixed(0)}) scale(${s.toFixed(2)})">
      <ellipse cx="0" cy="16" rx="70" ry="20" fill="#E2680A"/>
      <circle cx="-40" cy="4" r="24" fill="#FFA626"/><circle cx="-6" cy="-10" r="34" fill="#FFA626"/>
      <circle cx="32" cy="2" r="26" fill="#FFA626"/><ellipse cx="0" cy="12" rx="66" ry="16" fill="#FFA626"/>
      <circle cx="-14" cy="-20" r="20" fill="#FFC448"/><circle cx="24" cy="-6" r="13" fill="#FFC448"/><circle cx="-44" cy="-4" r="12" fill="#FFC448"/>
      <circle cx="-20" cy="-26" r="9" fill="#FFE287"/>
    </g>`;
  }

  function palace(x, y) {
    const wall = 'fill="#FFF3E2" stroke="var(--ink)" stroke-width="3"';
    const roof = 'fill="#E5433B" stroke="var(--ink)" stroke-width="3" stroke-linejoin="round"';
    return `<g transform="translate(${x},${y})">
      <ellipse cx="0" cy="6" rx="116" ry="16" fill="#C9560A" opacity=".55"/>
      <rect x="-94" y="-34" width="34" height="34" ${wall}/><rect x="60" y="-34" width="34" height="34" ${wall}/>
      <path d="M-102,-32 L-52,-32 L-64,-50 L-90,-50 Z" ${roof}/><path d="M52,-32 L102,-32 L90,-50 L64,-50 Z" ${roof}/>
      <rect x="-64" y="-46" width="128" height="46" ${wall}/>
      <g fill="#7A1E14"><rect x="-52" y="-34" width="10" height="13" rx="2"/><rect x="-32" y="-34" width="10" height="13" rx="2"/>
        <rect x="22" y="-34" width="10" height="13" rx="2"/><rect x="42" y="-34" width="10" height="13" rx="2"/></g>
      <path d="M-13,0 V-20 A13,13 0 0 1 13,-20 V0 Z" fill="#7A1E14"/>
      <path d="M-82,-42 L82,-42 L64,-62 L-64,-62 Z" ${roof}/>
      <rect x="-36" y="-84" width="72" height="24" ${wall}/>
      <path d="M-50,-80 L50,-80 L34,-98 L-34,-98 Z" ${roof}/>
      <rect x="-14" y="-112" width="28" height="16" ${wall}/>
      <path d="M-26,-108 L26,-108 L0,-130 Z" ${roof}/>
      <circle cx="0" cy="-133" r="5" fill="#FFD54F" stroke="var(--ink)" stroke-width="3"/>
    </g>`;
  }

  function snakeHead(x, y) {
    const edge = 'stroke="#1F3F73" stroke-width="5" stroke-linejoin="round"';
    return `<g transform="translate(${x},${y})">
      <path d="M-28,-34 Q-50,-76 -24,-100 Q-32,-66 -10,-44 Z M28,-34 Q50,-76 24,-100 Q32,-66 10,-44 Z" fill="#FFE9A8" ${edge}/>
      <path d="M-54,-8 L-92,-30 L-72,8 Z M54,-8 L92,-30 L72,8 Z" fill="#4C7CC2" ${edge}/>
      <path d="M-36,46 Q-82,48 -100,92 M36,46 Q82,48 100,92" fill="none" stroke="#FFF3D6" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="0" cy="0" rx="58" ry="50" fill="url(#scales)" stroke="#1F3F73" stroke-width="6"/>
      <ellipse cx="0" cy="-12" rx="38" ry="22" fill="#D6EBFF" opacity=".35"/>
      <ellipse cx="0" cy="44" rx="40" ry="30" fill="#8FBBEE" stroke="#1F3F73" stroke-width="6"/>
      <path d="M-48,-18 Q-30,-34 -8,-20 M48,-18 Q30,-34 8,-20" fill="none" stroke="#1F3F73" stroke-width="7" stroke-linecap="round"/>
      <ellipse cx="-26" cy="-3" rx="12" ry="14" fill="#FFD54F" stroke="#1F3F73" stroke-width="4"/>
      <ellipse cx="26" cy="-3" rx="12" ry="14" fill="#FFD54F" stroke="#1F3F73" stroke-width="4"/>
      <ellipse cx="-25" cy="-1" rx="3.5" ry="9" fill="var(--ink)"/><ellipse cx="25" cy="-1" rx="3.5" ry="9" fill="var(--ink)"/>
      <ellipse cx="-11" cy="56" rx="4" ry="6" fill="#1F3F73"/><ellipse cx="11" cy="56" rx="4" ry="6" fill="#1F3F73"/>
    </g>`;
  }

  function planet(x, y) {
    return `<g transform="translate(${x},${y})">
      <ellipse cx="0" cy="74" rx="96" ry="16" fill="#C9560A" opacity=".55"/>
      <circle cx="0" cy="0" r="66" fill="#56B947" stroke="var(--ink)" stroke-width="5"/>
      <path d="M-66,0 A66,66 0 0 0 66,0 A66,40 0 0 1 -66,0Z" fill="#3C8F33"/>
      <circle cx="-22" cy="-26" r="14" fill="#9BE07F" opacity=".7"/>
      <rect x="-14" y="-92" width="34" height="28" rx="4" fill="#FFF3D6" stroke="var(--ink)" stroke-width="4"/>
      <path d="M-22,-90 Q3,-120 28,-90 Z" fill="#E5433B" stroke="var(--ink)" stroke-width="4" stroke-linejoin="round"/>
      <rect x="-2" y="-80" width="10" height="16" fill="#6B3A10"/>
      <rect x="34" y="-92" width="6" height="26" fill="#6B3A10"/>
      <circle cx="37" cy="-100" r="16" fill="#2F9E44" stroke="var(--ink)" stroke-width="4"/>
    </g>`;
  }

  function renderPath(scrollToCurrent) {
    layout = buildLayout();
    const { W, H, pts, start, head } = layout;
    const road = $('#road');
    road.style.height = `${H}px`;

    const { d, segs } = curve([start, ...pts, { x: head.x, y: head.y - 30 }]);
    const rnd = seeded(42);

    // Gros nuages du milieu, sur les bords : ils défilent à 60 % de la vitesse du serpent (voir parallax),
    // donc on les répartit sur 60 % de la hauteur, un peu plus serrés.
    let back = '';
    const backEnd = H * BACK_SPEED + window.innerHeight;
    for (let y = 200; y < backEnd; y += 150) {
      const side = rnd() > 0.5 ? 1 : -1;
      back += puff(W / 2 + side * (W * 0.42 + rnd() * 30), y + rnd() * 70, 0.6 + rnd() * 0.5);
    }
    // Petits nuages qui passent devant le serpent, pour la profondeur.
    let front = '';
    segs.forEach((s, k) => {
      if (k % 3 !== 2 || k > segs.length - 3) return;
      const p = along(s, 0.5);
      const side = rnd() > 0.5 ? 1 : -1;
      const off = BODY / 2 + 16;
      front += puff(p.x - p.ty * side * off, p.y + p.tx * side * off + 8, 0.36 + rnd() * 0.14);
    });

    const svg = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">
      <defs>
        <pattern id="scales" width="22" height="16" patternUnits="userSpaceOnUse">
          <rect width="22" height="16" fill="#6C9EDC"/>
          <path d="M0,8 A11,11 0 0 0 22,8 M-11,0 A11,11 0 0 0 11,0 M11,0 A11,11 0 0 0 33,0 M-11,16 A11,11 0 0 0 11,16 M11,16 A11,11 0 0 0 33,16"
            fill="none" stroke="#3D6BAD" stroke-width="1.6" opacity=".8"/>
        </pattern>
      </defs>
      <path d="${d}" fill="none" stroke="rgba(170,60,0,.45)" stroke-width="${BODY + 16}" stroke-linecap="round" transform="translate(8,18)"/>
      ${fins(segs)}
      <path d="${d}" fill="none" stroke="#1F3F73" stroke-width="${BODY + 7}" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="url(#scales)" stroke-width="${BODY}" stroke-linecap="round"/>
      <path d="${d}" fill="none" stroke="#2F5B98" stroke-width="${BODY}" stroke-dasharray="3 25" opacity=".5"/>
      <path d="${d}" fill="none" stroke="#D6EBFF" stroke-width="11" stroke-linecap="round" opacity=".45"/>
      ${front}
      ${palace(start.x, start.y + 6)}
      ${snakeHead(head.x, head.y)}
      ${planet(head.x, head.y + 200)}
    </svg>`;

    const cur = currentIndex();
    const nodes = Q.map((q, i) => {
      const st = stateOf(i);
      const isCur = i === cur && !isDone(q);
      let bubble = '';
      if (isCur && st === 'open') {
        const label = MODE === 'suite' ? 'À toi !' : q.date === today() ? 'Question du jour' : 'À rattraper';
        bubble = `<span class="bubble">${label}</span>`;
      } else if (isCur && st === 'locked') {
        bubble = `<span class="bubble is-wait" data-wait="${i}">${untilUnlock(q)}</span>`;
      }
      const badge = st === 'ok'
        ? '<span class="badge"><svg viewBox="0 0 16 16"><path d="M3 8.5l3.2 3L13 4.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></span>'
        : st === 'ko'
          ? '<span class="badge"><svg viewBox="0 0 16 16"><path d="M4 4l8 8M12 4l-8 8" stroke="#fff" stroke-width="3" stroke-linecap="round"/></svg></span>'
          : st === 'locked' && !isCur
            ? '<span class="badge"><svg viewBox="0 0 16 16"><rect x="3" y="7" width="10" height="7" rx="1.5" fill="#E6E0F5"/><path d="M5.2 7V5.4a2.8 2.8 0 015.6 0V7" fill="none" stroke="#E6E0F5" stroke-width="2"/></svg></span>'
            : '';
      const stateLabel = { ok: 'bonne réponse', ko: 'mauvaise réponse', open: 'à jouer', locked: 'verrouillée' }[st];
      return `<button type="button" class="node is-${st}${isCur ? ' is-current' : ''}" data-i="${i}"
        style="left:${pts[i].x}px;top:${pts[i].y}px" aria-label="Question ${i + 1}, ${stateLabel}">
        <span class="ball"><span class="star"></span><span class="num">${i + 1}</span></span>${badge}${bubble}</button>`;
    }).join('');

    const labels = `<span class="road-label" style="left:${head.x}px;top:${head.y + 285}px">Arrivée</span>`;

    const backSvg = `<svg class="road-back" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" aria-hidden="true">${back}</svg>`;
    road.innerHTML = backSvg + svg + labels + nodes;
    parallax();

    if (scrollToCurrent) {
      const target = pts[Math.max(0, cur)] || pts[0];
      const y = target.y + $('#pathView').offsetTop - window.innerHeight * 0.45;
      window.scrollTo({ top: Math.max(0, y), behavior: scrollToCurrent === 'smooth' ? 'smooth' : 'auto' });
    }
  }

  // ---------- Profondeur du fond ----------
  // Loin : la mer de nuages, fixe ; deux copies grossissent vers l'horizon en boucle, en fondu,
  // pour donner l'impression d'avancer. Milieu : les gros nuages, plus lents que le serpent.
  const BACK_SPEED = 0.6;
  const CYCLE = 1400; // pixels de défilement pour une boucle d'avancée
  const ZOOM = 0.3;
  const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bgLayers = [...document.querySelectorAll('.path-bg i')];
  function parallax() {
    if (S.view !== 'path') return;
    const y = window.scrollY;
    const back = $('.road-back');
    if (back) back.style.transform = `translate3d(0, ${(y * (1 - BACK_SPEED)).toFixed(1)}px, 0)`;
    if (CALM) return;
    [0, 0.5].forEach((offset, k) => {
      const ph = ((y / CYCLE + offset) % 1 + 1) % 1;
      const el = bgLayers[k + 1];
      el.style.transform = `scale(${(1 + ZOOM * ph).toFixed(4)})`;
      el.style.opacity = Math.sin(Math.PI * ph).toFixed(3);
    });
  }
  let parallaxQueued = false;
  window.addEventListener('scroll', () => {
    if (parallaxQueued) return;
    parallaxQueued = true;
    requestAnimationFrame(() => { parallaxQueued = false; parallax(); });
  }, { passive: true });

  $('#road').addEventListener('click', (e) => {
    const btn = e.target.closest('.node');
    if (!btn) return;
    const i = Number(btn.dataset.i);
    const st = stateOf(i);
    if (st === 'locked') {
      SFX('locked');
      if (MODE === 'suite') toast(`Réponds d'abord à la question ${firstUnanswered() + 1}.`);
      else toast(`Cette question se débloque le ${frDate(Q[i].date)}.`);
      return;
    }
    SFX('open');
    openQuestion(i);
  });

  // ---------- Écran question ----------
  let lastScroll = 0;

  function openQuestion(i) {
    const q = Q[i];
    const done = S.answers[q.id];
    lastScroll = window.scrollY;
    const quiz = $('#quiz');
    quiz.hidden = false;
    document.body.style.overflow = 'hidden';
    quiz.scrollTop = 0;

    quiz.innerHTML = `<div class="quiz-inner">
      <div class="quiz-top">
        <button type="button" class="back" data-close><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>${S.view === 'history' ? 'Historique' : 'Chemin'}</button>
        <span class="qnum">Question ${i + 1}</span>
      </div>
      <article class="panel q-panel">
        <div class="meta">${chip(q.t)}${diffDots(q.d)}</div>
        <h2 class="q-text" id="qText">${txt(q.q)}</h2>
      </article>
      ${done ? '' : `<div class="think" id="think">
        <p>Prends le temps d'y réfléchir. Tu as une idée ?</p>
        <button type="button" class="btn btn-primary" id="reveal">Voir les réponses</button>
      </div>`}
      <div class="answers" id="answers"></div>
      <div class="verdict" id="verdict"></div>
      <div id="after"></div>
    </div>`;

    quiz.querySelector('[data-close]').addEventListener('click', closeQuestion);
    if (done) {
      showAnswers(q, done.chosen, true);
    } else {
      $('#reveal').addEventListener('click', () => {
        $('#think').remove();
        SFX('reveal');
        showAnswers(q, null, false);
      });
    }
  }

  function showAnswers(q, chosen, review) {
    const box = $('#answers');
    const letters = ['A', 'B', 'C', 'D'];
    box.innerHTML = choicesOf(q).map((c, k) =>
      `<button type="button" class="answer" data-c="${esc(c)}" style="animation-delay:${review ? 0 : k * 110}ms">
        <span class="letter">${letters[k]}</span><span>${txt(c)}</span></button>`).join('');
    if (review) {
      markAnswers(q, chosen);
      showVerdict(q, chosen, true);
      return;
    }
    box.addEventListener('click', (e) => {
      const btn = e.target.closest('.answer');
      if (!btn || btn.disabled) return;
      const choice = btn.dataset.c;
      const ok = choice === q.a;
      record(q, choice, ok);
      SFX(ok ? 'right' : 'wrong');
      markAnswers(q, choice);
      if (navigator.vibrate) navigator.vibrate(ok ? 40 : [60, 50, 60]);
      showVerdict(q, choice, false);
    });
  }

  function markAnswers(q, chosen) {
    $('#answers').querySelectorAll('.answer').forEach((b) => {
      b.disabled = true;
      b.style.animationDelay = '0ms';
      const c = b.dataset.c;
      if (c === q.a) b.classList.add('is-right');
      else if (c === chosen) b.classList.add('is-wrong');
      else b.classList.add('is-dim');
      if (c === chosen) b.insertAdjacentHTML('beforeend', '<span class="tag">Ton choix</span>');
    });
  }

  function showVerdict(q, chosen, review) {
    const ok = chosen === q.a;
    const v = $('#verdict');
    v.className = `verdict ${ok ? 'ok' : 'ko'}${review ? ' review' : ''}`;
    v.innerHTML = `${ok && !review ? '<div class="burst"></div>' : ''}
      <div class="verdict-text">${ok ? 'Bonne réponse !' : 'Raté !'}</div>
      ${ok ? `<div class="verdict-ki">+${pointsOf(q)} d'énergie</div>` : `<div class="verdict-sub">La bonne réponse était : <b>${txt(q.a)}</b></div>`}`;

    $('#after').innerHTML = `<article class="panel anecdote" style="animation-delay:${review ? 0 : 450}ms">
        <h3>Le savais-tu ?</h3>
        <p>${txt(q.n)}</p>
        ${/^https?:\/\//.test(q.s || '') ? `<a class="source" href="${esc(q.s)}" target="_blank" rel="noopener">
          <svg viewBox="0 0 16 16"><path d="M9 2h5v5M14 2L7 9M12 9.5V14H2V4h4.5" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
          Voir la source <small>${esc(hostOf(q.s))}</small></a>` : ''}
      </article>
      <button type="button" class="btn btn-primary" data-close style="margin-top:22px">${S.view === 'history' ? "Retour à l'historique" : 'Retour au chemin'}</button>`;
    $('#after [data-close]').addEventListener('click', closeQuestion);
    if (!review) setTimeout(() => $('#verdict').scrollIntoView({ behavior: 'smooth', block: 'start' }), 700);
  }

  function closeQuestion() {
    const quiz = $('#quiz');
    quiz.hidden = true;
    quiz.innerHTML = '';
    document.body.style.overflow = '';
    if (S.view === 'path') {
      renderPath(false);
      window.scrollTo(0, lastScroll);
      const cur = currentIndex();
      const node = $(`.node[data-i="${cur}"]`);
      if (node && justAnswered) {
        node.classList.add('pop');
        if (stateOf(cur) === 'open') setTimeout(() => SFX('unlock'), 250);
        const r = node.getBoundingClientRect();
        if (r.top < 80 || r.bottom > window.innerHeight - 90) {
          window.scrollTo({ top: window.scrollY + r.top - window.innerHeight * 0.45, behavior: 'smooth' });
        }
      }
    } else if (S.view === 'power') {
      renderPower();
    } else if (S.view === 'dragon') {
      renderDragon();
    } else {
      renderHistory();
    }
    if (justAnswered) setTimeout(checkForm, 500);
    justAnswered = false;
  }

  // ---------- Sauvegarde : téléphone + base en ligne ----------
  let justAnswered = false;

  function record(q, choice, ok) {
    const entry = { chosen: choice, ok, at: new Date().toISOString() };
    S.answers[q.id] = entry;
    S.pending.push({ question_id: q.id, chosen: choice, is_correct: ok, answered_at: entry.at });
    save();
    justAnswered = true;
    renderScore(true);
    flush();
  }

  const API = `${CFG.SUPABASE_URL}/rest/v1/answers`;
  const HEADERS = { apikey: CFG.SUPABASE_KEY, 'Content-Type': 'application/json' };
  let flushing = false;

  async function flush() {
    if (flushing || !S.pending.length) return;
    flushing = true;
    try {
      const batch = S.pending.slice();
      const res = await fetch(`${API}?on_conflict=player,question_id`, {
        method: 'POST',
        headers: { ...HEADERS, Prefer: 'return=minimal,resolution=ignore-duplicates' },
        body: JSON.stringify(batch.map((p) => ({ player: PLAYER, ...p }))),
      });
      if (res.ok) {
        S.pending = S.pending.slice(batch.length);
        save();
      }
    } catch { /* hors ligne : on réessaiera */ }
    flushing = false;
  }

  async function pull() {
    const startedAt = new Date().toISOString();
    try {
      const res = await fetch(`${API}?player=eq.${PLAYER}&select=question_id,chosen,is_correct,answered_at`, { headers: HEADERS });
      if (!res.ok) return false;
      const rows = await res.json();
      let changed = false;
      for (const r of rows) {
        const local = S.answers[r.question_id];
        if (!local || local.chosen !== r.chosen) {
          S.answers[r.question_id] = { chosen: r.chosen, ok: r.is_correct, at: r.answered_at };
          changed = true;
        }
      }
      // La base en ligne fait foi : une réponse effacée en ligne disparaît aussi du téléphone,
      // sauf si elle attend encore d'être envoyée.
      const online = new Set(rows.map((r) => r.question_id));
      for (const id of Object.keys(S.answers)) {
        const a = S.answers[id];
        if (!online.has(Number(id)) && a.at < startedAt && !S.pending.some((p) => p.question_id === Number(id))) {
          delete S.answers[id];
          changed = true;
        }
      }
      save();
      return changed;
    } catch { return false; }
  }

  // ---------- Historique ----------
  function renderHistory() {
    const view = $('#historyView');
    const done = Q.map((q, i) => ({ q, i, a: S.answers[q.id] })).filter((x) => x.a);
    const ok = done.filter((x) => x.a.ok).length;

    if (!done.length) {
      view.innerHTML = `<div class="empty">
        <p>Aucune question jouée pour l'instant. La première t'attend sur le chemin.</p>
        <button type="button" class="btn btn-primary" data-go="path">Aller au chemin</button></div>${notifRowHTML()}`;
      return;
    }

    const pct = Math.round((ok / done.length) * 100);
    const themeRows = Object.keys(THEMES).map((t) => {
      const list = done.filter((x) => x.q.t === t);
      if (!list.length) return '';
      const good = list.filter((x) => x.a.ok).length;
      return `<div class="theme-row" style="--c:${THEMES[t]}"><span>${esc(t)}</span><span>${good} / ${list.length}</span>
        <span class="bar"><i style="width:${(good / list.length) * 100}%"></i></span></div>`;
    }).join('');

    const f = S.filters;
    const fchip = (group, value, label, color) =>
      `<button type="button" class="fchip${f[group] === value ? ' is-on' : ''}" data-f="${group}" data-v="${esc(value)}"${color ? ` style="--c:${color}"` : ''}>${esc(label)}</button>`;

    let list = done.filter((x) =>
      (f.theme === 'all' || x.q.t === f.theme) &&
      (f.result === 'all' || (f.result === 'ok') === x.a.ok) &&
      (f.diff === 'all' || x.q.d === f.diff));
    list.sort(S.sort === 'recent' ? (a, b) => b.a.at.localeCompare(a.a.at) : (a, b) => a.i - b.i);

    const items = list.map(({ q, i, a }) => `<button type="button" class="panel h-item ${a.ok ? 'ok' : 'ko'}" data-i="${i}">
        <span class="h-num">${i + 1}</span>
        <span>
          <div class="h-q">${txt(q.q)}</div>
          <div class="h-a">${a.ok
            ? `<span class="good">${esc(q.a)}</span>`
            : `<span class="bad">${esc(a.chosen)}</span><br>Bonne réponse : <span class="good">${esc(q.a)}</span>`}</div>
          <div class="h-meta">${chip(q.t)}${diffDots(q.d)}<span class="h-date">${frDate(q.date, true)}</span></div>
        </span></button>`).join('');

    const filtersOn = f.theme !== 'all' || f.result !== 'all' || f.diff !== 'all';

    view.innerHTML = `
      <div class="h-head">
        <div class="h-big">${ok} <small>/ ${done.length}</small></div>
        <p>${pct} % de bonnes réponses, ${done.length} question${done.length > 1 ? 's' : ''} jouée${done.length > 1 ? 's' : ''} sur ${Q.length}.</p>
      </div>
      <div class="panel themes">${themeRows}</div>
      <div class="filters">
        <div class="filter-group"><span class="filter-label">Thème</span>
          <div class="chips">${fchip('theme', 'all', 'Tous')}${Object.keys(THEMES).map((t) => fchip('theme', t, t, THEMES[t])).join('')}</div></div>
        <div class="filter-group"><span class="filter-label">Résultat</span>
          <div class="seg">${fchip('result', 'all', 'Toutes')}${fchip('result', 'ok', 'Justes', '#2FBF55')}${fchip('result', 'ko', 'Fausses', '#E5433B')}</div></div>
        <div class="filter-group"><span class="filter-label">Difficulté</span>
          <div class="seg">${fchip('diff', 'all', 'Toutes')}${fchip('diff', 'Facile', 'Facile')}${fchip('diff', 'Moyen', 'Moyen')}${fchip('diff', 'Difficile', 'Difficile')}</div></div>
      </div>
      <div class="sort"><span>${list.length} question${list.length > 1 ? 's' : ''}</span>
        <button type="button" data-sort>${S.sort === 'recent' ? 'Trier par numéro' : 'Trier par date de réponse'}</button></div>
      <div class="h-list">${items || `<div class="empty"><p>Aucune question ne correspond à ces filtres.</p>
        ${filtersOn ? '<button type="button" class="btn btn-primary" data-clear>Effacer les filtres</button>' : ''}</div>`}</div>
      ${notifRowHTML()}`;
  }

  $('#historyView').addEventListener('click', (e) => {
    const t = e.target;
    const fb = t.closest('[data-f]');
    if (fb) { S.filters[fb.dataset.f] = fb.dataset.v; renderHistory(); return; }
    if (t.closest('[data-sort]')) { S.sort = S.sort === 'recent' ? 'num' : 'recent'; renderHistory(); return; }
    if (t.closest('[data-clear]')) { S.filters = { theme: 'all', result: 'all', diff: 'all' }; renderHistory(); return; }
    if (t.closest('[data-go]')) { switchView('path'); return; }
    const nb = t.closest('[data-notif]');
    if (nb) { if (nb.dataset.notif === 'on') enableNotif(); else disableNotif(); return; }
    const item = t.closest('.h-item');
    if (item) openQuestion(Number(item.dataset.i));
  });

  // ---------- Notifications ----------
  const SECURE = location.protocol === 'https:' || location.hostname === 'localhost';
  const PUSH_OK = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    && SECURE && !!CFG.PUSH_PUBLIC_KEY;
  const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const KEY_NOTIF_LATER = 'dbz_notif_later';
  let pushSub = null;     // abonnement de ce téléphone
  let pushKnown = false;  // on sait si ce téléphone est abonné

  function rpc(fn, body) {
    return fetch(`${CFG.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers: HEADERS, body: JSON.stringify(body) })
      .then((r) => { if (!r.ok) throw new Error(String(r.status)); });
  }
  function keyBytes(s) {
    const b = atob((s + '='.repeat((4 - (s.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
    return Uint8Array.from(b, (c) => c.charCodeAt(0));
  }
  function saveSub(sub) {
    const k = sub.toJSON().keys;
    return rpc('push_subscribe', { p_player: PLAYER, p_endpoint: sub.endpoint, p_p256dh: k.p256dh, p_auth: k.auth });
  }

  async function enableNotif() {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') {
      toast(perm === 'denied' ? 'Notifications bloquées : autorise-les dans les réglages du téléphone.' : 'Pas de souci, tu pourras les activer plus tard.');
      renderNotif();
      return;
    }
    try {
      const reg = await navigator.serviceWorker.ready;
      pushSub = (await reg.pushManager.getSubscription())
        || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(CFG.PUSH_PUBLIC_KEY) }));
      await saveSub(pushSub);
      SFX('unlock');
      toast(today() < Q[0].date ? "C'est noté ! Première notification le 31 décembre à 8 h." : "C'est noté ! Rendez-vous chaque jour à 8 h.");
    } catch {
      toast("Impossible d'activer les notifications pour l'instant. Réessaie avec du réseau.");
    }
    renderNotif();
  }

  async function disableNotif() {
    try {
      if (pushSub) {
        await rpc('push_unsubscribe', { p_endpoint: pushSub.endpoint });
        await pushSub.unsubscribe();
      }
      pushSub = null;
      toast('Notifications coupées.');
    } catch {
      toast('Pas de connexion : réessaie avec du réseau.');
    }
    renderNotif();
  }

  // Ligne « Notifications » en bas de l'historique.
  function notifRowHTML() {
    const bell = $('.notif-bell').outerHTML;
    if (!PUSH_OK) {
      if (!IOS) return '';
      return `<div class="panel notif-row">${bell}<p><b>Notifications</b>Sur iPhone, ajoute d'abord l'appli à l'écran d'accueil (bouton Partager, puis « Sur l'écran d'accueil »).</p></div>`;
    }
    if (!pushKnown) return '';
    if (Notification.permission === 'denied') {
      return `<div class="panel notif-row">${bell}<p><b>Notifications bloquées</b>Autorise-les dans les réglages du téléphone pour recevoir la question du jour.</p></div>`;
    }
    return pushSub
      ? `<div class="panel notif-row">${bell}<p><b>Notifications activées</b>Chaque jour à 8 h, et à 20 h si tu n'as pas répondu.</p><button type="button" data-notif="off">Couper</button></div>`
      : `<div class="panel notif-row">${bell}<p><b>Notifications coupées</b>Reçois la question du jour à 8 h.</p><button type="button" class="on" data-notif="on">Activer</button></div>`;
  }

  function renderNotif() {
    const show = PUSH_OK && pushKnown && !pushSub && Notification.permission === 'default'
      && !localStorage.getItem(KEY_NOTIF_LATER) && S.view === 'path' && $('#welcome').hidden;
    $('#notifCard').hidden = !show;
    if (S.view === 'history' && $('#quiz').hidden) renderHistory();
  }

  $('#notifOn').addEventListener('click', () => { SFX('tap'); enableNotif(); });
  $('#notifLater').addEventListener('click', () => {
    localStorage.setItem(KEY_NOTIF_LATER, '1');
    $('#notifCard').hidden = true;
    toast("Tu pourras les activer plus tard depuis l'historique.");
  });

  if (PUSH_OK) {
    navigator.serviceWorker.ready
      .then((reg) => reg.pushManager.getSubscription())
      .then((sub) => {
        pushSub = sub;
        pushKnown = true;
        if (sub) saveSub(sub).catch(() => {}); // on rappelle à la base que ce téléphone est abonné
        renderNotif();
      })
      .catch(() => {});
  }

  // ---------- Puissance : énergie, transformations et boules de Saika ----------
  const KEY_DRAGON = `dbz_dragon_${PLAYER}`;
  const KEY_FORM = `dbz_form_${PLAYER}`;
  const DRAGON_API = `${CFG.SUPABASE_URL}/rest/v1/dragon`;
  const FORMS = CFG.FORMS;
  const PRICE = CFG.BALL_PRICE;
  const QBYID = new Map(Q.map((q) => [q.id, q]));
  S.dragon = readJSON(KEY_DRAGON, []);
  let dragonBusy = false;

  function pointsOf(q) { return CFG.POINTS[q.d] || 1; }
  function energy() {
    let e = 0;
    for (const [id, a] of Object.entries(S.answers)) {
      const q = QBYID.get(Number(id));
      if (a.ok && q) e += pointsOf(q);
    }
    return e;
  }
  function formIndex(e) { return FORMS.reduce((k, f, i) => (e >= f.min ? i : k), 0); }
  function power() {
    const e = energy();
    const bought = S.dragon.filter((r) => r.kind === 'ball').length;
    const wishes = S.dragon.filter((r) => r.kind === 'summon');
    return { energy: e, wallet: e - bought * PRICE, inHand: bought - wishes.length * 7, wishes: wishes.slice().reverse() };
  }
  function saveDragon() { localStorage.setItem(KEY_DRAGON, JSON.stringify(S.dragon)); }

  async function pullDragon() {
    try {
      const res = await fetch(`${DRAGON_API}?player=eq.${PLAYER}&select=id,kind,wish,created_at,granted_at&order=id`, { headers: HEADERS });
      if (!res.ok) return;
      S.dragon = await res.json();
      saveDragon();
      updatePowerDot();
      if (S.view === 'dragon' && $('#shenron').hidden) renderDragon();
    } catch { /* hors ligne : on garde ce qu'on avait */ }
  }

  // Petit point sur l'onglet quand une boule peut être achetée ou Shenron invoqué.
  function updatePowerDot() {
    const p = power();
    $('#powerDot').hidden = !(p.inHand >= 7 || p.wallet >= PRICE);
  }

  // Boule de cristal dessinée à plat, avec n étoiles.
  const STARS = {
    1: [[50, 50]], 2: [[38, 42], [62, 58]], 3: [[50, 35], [36, 60], [64, 60]],
    4: [[37, 38], [62, 37], [41, 61], [65, 60]], 5: [[50, 30], [31, 45], [69, 45], [39, 67], [61, 67]],
    6: [[33, 39], [50, 37], [67, 39], [33, 61], [50, 63], [67, 61]],
    7: [[50, 27], [32, 39], [68, 39], [50, 50], [32, 62], [68, 62], [50, 73]],
  };
  let ballUid = 0;
  function star(x, y, R) {
    const pts = [];
    for (let k = 0; k < 10; k++) {
      const r = k % 2 ? R * 0.45 : R;
      const a = -Math.PI / 2 + (k * Math.PI) / 5;
      pts.push(`${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`);
    }
    return `<polygon points="${pts.join(' ')}"/>`;
  }
  function ballSVG(n) {
    const id = `bc${ballUid += 1}`;
    const R = n <= 2 ? 10.5 : n <= 4 ? 8.5 : 7;
    return `<svg viewBox="0 0 100 100" aria-hidden="true"><defs><clipPath id="${id}"><circle cx="50" cy="50" r="44"/></clipPath></defs>
      <circle cx="50" cy="50" r="49" fill="#FBD27A"/><g clip-path="url(#${id})"><circle cx="50" cy="50" r="44" fill="#F6AE3B"/>
      <path d="M60 10 C84 18 98 42 90 66 C82 88 56 98 30 90 C52 88 70 76 74 58 C78 40 72 24 60 10 Z" fill="#EF8A22"/>
      <path d="M12 62 C20 78 36 88 56 86 C40 82 28 74 22 58 Z" fill="#EF8A22"/>
      <ellipse cx="28" cy="27" rx="17" ry="10" transform="rotate(-38 28 27)" fill="#F6E3A1"/>
      <ellipse cx="70" cy="84" rx="11" ry="6" transform="rotate(-18 70 84)" fill="#F4EBB8"/></g>
      <g fill="#D0352B">${STARS[n].map(([x, y]) => star(x, y, R)).join('')}</g></svg>`;
  }

  // Bouton pour revoir la présentation de Saika, en haut des menus Transformation et Invocation.
  function introBtn(v) {
    return `<button type="button" class="intro-btn" data-intro="${v}"><img src="img/avatar-1.jpg" alt="" width="40" height="40">Revoir l'explication</button>`;
  }

  // Menu Transformation : la liste ne montre que les formes atteintes ; la prochaine, floue, attend au bout de la barre.
  function renderPower() {
    const p = power();
    const k = formIndex(p.energy);
    const f = FORMS[k];
    const next = FORMS[k + 1];
    const pct = next ? ((p.energy - f.min) / (next.min - f.min)) * 100 : 100;
    const shown = FORMS.slice(0, k + 1);
    $('#powerView').innerHTML = `
      ${introBtn('power')}
      <div class="pw-hero" style="--aura:${f.aura}">
        <div class="pw-avatar"><img src="img/lui-${k}.jpg" alt="Ton avatar en ${esc(f.name)}" width="400" height="400"></div>
        <h1 class="pw-form">${esc(f.name)}</h1>
        <div class="pw-meter">
          <div class="pw-energy"><b>${p.energy}</b> d'énergie</div>
          <div class="pw-track">
            <div class="pw-bar" role="progressbar" aria-valuemin="${f.min}" aria-valuemax="${next ? next.min : p.energy}" aria-valuenow="${p.energy}"><i style="width:${Math.max(3, pct)}%"></i></div>
            ${next ? `<span class="pw-next" style="--aura:${next.aura}" aria-label="Prochaine transformation : mystère"><img src="img/lui-${k + 1}.jpg" alt="" width="400" height="400"><b>?</b></span>` : ''}
          </div>
          <p>${next ? `Prochaine transformation dans <b>${next.min - p.energy}</b> d'énergie.` : 'Puissance maximale : tu es le plus fort de tous les univers !'}</p>
        </div>
        <p class="pw-rule">Chaque bonne réponse donne de l'énergie : 1 si facile, 2 si moyenne, 3 si difficile.</p>
      </div>
      <section class="panel pw-forms"><h2>Tes transformations</h2><div class="pw-grid">
        ${shown.map((x, i) => `<div class="pw-f is-on${i === k ? ' is-now' : ''}" style="--aura:${x.aura}">
          <span class="pw-f-img"><img src="img/lui-${i}.jpg" alt="" loading="lazy" width="400" height="400"></span>
          <span class="pw-f-name">${esc(x.name)}</span><small>${x.min ? `${x.min} d'énergie` : 'Au départ'}</small></div>`).join('')}
      </div></section>`;
  }

  // Menu Invocation : boules de cristal, Shenron et vœux.
  function renderDragon(fresh) {
    const p = power();
    const slots = [1, 2, 3, 4, 5, 6, 7].map((n) => (n <= p.inHand
      ? `<span class="pw-ball is-on${fresh === n ? ' is-new' : ''}" title="Boule à ${n} étoile${n > 1 ? 's' : ''}">${ballSVG(n)}</span>`
      : `<span class="pw-ball"><b>${n}</b></span>`)).join('');
    let action;
    if (p.inHand >= 7) {
      action = '<button type="button" class="btn btn-summon" id="summonBtn">Invoquer Shenron !</button>';
    } else if (p.wallet >= PRICE) {
      action = `<button type="button" class="btn btn-primary" id="buyBall">Acheter la boule à ${p.inHand + 1} étoile${p.inHand ? 's' : ''}<small>${PRICE} points</small></button>`;
    } else {
      action = `<p class="pw-wait">Encore <b>${PRICE - p.wallet}</b> point${PRICE - p.wallet > 1 ? 's' : ''} pour la prochaine boule.</p>`;
    }
    const wishes = p.wishes.length ? `<section class="panel pw-wishes"><h2>Tes vœux</h2><ul>${p.wishes.map((w) => `<li>
        <p>${txt(w.wish)}</p><small>${frDate(w.created_at.slice(0, 10), true)} · ${w.granted_at ? '<b class="ok">Exaucé !</b>' : 'Saika s\'en occupe…'}</small></li>`).join('')}</ul></section>` : '';

    $('#dragonView').innerHTML = `
      ${introBtn('dragon')}
      <div class="pw-hero">
        <div class="dg-ball">${ballSVG(Math.min(7, p.inHand + 1))}</div>
        <h1 class="pw-form">Invoque Shenron</h1>
        <p class="pw-rule">Échange tes points contre les boules de cristal. Réunis les 7 : Shenron exaucera un vœu.</p>
      </div>
      <section class="panel pw-shop">
        <div class="pw-wallet"><b>${p.wallet}</b> point${p.wallet > 1 ? 's' : ''} à dépenser</div>
        <div class="pw-balls">${slots}</div>
        ${action}
        <p class="pw-note">Dépenser des points ne fait pas baisser ton énergie.</p>
      </section>
      ${wishes}`;
  }

  $('#dragonView').addEventListener('click', (e) => {
    if (e.target.closest('#buyBall')) buyBall();
    else if (e.target.closest('#summonBtn')) openShenron();
  });

  async function buyBall() {
    const p = power();
    if (dragonBusy || p.wallet < PRICE || p.inHand >= 7) return;
    dragonBusy = true;
    try {
      const res = await fetch(DRAGON_API, {
        method: 'POST',
        headers: { ...HEADERS, Prefer: 'return=representation' },
        body: JSON.stringify({ player: PLAYER, kind: 'ball' }),
      });
      if (!res.ok) throw new Error();
      S.dragon.push(...(await res.json()));
      saveDragon();
      SFX('coin');
      if (navigator.vibrate) navigator.vibrate(30);
      renderDragon(p.inHand + 1);
      updatePowerDot();
    } catch {
      toast('Pas de connexion : la boutique a besoin de réseau.');
    }
    dragonBusy = false;
  }

  // ---------- Transformation : quand l'énergie franchit un palier ----------
  function checkForm() {
    const k = formIndex(energy());
    const raw = localStorage.getItem(KEY_FORM);
    // Première ouverture, ou rien de nouveau : on retient juste la forme actuelle.
    if (raw === null || k <= Number(raw)) { localStorage.setItem(KEY_FORM, String(k)); return; }
    const box = $('#powerUp');
    if (!$('#quiz').hidden || !$('#welcome').hidden || !box.hidden) return;
    // La forme n'est retenue qu'une fois l'écran fermé : s'il est interrompu, il reviendra.
    box.dataset.form = String(k);
    const f = FORMS[k];
    $('#puOld').src = `img/lui-${Number(raw)}.jpg`;
    $('#puNew').src = `img/lui-${k}.jpg`;
    $('#puName').textContent = f.name;
    const next = FORMS[k + 1];
    $('#puText').textContent = next
      ? `Ton énergie a dépassé ${f.min} ! Prochaine transformation à ${next.min}.`
      : 'Tu as atteint la forme ultime. Personne ne peut plus t\'arrêter !';
    box.style.setProperty('--aura', f.aura);
    box.hidden = false;
    box.classList.remove('go'); void box.offsetWidth; box.classList.add('go');
    SFX('power');
    if (navigator.vibrate) navigator.vibrate([40, 60, 40, 60, 200]);
  }
  $('#puOk').addEventListener('click', () => {
    localStorage.setItem(KEY_FORM, $('#powerUp').dataset.form);
    $('#powerUp').hidden = true;
    if (S.view === 'power') renderPower();
  });

  // ---------- Invocation de Shenron ----------
  function shenronSVG() {
    const edge = 'stroke="#123D1E" stroke-width="5" stroke-linejoin="round"';
    return `<svg class="sh-dragon" viewBox="0 0 360 560" aria-hidden="true">
      <defs><pattern id="scalesG" width="22" height="16" patternUnits="userSpaceOnUse"><rect width="22" height="16" fill="#4FAE4F"/>
        <path d="M0,8 A11,11 0 0 0 22,8 M-11,0 A11,11 0 0 0 11,0 M11,0 A11,11 0 0 0 33,0 M-11,16 A11,11 0 0 0 11,16 M11,16 A11,11 0 0 0 33,16" fill="none" stroke="#2C7A34" stroke-width="1.6"/></pattern></defs>
      <path d="M180,600 C30,540 40,430 170,410 C320,388 330,290 200,262 C90,240 96,190 180,150" fill="none" stroke="#123D1E" stroke-width="58" stroke-linecap="round"/>
      <path d="M180,600 C30,540 40,430 170,410 C320,388 330,290 200,262 C90,240 96,190 180,150" fill="none" stroke="url(#scalesG)" stroke-width="48" stroke-linecap="round"/>
      <path d="M180,600 C30,540 40,430 170,410 C320,388 330,290 200,262 C90,240 96,190 180,150" fill="none" stroke="#F2E6A8" stroke-width="14" stroke-linecap="round" stroke-dasharray="10 8" opacity=".85"/>
      <g transform="translate(180,120)">
        <path d="M-26,-34 Q-46,-84 -14,-108 Q-28,-70 -8,-44 Z M26,-34 Q46,-84 14,-108 Q28,-70 8,-44 Z" fill="#F7E7B0" ${edge}/>
        <path d="M-52,-6 L-96,-24 L-70,10 Z M52,-6 L96,-24 L70,10 Z" fill="#3B9443" ${edge}/>
        <path class="sh-whisker" d="M-30,48 Q-90,40 -130,90 Q-150,120 -120,150" fill="none" stroke="#F7E7B0" stroke-width="5" stroke-linecap="round"/>
        <path class="sh-whisker" d="M30,48 Q90,40 130,90 Q150,120 120,150" fill="none" stroke="#F7E7B0" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="0" cy="0" rx="58" ry="50" fill="url(#scalesG)" stroke="#123D1E" stroke-width="6"/>
        <ellipse cx="0" cy="46" rx="42" ry="30" fill="#7CC77A" stroke="#123D1E" stroke-width="6"/>
        <path d="M-50,-20 Q-30,-36 -6,-18 M50,-20 Q30,-36 6,-18" fill="none" stroke="#123D1E" stroke-width="7" stroke-linecap="round"/>
        <ellipse class="sh-eye" cx="-26" cy="-2" rx="12" ry="13" fill="#E5332B" stroke="#123D1E" stroke-width="4"/>
        <ellipse class="sh-eye" cx="26" cy="-2" rx="12" ry="13" fill="#E5332B" stroke="#123D1E" stroke-width="4"/>
        <ellipse cx="-25" cy="0" rx="3.5" ry="8" fill="#2A0A0A"/><ellipse cx="25" cy="0" rx="3.5" ry="8" fill="#2A0A0A"/>
        <ellipse cx="-12" cy="58" rx="4" ry="6" fill="#123D1E"/><ellipse cx="12" cy="58" rx="4" ry="6" fill="#123D1E"/>
        <path d="M-30,72 Q0,86 30,72" fill="none" stroke="#123D1E" stroke-width="5" stroke-linecap="round"/>
      </g>
    </svg>`;
  }

  function openShenron() {
    if (power().inHand < 7) return;
    const box = $('#shenron');
    box.innerHTML = `<div class="sh-sky" aria-hidden="true"></div>
      <div class="sh-balls" aria-hidden="true">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<span style="--i:${n - 1}">${ballSVG(n)}</span>`).join('')}</div>
      ${shenronSVG()}
      <div class="sh-talk">
        <p class="sh-line" id="shLine">Je suis Shenron, le dragon sacré. Énonce ton vœu&nbsp;: je le transmettrai à Saika&nbsp;!</p>
        <form id="shForm" class="sh-form">
          <label for="shWish" class="sr-only">Ton vœu</label>
          <textarea id="shWish" maxlength="500" rows="3" placeholder="Mon vœu, c'est…" required></textarea>
          <button type="submit" class="btn btn-summon">Faire mon vœu</button>
        </form>
        <button type="button" class="btn btn-ghost sh-later" id="shLater">Plus tard</button>
      </div>`;
    box.hidden = false;
    document.body.style.overflow = 'hidden';
    box.classList.remove('go', 'done'); void box.offsetWidth; box.classList.add('go');
    SFX('summon');
    if (navigator.vibrate) navigator.vibrate([200, 100, 400]);

    $('#shLater').addEventListener('click', closeShenron);
    $('#shForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const wish = $('#shWish').value.trim();
      if (!wish || dragonBusy) return;
      dragonBusy = true;
      const btn = $('#shForm button');
      btn.disabled = true;
      try {
        const res = await fetch(DRAGON_API, {
          method: 'POST',
          headers: { ...HEADERS, Prefer: 'return=representation' },
          body: JSON.stringify({ player: PLAYER, kind: 'summon', wish }),
        });
        if (!res.ok) throw new Error();
        const rows = await res.json();
        S.dragon.push(...rows);
        saveDragon();
        // Saika reçoit le vœu sur son téléphone.
        fetch(CFG.PUSH_FUNCTION_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ wish: rows[0].id }) }).catch(() => {});
        SFX('right');
        $('#shLine').innerHTML = 'Ton vœu a été transmis à Saika. Il sera exaucé&nbsp;! Adieu&nbsp;!';
        $('#shForm').remove();
        const later = $('#shLater');
        later.textContent = 'Merci, Shenron !';
        later.className = 'btn btn-primary';
        box.classList.add('done');
        updatePowerDot();
      } catch {
        btn.disabled = false;
        toast("Le vœu n'est pas parti : réessaie avec du réseau.");
      }
      dragonBusy = false;
    });
  }
  function closeShenron() {
    $('#shenron').hidden = true;
    $('#shenron').innerHTML = '';
    document.body.style.overflow = '';
    renderDragon();
  }

  // ---------- Navigation ----------
  function switchView(v) {
    if (v === S.view) {
      if (v === 'path') renderPath('smooth');
      else window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    S.view = v;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('is-active', t.dataset.view === v));
    $('#pathView').hidden = v !== 'path';
    $('#historyView').hidden = v !== 'history';
    $('#powerView').hidden = v !== 'power';
    $('#dragonView').hidden = v !== 'dragon';
    if (v === 'path') renderPath(true);
    else if (v === 'power') { renderPower(); window.scrollTo(0, 0); }
    else if (v === 'dragon') { renderDragon(); window.scrollTo(0, 0); pullDragon(); }
    else { renderHistory(); window.scrollTo(0, 0); }
    renderNotif();
    showIntro(v);
  }
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => { SFX('tap'); switchView(t.dataset.view); }));

  // ---------- Son ----------
  function SFX(name) { if (window.DBZ_SOUND) window.DBZ_SOUND.play(name); }
  const SND = window.DBZ_SOUND;
  function renderSoundBtns() {
    if (!SND) { $('.audio-ctl').hidden = true; return; }
    const s = $('#soundBtn');
    s.setAttribute('aria-pressed', String(SND.on));
    s.setAttribute('aria-label', SND.on ? 'Couper les effets sonores' : 'Activer les effets sonores');
    const m = $('#musicBtn');
    m.hidden = !SND.hasMusic;
    m.setAttribute('aria-pressed', String(SND.musicOn));
    m.setAttribute('aria-label', SND.musicOn ? 'Couper la musique' : 'Activer la musique');
  }
  $('#soundBtn').addEventListener('click', () => {
    toast(SND.toggle() ? 'Effets sonores activés' : 'Effets sonores coupés');
    renderSoundBtns();
  });
  $('#musicBtn').addEventListener('click', () => {
    toast(SND.toggleMusic() ? 'Musique activée' : 'Musique coupée');
    renderSoundBtns();
  });
  renderSoundBtns();
  $('#brandBtn').addEventListener('click', () => switchView('path'));

  // ---------- Accueil et mode test ----------
  // Dialogue avec l'avatar de Saika : une réplique par écran, l'avatar change selon ce qui est dit.
  // Sert à l'accueil et à la présentation des menus Transformation et Invocation.
  function showDialog(steps, onDone) {
    const face = $('#welcomeFace'), line = $('#welcomeLine'), go = $('#welcomeGo'), dots = $('#welcomeDots');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    steps.forEach((st) => { new Image().src = `img/avatar-${st.avatar}.jpg`; });
    dots.innerHTML = steps.map(() => '<span></span>').join('');
    let i = -1, timer = null, full = '';

    const finish = () => { clearInterval(timer); timer = null; line.innerHTML = `<span>${esc(full)}</span>`; };
    const show = (n) => {
      i = n;
      const st = steps[n];
      full = st.text.replace(/ ([!?:;])/g, '\u00A0$1');
      if (face.getAttribute('src') !== `img/avatar-${st.avatar}.jpg`) {
        face.src = `img/avatar-${st.avatar}.jpg`;
        face.classList.remove('is-pop'); void face.offsetWidth; face.classList.add('is-pop');
      }
      line.classList.toggle('is-big', !!st.big);
      [...dots.children].forEach((d, k) => d.classList.toggle('is-on', k <= n));
      go.textContent = n === steps.length - 1 ? (st.button || "C'est parti") : 'Suite';
      if (calm) { finish(); return; }
      // Le texte s'écrit lettre par lettre ; la fin reste là en transparent pour que rien ne bouge.
      let k = 0;
      clearInterval(timer);
      timer = setInterval(() => {
        k += 1;
        line.innerHTML = `<span>${esc(full.slice(0, k))}<span class="ghost">${esc(full.slice(k))}</span></span>`;
        if (k >= full.length) finish();
      }, st.big ? 45 : 24);
    };
    const next = () => {
      if (timer) { finish(); return; } // premier appui : on affiche toute la réplique
      if (i < steps.length - 1) { SFX('tap'); show(i + 1); return; }
      $('#welcome').hidden = true;
      onDone();
    };
    go.onclick = next;
    line.onclick = () => { if (timer) finish(); };
    $('#welcome').hidden = false;
    // La bulle prend la hauteur de la plus longue réplique : rien ne saute d'un écran à l'autre.
    const tallest = Math.max(...steps.map((st) => {
      line.classList.toggle('is-big', !!st.big);
      line.innerHTML = `<span>${esc(st.text)}</span>`;
      return line.firstChild.offsetHeight;
    }));
    line.style.setProperty('--line-h', `${tallest + 34}px`);
    show(0);
  }

  function showWelcome() {
    showDialog(CFG.WELCOME, () => {
      localStorage.setItem(KEY_WELCOME, '1');
      SFX('start');
      setTimeout(renderNotif, 900);
      setTimeout(checkForm, 400);
    });
  }
  // Présentation d'un menu par Saika : une seule fois, puis avec le bouton « Revoir l'explication ».
  const INTROS = { power: CFG.INTRO_TRANSFORMATION, dragon: CFG.INTRO_INVOCATION };
  function showIntro(v, force) {
    const key = `dbz_intro_${v}_${PLAYER}`;
    if (!INTROS[v] || (!force && localStorage.getItem(key)) || !$('#welcome').hidden) return;
    showDialog(INTROS[v], () => { localStorage.setItem(key, '1'); SFX('start'); });
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-intro]');
    if (b) { SFX('tap'); showIntro(b.dataset.intro, true); }
  });

  if (!localStorage.getItem(KEY_WELCOME)) showWelcome();

  if (TEST) {
    const badge = $('#testBadge');
    badge.hidden = false;
    if (FORCE_DATE) badge.textContent = frDate(FORCE_DATE);
    badge.addEventListener('click', () => { $('#testMenu').hidden = false; loadTestWishes(); });
    // Les vœux de son chéri, pour les marquer « exaucé ».
    async function loadTestWishes() {
      const box = $('#testWishes');
      try {
        const res = await fetch(`${DRAGON_API}?player=in.(lui,test)&kind=eq.summon&select=id,player,wish,created_at,granted_at&order=id.desc`, { headers: HEADERS });
        const rows = res.ok ? await res.json() : [];
        box.innerHTML = `<h2>Ses vœux</h2>${rows.length ? `<ul>${rows.map((w) => `<li><p>${txt(w.wish)}</p><small>${frDate(w.created_at.slice(0, 10), true)}${w.player === 'test' ? ' · vœu de test' : ''}</small>
          ${w.granted_at ? '<b class="ok">Exaucé</b>' : `<button type="button" data-grant="${w.id}">Marquer exaucé</button>`}</li>`).join('')}</ul>` : '<p>Aucun vœu pour l\'instant.</p>'}`;
      } catch { box.innerHTML = ''; }
    }
    $('#testWishes').addEventListener('click', async (e) => {
      const b = e.target.closest('[data-grant]');
      if (!b) return;
      b.disabled = true;
      try {
        const res = await fetch(`${DRAGON_API}?id=eq.${Number(b.dataset.grant)}`, { method: 'PATCH', headers: HEADERS, body: JSON.stringify({ granted_at: new Date().toISOString() }) });
        if (!res.ok) throw new Error();
        SFX('unlock');
        loadTestWishes();
      } catch { b.disabled = false; toast('Pas de connexion : réessaie avec du réseau.'); }
    });
    $('#testClose').addEventListener('click', () => { $('#testMenu').hidden = true; });
    $('#testPush').addEventListener('click', async () => {
      if (!pushSub) { toast('Active d\'abord les notifications sur ce téléphone.'); return; }
      try {
        const r = await fetch(CFG.PUSH_FUNCTION_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ test: true }) });
        const res = await r.json();
        $('#testMenu').hidden = true;
        toast(res.sent && res.sent.some((x) => x.ok) ? 'Notification envoyée : elle arrive dans quelques secondes.' : "L'envoi a échoué. Réactive les notifications et réessaie.");
      } catch { toast('Pas de connexion : réessaie avec du réseau.'); }
    });
    $('#testReset').addEventListener('click', async () => {
      // On vide d'abord le téléphone, sinon une synchro en cours renverrait les réponses en ligne.
      const backup = { answers: S.answers, pending: S.pending };
      S.answers = {}; S.pending = []; save();
      try {
        const res = await fetch(`${API}?player=eq.test`, { method: 'DELETE', headers: HEADERS });
        if (!res.ok) throw new Error();
        await fetch(`${DRAGON_API}?player=eq.test`, { method: 'DELETE', headers: HEADERS });
        S.dragon = []; saveDragon(); localStorage.removeItem(KEY_FORM);
      } catch {
        Object.assign(S, backup); save();
        toast("Pas de connexion : réessaie quand tu as du réseau.");
        return;
      }
      localStorage.removeItem(KEY_WELCOME);
      $('#testMenu').hidden = true;
      renderScore(); renderPath(true);
      if (S.view === 'history') renderHistory();
      if (S.view === 'power') renderPower();
      if (S.view === 'dragon') renderDragon();
      ['power', 'dragon'].forEach((v) => localStorage.removeItem(`dbz_intro_${v}_${PLAYER}`));
      toast('Réponses de test effacées.');
    });
  }

  // ---------- Démarrage ----------
  renderScore();
  renderPath(true);

  updatePowerDot();
  pull().then((changed) => {
    flush();
    if (changed && $('#quiz').hidden) {
      renderScore();
      if (S.view === 'path') renderPath(true); else if (S.view === 'power') renderPower(); else if (S.view === 'dragon') renderDragon(); else renderHistory();
    }
    if ($('#quiz').hidden) checkForm();
  });
  pullDragon();
  window.addEventListener('online', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') { flush(); if ($('#quiz').hidden && S.view === 'path') renderPath(false); }
  });

  let resizeTimer;
  let lastW = document.documentElement.clientWidth;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      const w = document.documentElement.clientWidth;
      if (w !== lastW) { lastW = w; if (S.view === 'path') renderPath(false); }
    }, 150);
  });

  // Compte à rebours de la prochaine question (mode 'date').
  setInterval(() => {
    const el = document.querySelector('[data-wait]');
    if (!el) return;
    const i = Number(el.dataset.wait);
    if (stateOf(i) === 'open' && $('#quiz').hidden) renderPath(false);
    else el.textContent = untilUnlock(Q[i]);
  }, 30000);

  if ('serviceWorker' in navigator && SECURE) {
    const hadSW = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register('sw.js').then((reg) => {
      // À chaque retour sur l'appli, on regarde s'il y a une nouvelle version en ligne.
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
    // Nouvelle version installée : on recharge, sauf si une question est ouverte.
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadSW || reloaded) return;
      const go = () => { if (!reloaded) { reloaded = true; location.reload(); } };
      if ($('#quiz').hidden) go();
      else $('#quiz').addEventListener('click', (e) => { if (e.target.closest('[data-close]')) setTimeout(go, 50); });
    });
  }
})();
