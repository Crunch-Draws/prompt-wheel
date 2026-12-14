(() => {
  'use strict';
  const DATA = window.WHEEL_DATA;
  const CATS = DATA.categories;
  const EXCLUSIVE = DATA.exclusiveChallenges;
  const BODY = new Map(); // "franchise/character" -> human | biped | quad | sea
  const FR_BY_ID = new Map();
  for (const c of CATS) for (const f of c.franchises) {
    FR_BY_ID.set(f.id, f);
    for (const ch of f.characters) BODY.set(f.id + '/' + ch.id, ch.body || 'human');
  }
  // which Pinterest board each creature body type uses
  const CREATURE_BOARDS = {
    biped: { list: DATA.bipedPoses, label: 'Bipedal creature pose', board: 'Bipedal creature poses', url: 'https://au.pinterest.com/Crunchbite101/bipedal-creature-poses/' },
    quad: { list: DATA.creaturePoses, label: 'Creature pose', board: 'Creature pose ideas', url: 'https://au.pinterest.com/Crunchbite101/creature-pose-ideas/' },
    sea: { list: DATA.seaPoses, label: 'Fishy pose', board: 'Fishy pose ideas', url: 'https://au.pinterest.com/Crunchbite101/fishy-pose-ideas/' },
  };
  const OUTFITS_URL = 'https://au.pinterest.com/Crunchbite101/outfits/';
  const NEED_POOL = {
    franchise: 'Spin a character before adding one from their franchise.',
    human: 'Turn on a human franchise to roll a person.',
    creature: 'Turn on a creature franchise to roll a creature.',
  };
  const SETTINGS_KEY = 'drawing-prompt-wheel:settings';
  const SPIN_MS = 4600;

  // ---------- helpers ----------
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const randInt = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
  const pick = (arr) => arr[randInt(arr.length)];
  const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2));
  const fmtDate = (iso) => new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));
  const fmtTime = (iso) => new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

  // pick something different from the last one when possible
  function pickDifferent(arr, prevVal, key) {
    if (arr.length === 1) return arr[0];
    for (let i = 0; i < 8; i += 1) { const x = pick(arr); if (key(x) !== prevVal) return x; }
    const idx = arr.findIndex((x) => key(x) === prevVal);
    return arr[(Math.max(idx, 0) + 1) % arr.length];
  }

  function imgHTML(src, alt, cls) {
    if (!src) return fallbackHTML(alt, cls);
    return `<img src="${esc(src)}" alt="${esc(alt)}" class="${cls}" referrerpolicy="no-referrer"${cls.startsWith('thumb') ? ' loading="lazy"' : ''} data-alt="${esc(alt)}" onerror="window.__imgFail(this)">`;
  }
  function fallbackHTML(alt, cls) {
    const initials = String(alt || '').split(/\s+/).slice(0, 2).map((w) => w[0] || '').join('').toUpperCase();
    return `<div class="${cls} img-fallback">${esc(initials)}</div>`;
  }
  window.__imgFail = (img) => {
    img.insertAdjacentHTML('afterend', fallbackHTML(img.dataset.alt, img.className));
    img.remove();
  };

  // ---------- settings ----------
  const blankSettings = () => ({ categories: {}, franchises: {}, challenges: {} });
  const catOn = (s, id) => s.categories[id] !== false;
  const frOn = (s, id) => s.franchises[id] !== false;
  const chOn = (s, id) => s.challenges[id] === true;
  function cleanSettings(s) {
    if (!s || typeof s !== 'object') return blankSettings();
    const ch = { ...(s.challenges || {}) };
    for (const id of EXCLUSIVE.filter((x) => ch[x] === true).slice(1)) ch[id] = false;
    return { categories: s.categories || {}, franchises: s.franchises || {}, challenges: ch };
  }
  function slicesFor(s) {
    const out = [];
    for (const c of CATS) if (catOn(s, c.id)) for (const f of c.franchises) {
      if (frOn(s, f.id) && f.characters.length) out.push({ key: f.id, label: f.short || f.name, category: c, franchise: f });
    }
    return out;
  }
  const bodyOf = (frId, chId) => (frId && chId ? BODY.get(frId + '/' + chId) : null) || 'human';
  const isCreature = (frId, chId) => bodyOf(frId, chId) !== 'human';

  // ---------- challenge shots ----------
  const emptyShot = () => ({
    pose: null, poseImageUrl: null, poseSourceUrl: null,
    dramaticPose: null, dramaticImageUrl: null, dramaticSourceUrl: null,
    filmgrabFilm: null, filmgrabImageUrl: null, filmgrabPageUrl: null,
    pinterestLabel: null, pinterestImageUrl: null, pinterestPageUrl: null,
    horrorImageUrl: null, horrorPageUrl: null,
    memeImageUrl: null, memePageUrl: null,
    creatureImageUrl: null, creaturePageUrl: null, creatureBody: null,
  });
  const hasShot = (x) => !!(x && (x.poseImageUrl || x.dramaticImageUrl || x.filmgrabImageUrl || x.pinterestImageUrl || x.horrorImageUrl || x.memeImageUrl || x.creatureImageUrl));
  function rollShot(s, prev = null, frId = null, chId = null) {
    if (chOn(s, 'filmgrab')) {
      const t = pickDifferent(DATA.filmgrabs, prev?.filmgrabImageUrl ?? null, (x) => x.imageUrl);
      return { ...emptyShot(), filmgrabFilm: t.film, filmgrabImageUrl: t.imageUrl, filmgrabPageUrl: t.pageUrl };
    }
    if (isCreature(frId, chId)) {
      const body = bodyOf(frId, chId);
      const list = CREATURE_BOARDS[body]?.list?.length ? CREATURE_BOARDS[body].list : DATA.creaturePoses;
      const t = pickDifferent(list, prev?.creatureImageUrl ?? null, (x) => x.imageUrl);
      return { ...emptyShot(), creatureImageUrl: t.imageUrl, creaturePageUrl: t.sourceUrl, creatureBody: CREATURE_BOARDS[body] ? body : 'quad' };
    }
    if (chOn(s, 'horror')) {
      const t = pickDifferent(DATA.horrorPoses, prev?.horrorImageUrl ?? null, (x) => x.imageUrl);
      return { ...emptyShot(), horrorImageUrl: t.imageUrl, horrorPageUrl: t.sourceUrl };
    }
    if (chOn(s, 'meme') && DATA.memePoses?.length) {
      const t = pickDifferent(DATA.memePoses, prev?.memeImageUrl ?? null, (x) => x.imageUrl);
      return { ...emptyShot(), memeImageUrl: t.imageUrl, memePageUrl: t.sourceUrl };
    }
    if (chOn(s, 'pinterest')) {
      const t = pickDifferent(DATA.poseIdeas, prev?.pinterestImageUrl ?? null, (x) => x.imageUrl);
      return { ...emptyShot(), pinterestLabel: t.label, pinterestImageUrl: t.imageUrl, pinterestPageUrl: t.sourceUrl };
    }
    if (chOn(s, 'dramatic')) {
      const t = pickDifferent(DATA.dramaticPoses, prev?.dramaticImageUrl ?? null, (x) => x.imageUrl);
      return { ...emptyShot(), dramaticPose: t.label, dramaticImageUrl: t.imageUrl, dramaticSourceUrl: t.sourceUrl };
    }
    if (chOn(s, 'pose')) {
      const t = pickDifferent(DATA.poses, prev?.poseImageUrl ?? null, (x) => x.imageUrl);
      return { ...emptyShot(), pose: t.label, poseImageUrl: t.imageUrl, poseSourceUrl: t.sourceUrl };
    }
    return emptyShot();
  }

  function rollOutfit(prevUrl) {
    if (!DATA.outfits?.length) return { outfitImageUrl: null, outfitPageUrl: null };
    const t = pickDifferent(DATA.outfits, prevUrl, (x) => x.imageUrl);
    return { outfitImageUrl: t.imageUrl, outfitPageUrl: t.sourceUrl };
  }

  // extra characters next to a pose
  function pickExtra(s, pool, excludeIds, frId = null) {
    const ex = new Set(excludeIds);
    if (pool === 'franchise') {
      const f = frId ? FR_BY_ID.get(frId) : null;
      if (!f || !f.characters.length) return null;
      const fresh = f.characters.filter((c) => !ex.has(c.id));
      const c = pick(fresh.length ? fresh : f.characters);
      return { pool, characterId: c.id, characterName: c.name, characterImageUrl: c.imageUrl, characterSourceUrl: c.sourceUrl, franchiseId: f.id, franchiseName: f.name };
    }
    const all = slicesFor(s).flatMap((sl) => sl.franchise.characters
      .filter((c) => { const cr = isCreature(sl.franchise.id, c.id); return pool === 'human' ? !cr : cr; })
      .map((c) => ({ sl, c })));
    if (!all.length) return null;
    const fresh = all.filter((x) => !ex.has(x.c.id));
    const { sl, c } = pick(fresh.length ? fresh : all);
    return { pool, characterId: c.id, characterName: c.name, characterImageUrl: c.imageUrl, characterSourceUrl: c.sourceUrl, franchiseId: sl.franchise.id, franchiseName: sl.franchise.name };
  }

  // ---------- storage (IndexedDB, with localStorage for settings as backup) ----------
  let dbPromise = null;
  function openDB() {
    if (!('indexedDB' in window)) return Promise.reject(new Error('IndexedDB is not available'));
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('drawing-prompt-wheel', 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('settings')) db.createObjectStore('settings');
          if (!db.objectStoreNames.contains('draws')) db.createObjectStore('draws', { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => { dbPromise = null; reject(req.error || new Error('Could not open IndexedDB')); };
      });
    }
    return dbPromise;
  }
  const reqP = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  async function store(name, mode) { return (await openDB()).transaction(name, mode).objectStore(name); }
  async function loadSettings() {
    try { const v = await reqP((await store('settings', 'readonly')).get('settings')); if (v) return cleanSettings(v); } catch { /* fall through */ }
    try { return cleanSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY))); } catch { return blankSettings(); }
  }
  async function saveSettings(s) {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ }
    await reqP((await store('settings', 'readwrite')).put(s, 'settings'));
  }
  const sortDraws = (arr) => [...arr].sort((a, b) => (a.drawnAt < b.drawnAt ? 1 : -1));
  async function loadDraws() { return sortDraws(await reqP((await store('draws', 'readonly')).getAll())); }
  async function putDraw(d) { await reqP((await store('draws', 'readwrite')).put(d)); }
  async function deleteDraw(id) { await reqP((await store('draws', 'readwrite')).delete(id)); }
  function checkImage(file) {
    if (!file.type.startsWith('image/')) throw new Error('Choose an image file.');
    if (file.size > 8 * 1024 * 1024) throw new Error('That image is over 8 MB. Try a smaller one.');
  }

  // ---------- state ----------
  const st = {
    settings: blankSettings(),
    draws: [],
    urls: {},          // draw id -> object URL of the drawing
    roll: null,        // current spin result
    shot: null,        // current pose / filmgrab / etc
    extras: [],        // extra characters beside the pose
    spinning: false,
    busy: false,
    rotation: 0,
    timer: null,
  };
  function setError(msg) { const el = $('action-error'); el.hidden = !msg; el.textContent = msg || ''; }
  function setStorageError(msg) { const el = $('storage-error'); el.hidden = !msg; el.textContent = msg || ''; }
  function setUrl(id, blob) {
    if (st.urls[id]) URL.revokeObjectURL(st.urls[id]);
    st.urls[id] = URL.createObjectURL(blob);
  }

  function rollToDraw(r, drawing, drawingName) {
    return {
      id: r.id, spunAt: r.spunAt, drawnAt: r.drawnAt ?? new Date().toISOString(),
      categoryId: r.category.id, categoryLabel: r.category.label,
      franchiseId: r.franchise.id, franchiseName: r.franchise.name,
      characterId: r.character.id, characterName: r.character.name,
      characterImageUrl: r.character.imageUrl, characterSourceUrl: r.character.sourceUrl,
      ...pickShotFields(r),
      extraCharacters: r.extraCharacters ?? [],
      palette: r.palette, timeLimit: r.timeLimit, medium: r.medium,
      outfitImageUrl: r.outfitImageUrl ?? null, outfitPageUrl: r.outfitPageUrl ?? null,
      drawing, drawingName,
    };
  }
  function pickShotFields(x) { const o = {}; for (const k of Object.keys(emptyShot())) o[k] = x[k] ?? null; return o; }

  async function saveRollIfDrawn() {
    const r = st.roll;
    if (!r || !r.drawnAt) return;
    const old = st.draws.find((d) => d.id === r.id);
    const d = rollToDraw(r, old?.drawing ?? null, old?.drawingName ?? null);
    try { await putDraw(d); st.draws = st.draws.map((x) => (x.id === d.id ? d : x)); renderPast(); }
    catch { setError('Could not update this draw in the browser.'); }
  }

  // apply a new shot to the current roll
  function applyShot(shot, allowWhenDrawn = true) {
    st.shot = hasShot(shot) ? shot : null;
    const r = st.roll;
    if (r && !(r.drawnAt && !allowWhenDrawn)) { st.roll = { ...r, ...shot }; saveRollIfDrawn(); }
    renderShot(); renderResult();
  }
  function setExtras(list) {
    st.extras = list;
    if (st.roll) { st.roll = { ...st.roll, extraCharacters: list }; saveRollIfDrawn(); }
    renderShot(); renderCompanions();
  }

  // ---------- actions ----------
  function changeSettings(next) {
    const prev = st.settings;
    st.settings = next;
    saveSettings(next).catch(() => setStorageError('Could not save your toggles in this browser.'));
    syncSidebar(); renderWheel();
    if (!st.spinning && !st.roll) renderResult();

    // Outfits: add one to the current spin when switched on, drop it when switched off (until it's marked drawn)
    if (chOn(next, 'outfit') !== chOn(prev, 'outfit') && st.roll && !st.roll.drawnAt) {
      st.roll = { ...st.roll, ...(chOn(next, 'outfit') ? rollOutfit(null) : { outfitImageUrl: null, outfitPageUrl: null }) };
      renderOutfit(); renderResult();
    }

    const turnedOn = EXCLUSIVE.some((id) => chOn(next, id) && !chOn(prev, id));
    const anyOn = EXCLUSIVE.some((id) => chOn(next, id));
    const wasOn = EXCLUSIVE.some((id) => chOn(prev, id));
    const frId = st.roll?.franchise.id ?? null, chId = st.roll?.character.id ?? null;
    const creature = isCreature(frId, chId);
    if (turnedOn) {
      if (!(chOn(next, 'filmgrab') && !chOn(prev, 'filmgrab')) && creature && st.shot?.creatureImageUrl) return;
      applyShot(rollShot(next, st.shot, frId, chId));
      return;
    }
    if (!anyOn && wasOn) {
      if (creature && !chOn(next, 'filmgrab')) {
        if (st.shot?.creatureImageUrl) return;
        applyShot(rollShot(next, st.shot, frId, chId));
        return;
      }
      applyShot(emptyShot(), false);
    }
  }

  function spin() {
    const slices = slicesFor(st.settings);
    if (st.spinning || !slices.length) return;
    setError(null);
    const idx = randInt(slices.length);
    const sl = slices[idx];
    const seg = 360 / slices.length;
    const jitter = (Math.random() - 0.5) * seg * 0.45;
    const target = (360 - ((((idx + 0.5) * seg + jitter) % 360) + 360) % 360 + 360) % 360;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let delta = target - ((st.rotation % 360) + 360) % 360;
    if (delta <= 0) delta += 360;
    st.rotation += reduce ? delta : 2160 + delta;
    st.spinning = true;
    $('wheel-rotor').style.transform = `rotate(${st.rotation}deg)`;
    renderSpinButton(); renderShot(); renderOutfit(); renderResult();
    clearTimeout(st.timer);
    st.timer = setTimeout(() => {
      const s = st.settings;
      const character = pick(sl.franchise.characters);
      st.roll = {
        id: uuid(), spunAt: new Date().toISOString(), drawnAt: null,
        category: sl.category, franchise: sl.franchise, character,
        palette: chOn(s, 'palette') ? pick(DATA.palettes) : null,
        timeLimit: chOn(s, 'time') ? pick(DATA.timeLimits) : null,
        medium: chOn(s, 'medium') ? pick(DATA.mediums) : null,
        ...(chOn(s, 'outfit') ? rollOutfit(null) : { outfitImageUrl: null, outfitPageUrl: null }),
        extraCharacters: [],
        ...rollShot(s, st.shot, sl.franchise.id, character.id),
      };
      st.extras = [];
      st.shot = hasShot(st.roll) ? pickShotFields(st.roll) : null;
      st.spinning = false;
      st.timer = null;
      renderAll();
    }, (reduce ? 80 : SPIN_MS) + 50);
  }

  function rerollShot() {
    if (st.spinning || st.busy) return;
    const s = st.settings;
    const frId = st.roll?.franchise.id ?? null, chId = st.roll?.character.id ?? null;
    if ((isCreature(frId, chId) && !chOn(s, 'filmgrab')) || EXCLUSIVE.some((id) => chOn(s, id))) applyShot(rollShot(s, st.shot, frId, chId));
  }
  function rerollOutfit() {
    if (st.spinning || st.busy || !st.roll) return;
    st.roll = { ...st.roll, ...rollOutfit(st.roll.outfitImageUrl) };
    saveRollIfDrawn();
    renderOutfit();
  }
  function usedIds() { return [st.roll?.character.id, ...st.extras.map((e) => e.characterId)].filter(Boolean); }
  function addCompanion(pool) {
    if (st.spinning || st.busy) return;
    const frId = pool === 'franchise' ? st.roll?.franchise.id ?? null : null;
    const x = pickExtra(st.settings, pool, usedIds(), frId);
    if (!x) { setError(NEED_POOL[pool]); return; }
    setError(null);
    setExtras([...st.extras, { id: uuid(), ...x }]);
  }
  function rerollExtra(id) {
    if (st.spinning || st.busy) return;
    const cur = st.extras.find((e) => e.id === id);
    if (!cur) return;
    const x = pickExtra(st.settings, cur.pool, usedIds(), cur.pool === 'franchise' ? cur.franchiseId : null);
    if (!x) { setError(NEED_POOL[cur.pool]); return; }
    setError(null);
    setExtras(st.extras.map((e) => (e.id === id ? { ...x, id } : e)));
  }
  async function markDrawn() {
    const r = st.roll;
    if (!r || r.drawnAt || st.busy) return;
    st.busy = true; setError(null);
    const now = new Date().toISOString();
    const d = rollToDraw({ ...r, drawnAt: now, extraCharacters: st.extras }, null, null);
    try {
      await putDraw(d);
      st.roll = { ...r, drawnAt: now };
      st.draws = [d, ...st.draws.filter((x) => x.id !== d.id)];
    } catch { setError('Could not save this draw in the browser.'); }
    st.busy = false;
    renderAll();
  }
  async function attachDrawing(id, file) {
    st.busy = true; setError(null);
    try {
      checkImage(file);
      const old = st.draws.find((d) => d.id === id);
      if (!old) throw new Error('That draw is no longer saved.');
      const d = { ...old, drawing: file, drawingName: file.name };
      await putDraw(d);
      st.draws = st.draws.map((x) => (x.id === id ? d : x));
      setUrl(id, file);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save that image.'); }
    st.busy = false;
    renderResult(); renderPast();
  }
  async function uploadStandalone(file) {
    st.busy = true; setError(null);
    try {
      checkImage(file);
      const now = new Date().toISOString();
      const id = uuid();
      const d = {
        id, spunAt: now, drawnAt: now, categoryId: 'saved', categoryLabel: 'Saved',
        franchiseId: 'saved-drawing', franchiseName: 'Saved drawing', characterId: id,
        characterName: file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Completed drawing',
        characterImageUrl: '', characterSourceUrl: '', ...emptyShot(), extraCharacters: [],
        palette: null, timeLimit: null, medium: null, drawing: file, drawingName: file.name,
      };
      await putDraw(d);
      st.draws = [d, ...st.draws];
      setUrl(id, file);
    } catch (e) { setError(e instanceof Error ? e.message : 'Could not save that image.'); }
    st.busy = false;
    renderPast();
  }
  async function removeDraw(id) {
    const d = st.draws.find((x) => x.id === id);
    if (!d || !confirm(`Remove "${d.characterName}" from past draws?${d.drawing ? ' Your uploaded picture will be removed too.' : ''}`)) return;
    setError(null);
    try {
      await deleteDraw(id);
      if (st.urls[id]) { URL.revokeObjectURL(st.urls[id]); delete st.urls[id]; }
      st.draws = st.draws.filter((x) => x.id !== id);
      if (st.roll?.id === id) st.roll = { ...st.roll, drawnAt: null };
    } catch { setError('Could not remove that draw.'); }
    renderResult(); renderPast();
  }

  // backup / restore of past draws and toggles
  const blobToDataUrl = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(r.error); r.readAsDataURL(b); });
  const dataUrlToBlob = async (u) => (await fetch(u)).blob();
  async function exportBackup() {
    const draws = [];
    for (const d of st.draws) draws.push({ ...d, drawing: d.drawing ? await blobToDataUrl(d.drawing) : null });
    const blob = new Blob([JSON.stringify({ app: 'prompt-wheel', version: 1, settings: st.settings, draws })], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `prompt-wheel-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function importBackup(file) {
    setError(null);
    try {
      const data = JSON.parse(await file.text());
      if (!data || !Array.isArray(data.draws)) throw new Error();
      for (const raw of data.draws) {
        if (!raw || !raw.id || !raw.characterName) continue;
        const d = { ...raw, drawing: raw.drawing ? await dataUrlToBlob(raw.drawing) : null };
        await putDraw(d);
        if (d.drawing) setUrl(d.id, d.drawing);
      }
      st.draws = await loadDraws();
      if (data.settings) changeSettings(cleanSettings(data.settings));
      renderPast();
    } catch { setError('That file is not a Prompt wheel backup.'); }
  }

  // ---------- rendering: sidebar ----------
  const catColor = (catId, i) => {
    const hue = CATS.find((c) => c.id === catId)?.hue ?? 80;
    return `oklch(${i % 2 === 0 ? 0.8 : 0.72} 0.09 ${(hue + (i % 4) * 9) % 360})`;
  };
  function switchHTML({ kind, id, label, hint, strong }) {
    return `<button type="button" role="switch" aria-checked="false" class="switch${strong ? ' strong' : ''}" title="${esc(label)}"` +
      (kind ? ` data-drag-kind="${kind}" data-drag-id="${esc(id)}"` : ` data-challenge="${esc(id)}"`) + `>` +
      `<span class="track"><span class="knob"></span></span><span>` +
      `<span class="sw-label">${esc(label)}</span>${hint ? `<span class="sw-hint">${esc(hint)}</span>` : ''}</span></button>`;
  }
  function buildSidebar() {
    let h = `<div class="side"><div class="side-head"><h2>On the wheel</h2><button type="button" class="link-btn" id="all-on">All franchises on</button></div>` +
      `<p class="muted xs side-count" id="side-count"></p><div class="groups" id="groups">`;
    for (const c of CATS) {
      h += `<section class="group"><div class="group-head"><span class="dot" style="background:${catColor(c.id, 0)}" aria-hidden="true"></span>` +
        switchHTML({ kind: 'category', id: c.id, label: c.label, strong: true }) + `</div>` +
        `<div class="group-list" data-list="${esc(c.id)}">` + c.franchises.map((f) => switchHTML({ kind: 'franchise', id: f.id, label: f.name })).join('') + `</div></section>`;
    }
    h += `<section class="group span2"><h2>Challenges</h2><p class="muted xs">Rolled only when the switch is on. Pose, Dramatic pose, Filmgrab, Pose ideas, Horror pose idea, and Meme poses swap, so only one of them stays on. ` +
      `A creature gets a pose from the board that fits its body: Bipedal creature poses, Creature pose ideas for four legs, or Fishy pose ideas for sea creatures. ` +
      `With a pose up, you can add more characters beside the one you rolled. That photo stays. Add character from franchise picks someone else from that same franchise.</p><div class="ch-grid">` +
      DATA.challenges.map((c) => switchHTML({ id: c.id, label: c.label, hint: c.hint })).join('') + `</div></section></div></div>`;
    const side = $('sidebar');
    side.innerHTML = h;

    $('all-on').addEventListener('click', () => {
      const categories = {}, franchises = {};
      for (const c of CATS) { categories[c.id] = true; for (const f of c.franchises) franchises[f.id] = true; }
      changeSettings({ ...st.settings, categories, franchises });
    });

    // click and drag across switches to turn them all on or off
    const groups = $('groups');
    let dragValue = null;
    const rowFrom = (el) => {
      if (!(el instanceof Element)) return null;
      const row = el.closest('[data-drag-kind]');
      return row && groups.contains(row) ? { kind: row.dataset.dragKind, id: row.dataset.dragId, row } : null;
    };
    const isOn = (kind, id) => (kind === 'category' ? catOn(st.settings, id) : frOn(st.settings, id));
    const setOne = (kind, id, value) => {
      if (isOn(kind, id) === value) return;
      const key = kind === 'category' ? 'categories' : 'franchises';
      changeSettings({ ...st.settings, [key]: { ...st.settings[key], [id]: value } });
    };
    groups.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      const hit = rowFrom(e.target);
      if (!hit) return;
      dragValue = !isOn(hit.kind, hit.id);
      hit.row.dataset.dragHandled = '1';
      setOne(hit.kind, hit.id, dragValue);
      last = { x: e.clientX, y: e.clientY };
      e.preventDefault();
      groups.setPointerCapture(e.pointerId);
    });
    let last = null;
    groups.addEventListener('pointermove', (e) => {
      if (dragValue === null) return;
      // check points along the path too, so a quick drag doesn't skip rows
      const from = last || { x: e.clientX, y: e.clientY };
      const steps = Math.max(1, Math.ceil(Math.hypot(e.clientX - from.x, e.clientY - from.y) / 6));
      for (let i = 1; i <= steps; i += 1) {
        const x = from.x + ((e.clientX - from.x) * i) / steps, y = from.y + ((e.clientY - from.y) * i) / steps;
        const hit = rowFrom(document.elementFromPoint(x, y));
        if (hit) setOne(hit.kind, hit.id, dragValue);
      }
      last = { x: e.clientX, y: e.clientY };
    });
    const endDrag = () => { dragValue = null; last = null; };
    groups.addEventListener('pointerup', endDrag);
    groups.addEventListener('pointercancel', endDrag);
    groups.addEventListener('click', (e) => {
      const ch = e.target.closest('[data-challenge]');
      if (ch) {
        const id = ch.dataset.challenge;
        const value = !chOn(st.settings, id);
        const challenges = { ...st.settings.challenges, [id]: value };
        if (value && EXCLUSIVE.includes(id)) for (const x of EXCLUSIVE) if (x !== id) challenges[x] = false;
        changeSettings({ ...st.settings, challenges });
        return;
      }
      // with the mouse, pointer capture sends the click to the container, so clear every handled flag here
      const flagged = groups.querySelectorAll('[data-drag-handled]');
      if (flagged.length) { flagged.forEach((el) => delete el.dataset.dragHandled); return; }
      const hit = rowFrom(e.target);
      if (hit) setOne(hit.kind, hit.id, !isOn(hit.kind, hit.id));
    });
  }
  function syncSidebar() {
    const s = st.settings;
    document.querySelectorAll('#sidebar [data-drag-kind]').forEach((el) => {
      const on = el.dataset.dragKind === 'category' ? catOn(s, el.dataset.dragId) : frOn(s, el.dataset.dragId);
      el.setAttribute('aria-checked', String(on));
    });
    document.querySelectorAll('#sidebar [data-list]').forEach((el) => { el.hidden = !catOn(s, el.dataset.list); });
    document.querySelectorAll('#sidebar [data-challenge]').forEach((el) => el.setAttribute('aria-checked', String(chOn(s, el.dataset.challenge))));
    const n = slicesFor(s).length;
    $('side-count').textContent = n === 0 ? 'Turn a franchise on to spin.' : `${n} franchise${n === 1 ? '' : 's'} can come up.`;
  }

  // ---------- rendering: wheel ----------
  const polar = (cx, cy, r, deg) => { const t = ((deg - 90) * Math.PI) / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; };
  function renderWheel() {
    const slices = slicesFor(st.settings);
    const n = slices.length;
    const seg = n > 0 ? 360 / n : 360;
    const fs = n > 18 ? 10 : n > 10 ? 12 : 15;
    let svg = '';
    if (n === 0) svg = `<circle cx="200" cy="200" r="188" fill="var(--muted)" stroke="var(--border)"/>`;
    else if (n === 1) svg = `<circle cx="200" cy="200" r="188" fill="${catColor(slices[0].category.id, 0)}"/>`;
    else svg = slices.map((sl, i) => {
      const [x1, y1] = polar(200, 200, 188, i * seg), [x2, y2] = polar(200, 200, 188, (i + 1) * seg);
      return `<path d="M 200 200 L ${x1} ${y1} A 188 188 0 ${seg > 180 ? 1 : 0} 1 ${x2} ${y2} Z" fill="${catColor(sl.category.id, i)}" stroke="oklch(0.2 0.02 60)" stroke-width="1"/>`;
    }).join('');
    svg += slices.map((sl, i) => {
      const mid = (i + 0.5) * seg;
      const [x, y] = polar(200, 200, n === 1 ? 109.04 : 118.44, mid);
      let rot = 0;
      if (n > 1) { rot = mid - 90; if (mid > 180) rot += 180; }
      return `<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="middle" fill="oklch(0.27 0.05 ${sl.category.hue})" font-size="${fs}" font-weight="600" font-family="Geist, ui-sans-serif, sans-serif" transform="rotate(${rot} ${x} ${y})">${esc(sl.label)}</text>`;
    }).join('');
    $('wheel-svg').innerHTML = svg;
    $('wheel-count').textContent = n === 0 ? 'The wheel is empty.' : `Pointer lands on one of ${n}.`;
    renderSpinButton();
  }
  function renderSpinButton() {
    const b = $('spin');
    b.disabled = st.spinning || slicesFor(st.settings).length === 0;
    b.textContent = st.spinning ? '…' : 'Spin';
  }

  // ---------- rendering: pose / filmgrab panel ----------
  function companionsHTML(original, extras, withReroll) {
    if (!original && !extras.length) return '';
    let h = `<div class="companions" aria-label="Characters for this pose">`;
    if (original) h += `<figure><div class="frame sm">${imgHTML(original.imageUrl, original.name, 'img-sq')}</div><figcaption>${esc(original.name)}</figcaption></figure>`;
    for (const e of extras) {
      h += `<figure><div class="frame sm">${imgHTML(e.characterImageUrl, e.characterName, 'img-sq')}</div>` +
        `<figcaption title="${esc(e.franchiseName)}">${esc(e.characterName)}</figcaption><p class="from trunc">${esc(e.franchiseName)}</p>` +
        (withReroll ? `<button type="button" class="btn xs" data-reroll-extra="${esc(e.id)}" aria-label="Reroll ${esc(e.characterName)}"${st.spinning || st.busy ? ' disabled' : ''}>Reroll</button>` : '') + `</figure>`;
    }
    return h + `</div>`;
  }
  function renderShot() {
    const s = st.settings, a = st.shot, el = $('shot');
    let kind = null, title = '', detail = '', img = '', src = '';
    if (a?.creatureImageUrl && !(chOn(s, 'filmgrab') && a.filmgrabImageUrl)) {
      const b = CREATURE_BOARDS[a.creatureBody] || CREATURE_BOARDS.quad;
      kind = 'creature'; title = b.label; img = a.creatureImageUrl; src = a.creaturePageUrl || b.url;
    } else if (chOn(s, 'horror') && a?.horrorImageUrl) {
      kind = 'horror'; title = 'Horror pose idea'; img = a.horrorImageUrl; src = a.horrorPageUrl || 'https://au.pinterest.com/Crunchbite101/horror-pose-ideas/';
    } else if (chOn(s, 'meme') && a?.memeImageUrl) {
      kind = 'meme'; title = 'Meme pose'; img = a.memeImageUrl; src = a.memePageUrl || 'https://au.pinterest.com/Crunchbite101/memey-poses/';
    } else if (chOn(s, 'pinterest') && a?.pinterestImageUrl) {
      kind = 'pinterest'; title = a.pinterestLabel || 'Pose ideas'; img = a.pinterestImageUrl; src = a.pinterestPageUrl || 'https://au.pinterest.com/Crunchbite101/human-pose-ideas/';
    } else if (chOn(s, 'filmgrab') && a?.filmgrabImageUrl) {
      kind = 'filmgrab'; title = a.filmgrabFilm || 'Filmgrab'; detail = 'Movie still from film-grab.com.'; img = a.filmgrabImageUrl; src = a.filmgrabPageUrl || 'https://film-grab.com/';
    } else if (chOn(s, 'dramatic') && a?.dramaticPose && a.dramaticImageUrl) {
      kind = 'dramatic'; title = a.dramaticPose; detail = DATA.dramaticPoses.find((x) => x.imageUrl === a.dramaticImageUrl)?.credit || 'Dramatic pose reference.'; img = a.dramaticImageUrl; src = a.dramaticSourceUrl || 'https://unsplash.com/';
    } else if (chOn(s, 'pose') && a?.pose && a.poseImageUrl) {
      kind = 'pose'; title = a.pose; detail = DATA.poses.find((x) => x.imageUrl === a.poseImageUrl)?.credit || 'Pose reference.'; img = a.poseImageUrl; src = a.poseSourceUrl || 'https://unsplash.com/';
    }
    if (!kind) { el.innerHTML = ''; return; }
    const labels = { pose: 'Pose', dramatic: 'Dramatic pose', filmgrab: 'Filmgrab', pinterest: 'Pose ideas', horror: 'Horror pose idea', meme: 'Meme pose', creature: title };
    const dis = st.spinning || st.busy ? ' disabled' : '';
    const photoOnly = kind === 'pinterest' || kind === 'creature' || kind === 'horror' || kind === 'meme';
    let h = `<section class="card" aria-label="${labels[kind]} reference">`;
    h += photoOnly
      ? `<div class="shot-head"><p class="xs muted upper">${esc(labels[kind])}</p><button type="button" class="btn" data-act="reroll-shot" aria-label="Reroll ${esc(labels[kind])}"${dis}>Reroll</button></div>`
      : `<div class="shot-head"><div style="min-width:0"><p class="xs muted upper">${labels[kind]}</p><h2>${esc(title)}</h2></div><button type="button" class="btn" data-act="reroll-shot" aria-label="Reroll ${labels[kind]}"${dis}>Reroll</button></div>`;
    h += `<div class="frame mt3">${imgHTML(img, photoOnly ? labels[kind] : title, 'img-shot')}</div>`;
    h += photoOnly
      ? `<p class="xs muted mt2"><a href="${esc(src)}" target="_blank" rel="noreferrer">Source</a></p>`
      : `<p class="xs muted mt2">${esc(detail)} <a href="${esc(src)}" target="_blank" rel="noreferrer">Source</a></p>`;
    if (kind !== 'creature') {
      h += `<div class="add-list">` + [['franchise', 'Add character from franchise'], ['human', 'Roll for random human'], ['creature', 'Roll for random creature']]
        .map(([p, t]) => `<button type="button" class="btn" data-add="${p}"${dis}>${t}</button>`).join('') + `</div>`;
      if (!st.roll && st.extras.length) h += `<div class="mt3">${companionsHTML(null, st.extras, true)}</div>`;
    }
    el.innerHTML = h + `</section>`;
  }

  // ---------- rendering: outfit ----------
  function renderOutfit() {
    const r = st.roll, el = $('outfit');
    if (!r || !r.outfitImageUrl || st.spinning) { el.innerHTML = ''; return; }
    const dis = st.busy ? ' disabled' : '';
    el.innerHTML = `<section class="card" aria-label="Outfit reference"><div class="shot-head"><p class="xs muted upper">Outfit</p>` +
      `<button type="button" class="btn" data-act="reroll-outfit" aria-label="Reroll outfit"${dis}>Reroll</button></div>` +
      `<div class="frame mt3">${imgHTML(r.outfitImageUrl, 'Outfit', 'img-shot')}</div>` +
      `<p class="xs muted mt2">From the Pinterest board Outfits. <a href="${esc(r.outfitPageUrl || OUTFITS_URL)}" target="_blank" rel="noreferrer">Source</a></p></section>`;
  }

  // ---------- rendering: result card ----------
  function renderResult() {
    const r = st.roll, el = $('result');
    if (!r) {
      const on = DATA.challenges.filter((c) => chOn(st.settings, c.id));
      el.innerHTML = `<section class="card empty"><h2 class="heading">Spin for a subject</h2>` +
        `<p class="small muted">The wheel picks a franchise. You get one character from it, with a reference image.</p>` +
        (on.length ? `<p class="small mt4" style="margin-top:1rem">This spin will also roll ${esc(on.map((c) => c.label.toLowerCase()).join(', '))}.</p>`
          : `<p class="small muted" style="margin-top:1rem">Challenges are off. Switch them on if you want a pose, a dramatic pose, a Filmgrab still, a photo from Pose ideas, a horror pose, a meme pose, an outfit, a palette, a timer, or a medium.</p>`) + `</section>`;
      return;
    }
    const url = st.urls[r.id] || null;
    const busy = st.busy || st.spinning;
    const fact = (label, value) => `<p class="fact"><span class="muted">${label}. </span>${esc(value)}</p>`;
    let h = `<section class="card roomy" aria-live="polite"><p class="xs muted upper">${esc(r.category.label)} · ${esc(r.franchise.name)}</p>` +
      `<h2 class="heading char-name">${esc(r.character.name)}</h2>` +
      `<div class="frame mt4">${imgHTML(r.character.imageUrl, r.character.name, 'img-main')}</div>` +
      `<p class="xs muted mt2">Reference image. <a href="${esc(r.character.sourceUrl)}" target="_blank" rel="noreferrer">Source</a></p><div class="facts mt4">`;
    if (r.pose) h += fact('Pose', r.pose);
    if (r.dramaticPose) h += fact('Dramatic pose', r.dramaticPose);
    if (r.filmgrabFilm) h += fact('Filmgrab', r.filmgrabFilm);
    if (r.timeLimit) h += fact('Time limit', r.timeLimit);
    if (r.medium) h += fact('Medium', r.medium);
    if (r.palette) {
      h += `<div class="palette-box"><p class="xs muted upper">Limited colour palette</p><p class="small mt1" style="font-weight:500">${esc(r.palette.name)}</p><div class="swatches">` +
        r.palette.colors.map((c) => `<span class="swatch"><span style="background:${c}" role="img" aria-label="${c}" title="${c}"></span><span>${c}</span></span>`).join('') + `</div></div>`;
    }
    h += `</div><div class="actions mt5">`;
    if (r.drawnAt) {
      h += `<p class="small">Drawn <time datetime="${r.drawnAt}">${fmtDate(r.drawnAt)}</time><span class="muted"> · ${fmtTime(r.drawnAt)}</span></p>` +
        `<label class="btn">${url ? 'Replace drawing' : 'Upload drawing'}<input type="file" accept="image/*" class="sr-only" data-upload="${esc(r.id)}"></label>`;
    } else {
      h += `<button type="button" class="btn primary" data-act="drew"${busy ? ' disabled' : ''}>I drew this</button><p class="xs muted">Saved, with the date, when you mark it drawn.</p>`;
    }
    h += `</div>`;
    if (url) h += `<div class="mt4"><p class="xs muted upper" style="margin-bottom:.5rem">Your drawing</p><img src="${url}" alt="Drawing of ${esc(r.character.name)}" class="drawing-big"></div>`;
    el.innerHTML = h + `</section>`;
  }

  function renderCompanions() {
    const r = st.roll, el = $('companions');
    if (!r || !st.extras.length) { el.innerHTML = ''; return; }
    el.innerHTML = `<section class="card">${companionsHTML({ name: r.character.name, imageUrl: r.character.imageUrl }, st.extras, true)}</section>`;
  }

  // ---------- rendering: past draws ----------
  function drawDetail(d) {
    const parts = [d.pose, d.dramaticPose ? `Dramatic pose: ${d.dramaticPose}` : null, d.filmgrabFilm ? `Filmgrab: ${d.filmgrabFilm}` : null,
      d.horrorImageUrl ? 'Horror pose' : null, d.memeImageUrl ? 'Meme pose' : null, d.outfitImageUrl ? 'Outfit' : null, d.timeLimit, d.medium].filter(Boolean).join(' · ');
    if (parts) return `<p class="xs muted mt1 trunc">${esc(parts)}</p>`;
    return d.creatureImageUrl || d.pinterestImageUrl ? '' : `<p class="xs muted mt1 trunc">No extra challenge</p>`;
  }
  function renderPast() {
    const el = $('past');
    let h = `<div class="past-head"><h2>Past draws</h2><span class="row-links" style="margin:0">` +
      `<button type="button" data-act="backup">Back up</button><label>Restore<input type="file" accept="application/json,.json" class="sr-only" id="restore-input"></label></span></div>`;
    if (!st.draws.length) {
      h += `<p class="small muted mt2">Nothing saved yet. Mark a spin as drawn, or use Upload a drawing, and it stays here with the date.</p>`;
    } else {
      h += `<ul>` + st.draws.map((d) => {
        const url = st.urls[d.id];
        return `<li>${imgHTML(url || d.characterImageUrl, url ? `Drawing of ${d.characterName}` : d.characterName, 'thumb')}<div class="info">` +
          `<p class="name trunc">${esc(d.characterName)}</p>` +
          `<p class="xs muted trunc">${esc(d.franchiseName)} · <time datetime="${d.drawnAt}">${fmtDate(d.drawnAt)}</time> · ${fmtTime(d.drawnAt)}</p>` +
          (d.franchiseId === 'saved-drawing' ? '' : drawDetail(d)) +
          (d.extraCharacters?.length || d.outfitImageUrl ? `<div class="extras-row">${(d.extraCharacters || []).map((e) => imgHTML(e.characterImageUrl, e.characterName, 'thumb-sm')).join('')}` +
            (d.outfitImageUrl ? `<a href="${esc(d.outfitPageUrl || OUTFITS_URL)}" target="_blank" rel="noreferrer" title="Outfit">${imgHTML(d.outfitImageUrl, 'Outfit', 'thumb-sm')}</a>` : '') + `</div>` : '') +
          (d.palette ? `<span class="mini-sw">${d.palette.colors.map((c) => `<span style="background:${c}" title="${esc(d.palette.name)} ${c}" aria-label="${c}"></span>`).join('')}</span>` : '') +
          `<div class="row-links"><label>${url ? 'Replace drawing' : 'Upload drawing'}<input type="file" accept="image/*" class="sr-only" data-upload="${esc(d.id)}"></label>` +
          `<button type="button" data-remove="${esc(d.id)}">Remove</button></div></div></li>`;
      }).join('') + `</ul>`;
    }
    el.innerHTML = h;
  }

  function renderAll() { syncSidebar(); renderWheel(); renderShot(); renderOutfit(); renderResult(); renderCompanions(); renderPast(); }

  // ---------- events ----------
  $('spin').addEventListener('click', spin);
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-act],[data-add],[data-reroll-extra],[data-remove]');
    if (!t || t.disabled) return;
    if (t.dataset.act === 'reroll-shot') rerollShot();
    else if (t.dataset.act === 'reroll-outfit') rerollOutfit();
    else if (t.dataset.act === 'drew') markDrawn();
    else if (t.dataset.act === 'backup') exportBackup();
    else if (t.dataset.add) addCompanion(t.dataset.add);
    else if (t.dataset.rerollExtra) rerollExtra(t.dataset.rerollExtra);
    else if (t.dataset.remove) removeDraw(t.dataset.remove);
  });
  document.addEventListener('change', (e) => {
    const input = e.target;
    if (!(input instanceof HTMLInputElement) || input.type !== 'file') return;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (input.id === 'save-completed-drawing') uploadStandalone(file);
    else if (input.id === 'restore-input') importBackup(file);
    else if (input.dataset.upload) attachDrawing(input.dataset.upload, file);
  });

  // ---------- start ----------
  buildSidebar();
  (async () => {
    st.settings = await loadSettings();
    try {
      st.draws = await loadDraws();
      for (const d of st.draws) if (d.drawing) setUrl(d.id, d.drawing);
    } catch {
      setStorageError('This browser blocked saved data. You can still spin, but it will not stick.');
    }
    const shot = rollShot(st.settings, null);
    if (hasShot(shot)) st.shot = shot;
    renderAll();
  })();
})();
