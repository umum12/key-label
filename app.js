'use strict';
/* KEY LABEL GENERATOR — PWA
   Semua ukuran label dirender dalam satuan cm (CSS) sehingga cetak 1:1.
   Tanpa backend: pengaturan di localStorage, logo di IndexedDB. */
(function () {
  // ---------- util ----------
  const PX_CM = 96 / 2.54;
  const LS_KEY = 'klg:state:v1';
  const APP_TITLE = 'Key Label Generator';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const ic = n => `<svg class="ic" aria-hidden="true"><use href="#i-${n}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = n => String(Math.round(n * 100) / 100).replace('.', ',');
  const r4 = n => Math.round(n * 10000) / 10000;
  const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? a : a[k]), o);
  const setPath = (o, p, v) => { const ks = p.split('.'); const last = ks.pop(); ks.reduce((a, k) => a[k], o)[last] = v; };

  // ---------- konfigurasi ----------
  const FONTS = {
    'roboto-condensed': { name: 'Roboto Condensed', fam: 'Roboto Condensed', css: "'Roboto Condensed','Arial Narrow',Arial,sans-serif" },
    'oswald': { name: 'Oswald', fam: 'Oswald', css: "'Oswald','Arial Narrow',Arial,sans-serif" },
    'barlow': { name: 'Barlow Condensed', fam: 'Barlow Condensed', css: "'Barlow Condensed','Arial Narrow',Arial,sans-serif" },
    'archivo': { name: 'Archivo (tegas)', fam: 'Archivo', css: "'Archivo',Arial,Helvetica,sans-serif" },
    'open-sans': { name: 'Open Sans', fam: 'Open Sans', css: "'Open Sans',Arial,Helvetica,sans-serif" },
    'montserrat': { name: 'Montserrat', fam: 'Montserrat', css: "'Montserrat',Arial,Helvetica,sans-serif" },
    'mono': { name: 'Roboto Mono', fam: 'Roboto Mono', css: "'Roboto Mono',Consolas,'Courier New',monospace" },
    'system': { name: 'Sistem (Arial)', fam: null, css: 'Arial,Helvetica,sans-serif' }
  };
  const PAPERS = { A5: [14.8, 21], A4: [21, 29.7] };

  const defaults = () => ({
    v: 1,
    tab: 'head',
    paper: { size: 'A5', w: 14.8, h: 21, orient: 'portrait', margin: 0.8, gap: 0.3, mode: 'single' },
    head: { w: 1, h: 0.8, border: 'rounded', stroke: 0.4, font: 'roboto-condensed', bold: true, copies: 1,
      texts: '1.R1\n1.R2' },
    ring: { w: 3.2, h: 1.3, border: 'rounded', stroke: 0.6, font: 'oswald', bold: true,
      fontFoot: 'roboto-condensed', boldFoot: true, logoPct: 28, footPct: 15, active: 0,
      items: [{ main: 'X 1312 XZZ', foot: 'Mobil Pejabat', qty: 1 }] }
  });

  function merge(base, src) {
    if (!src || typeof src !== 'object') return base;
    for (const k in base) {
      if (!(k in src)) continue;
      if (base[k] && typeof base[k] === 'object' && !Array.isArray(base[k])) base[k] = merge(base[k], src[k]);
      else base[k] = src[k];
    }
    return base;
  }
  // font impor dimuat belakangan (async), jadi kuncinya 'imp:<id>' dipertahankan dulu
  function normFont(k, def) {
    if (k === 'handelson') return 'imp:legacy';
    return (FONTS[k] || String(k).indexOf('imp:') === 0) ? k : def;
  }
  function load() {
    let s = defaults();
    try { s = merge(s, JSON.parse(localStorage.getItem(LS_KEY))); } catch (e) { /* abaikan */ }
    if (!Array.isArray(s.ring.items) || !s.ring.items.length) s.ring.items = defaults().ring.items;
    if (!(s.ring.active >= 0 && s.ring.active < s.ring.items.length)) s.ring.active = 0;
    s.head.font = normFont(s.head.font, 'roboto-condensed');
    s.ring.font = normFont(s.ring.font, 'oswald');
    s.ring.fontFoot = normFont(s.ring.fontFoot, 'roboto-condensed');
    return s;
  }

  let state = load();
  let logo = null; // { blob, url }
  let saveT = 0;
  const save = () => {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { localStorage.setItem(LS_KEY, JSON.stringify(state)); } catch (e) { /* penuh/diblokir */ } }, 250);
  };

  // ---------- IndexedDB (logo) ----------
  const idb = {
    open() {
      return new Promise((res, rej) => {
        const r = indexedDB.open('klg', 1);
        r.onupgradeneeded = () => r.result.createObjectStore('kv');
        r.onsuccess = () => res(r.result);
        r.onerror = () => rej(r.error);
      });
    },
    async run(mode, fn) {
      const db = await this.open();
      return new Promise((res, rej) => {
        const q = fn(db.transaction('kv', mode).objectStore('kv'));
        q.onsuccess = () => res(q.result);
        q.onerror = () => rej(q.error);
      });
    },
    get(k) { return this.run('readonly', s => s.get(k)); },
    set(k, v) { return this.run('readwrite', s => s.put(v, k)); },
    del(k) { return this.run('readwrite', s => s.delete(k)); }
  };

  // ---------- pengukuran teks & render label ----------
  const ctx = document.createElement('canvas').getContext('2d');
  const fontCss = k => (FONTS[k] || FONTS.system).css;

  // ukuran font (cm) terbesar yang muat dalam maxW x maxH
  function fit(text, weight, css, maxW, maxH) {
    ctx.font = weight + ' 100px ' + css;
    const w = ctx.measureText(text || 'M').width / 100; // lebar per 1 satuan font-size
    const byW = w > 0 ? maxW / w : maxH;
    return Math.max(0.05, Math.min(byW, maxH));
  }

  function metrics(c) {
    const t = c.stroke / 10;
    const minSide = Math.min(c.w, c.h);
    const radius = c.border === 'rounded' ? Math.min(minSide * 0.3, minSide / 2) : 0;
    const pad = Math.max(0.03, minSide * 0.06);
    const hInset = radius * 0.2;
    return {
      t, radius, pad, hInset,
      innerW: Math.max(0.05, c.w - 2 * t - 2 * pad - 2 * hInset),
      innerH: Math.max(0.05, c.h - 2 * t - 2 * pad)
    };
  }
  const boxStyle = (c, m) =>
    `width:${c.w}cm;height:${c.h}cm;border:${c.stroke}mm solid #000;border-radius:${r4(m.radius)}cm;padding:${r4(m.pad)}cm ${r4(m.pad + m.hInset)}cm;`;

  function headLines() {
    return state.head.texts.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  }

  // semua label kepala kunci memakai ukuran huruf yang sama (yang terkecil agar semua muat)
  function headFactory(lines) {
    const c = state.head, m = metrics(c), css = fontCss(c.font), wt = c.bold ? 700 : 400;
    let fs = Infinity;
    new Set(lines).forEach(t => { fs = Math.min(fs, fit(t, wt, css, m.innerW, m.innerH)); });
    if (!isFinite(fs)) fs = fit('1.R1', wt, css, m.innerW, m.innerH);
    const box = boxStyle(c, m);
    return (t, pos) =>
      `<div class="lb" style="${box}${pos || ''}"><div class="t" style="font:${wt} ${r4(fs)}cm/1 ${css}">${esc(t)}</div></div>`;
  }

  // key ring: tiap item menyesuaikan ukuran teksnya sendiri
  function ringFactory() {
    const c = state.ring, m = metrics(c);
    const cssM = fontCss(c.font), wM = c.bold ? 700 : 400;
    const cssF = fontCss(c.fontFoot), wF = c.boldFoot ? 700 : 400;
    const box = boxStyle(c, m);
    const hasLogo = !!logo;
    const logoH = hasLogo ? Math.min(c.h * c.logoPct / 100, m.innerH * 0.7) : 0;
    const cache = new Map();
    return (it, pos) => {
      const main = (it.main || '').trim(), foot = (it.foot || '').trim();
      const key = main + '\u0000' + foot;
      let inner = cache.get(key);
      if (!inner) {
        const parts = (hasLogo ? 1 : 0) + (main ? 1 : 0) + (foot ? 1 : 0);
        const g = m.innerH * 0.03;
        const footMax = c.h * c.footPct / 100;
        const footFs = foot ? fit(foot, wF, cssF, m.innerW, footMax) : 0;
        const footH = foot ? footFs * 1.15 : 0;
        let h = '';
        let mainH = m.innerH - logoH - footH - g * Math.max(0, parts - 1);
        mainH = Math.max(mainH, m.innerH * 0.2);
        if (hasLogo) h += `<img src="${logo.url}" alt="" style="width:${r4(m.innerW)}cm;height:${r4(logoH)}cm">`;
        if (main) {
          const fs = fit(main, wM, cssM, m.innerW, mainH);
          h += `<div class="zone" style="height:${r4(mainH)}cm;font:${wM} ${r4(fs)}cm/1 ${cssM}">${esc(main)}</div>`;
        }
        if (foot) h += `<div class="zone" style="font:${wF} ${r4(footFs)}cm/1.15 ${cssF}">${esc(foot)}</div>`;
        inner = `<div class="stack" style="gap:${r4(g)}cm">${h}</div>`;
        cache.set(key, inner);
      }
      return `<div class="lb" style="${box}${pos || ''}">${inner}</div>`;
    };
  }

  // ---------- layout kertas ----------
  function paperSize() {
    const p = state.paper;
    let w = p.w, h = p.h;
    if (p.size !== 'custom') {
      const a = Math.min(w, h), b = Math.max(w, h);
      [w, h] = p.orient === 'landscape' ? [b, a] : [a, b];
    }
    return { w, h };
  }
  const cfgOf = k => (k === 'head' ? state.head : state.ring);
  function itemsOf(kind) {
    const out = [];
    if (kind === 'head') {
      const copies = Math.max(1, Math.round(state.head.copies || 1));
      headLines().forEach(t => { for (let i = 0; i < copies; i++) out.push(t); });
      return out;
    }
    state.ring.items.forEach(it => {
      if (!((it.main || '').trim() || (it.foot || '').trim())) return;
      for (let i = 0; i < Math.max(1, Math.round(it.qty || 1)); i++) out.push(it);
    });
    return out;
  }
  const kindsToPrint = () => (state.paper.mode === 'both' ? ['head', 'ring'] : [state.tab]);
  const liteGroups = () => kindsToPrint()
    .map(k => ({ kind: k, cfg: cfgOf(k), n: itemsOf(k).length })).filter(g => g.n > 0);
  function buildGroup(kind) {
    if (kind === 'head') {
      const lines = headLines();
      return { kind, cfg: state.head, items: itemsOf('head'), make: headFactory(lines), name: 'Label Kepala Kunci' };
    }
    return { kind, cfg: state.ring, items: itemsOf('ring'), make: ringFactory(), name: 'Label Key Ring' };
  }

  // Penyusun halaman: tiap kelompok label mulai di baris baru, label disusun kiri→kanan,
  // lanjut ke baris/halaman berikutnya bila tidak muat. Ukuran label tidak pernah diubah.
  function pack(groups) {
    const { w: pw, h: ph } = paperSize();
    const m = state.paper.margin, g = state.paper.gap, eps = 1e-6;
    const aw = pw - 2 * m, ah = ph - 2 * m;
    for (const gr of groups) {
      if (gr.cfg.w > aw + eps || gr.cfg.h > ah + eps) return { error: true, pw, ph };
    }
    const pages = [[]];
    let x = 0, y = 0, rh = 0;
    groups.forEach((gr, gi) => {
      if (x > 0) { y += rh + g; x = 0; rh = 0; }
      const w = gr.cfg.w, h = gr.cfg.h;
      for (let k = 0; k < gr.n; k++) {
        if (x > 0 && x + w > aw + eps) { y += rh + g; x = 0; rh = 0; }
        if (y + h > ah + eps) { pages.push([]); x = 0; y = 0; rh = 0; }
        pages[pages.length - 1].push({ gi, k, x: m + x, y: m + y });
        x += w + g; rh = Math.max(rh, h);
      }
    });
    return { pw, ph, pages };
  }

  // ---------- preview ----------
  const scaled = (html, w, h, s) =>
    `<div class="pv" style="width:${r4(w * PX_CM * s)}px;height:${r4(h * PX_CM * s)}px"><div class="pv-in" style="width:${w}cm;height:${h}cm;transform:scale(${r4(s)})">${html}</div></div>`;

  function previewHead() {
    const el = $('#headPreview'), c = state.head;
    $('#headDim').textContent = `${fmt(c.w)} × ${fmt(c.h)} cm`;
    const lines = headLines();
    if (!lines.length) { el.innerHTML = '<div class="empty">Ketik teks label di bawah</div>'; return; }
    const cw = (el.clientWidth || window.innerWidth - 60) - 28;
    const s = Math.min(96 / (c.w * PX_CM), cw / (c.w * PX_CM), 150 / (c.h * PX_CM));
    const make = headFactory(lines);
    const shown = lines.slice(0, 12);
    el.innerHTML = shown.map(t => scaled(make(t), c.w, c.h, s)).join('') +
      (lines.length > 12 ? `<div class="more">+${lines.length - 12} lagi</div>` : '');
  }
  function previewRing() {
    const el = $('#ringPreview'), c = state.ring;
    $('#ringDim').textContent = `${fmt(c.w)} × ${fmt(c.h)} cm`;
    const it = state.ring.items[c.active] || state.ring.items[0];
    const cw = (el.clientWidth || window.innerWidth - 60) - 24;
    const s = Math.min(Math.min(340, cw) / (c.w * PX_CM), 200 / (c.h * PX_CM));
    el.innerHTML = scaled(ringFactory()(it), c.w, c.h, s);
  }

  function updateSummary() {
    const gs = liteGroups();
    const n = gs.reduce((s, g) => s + g.n, 0);
    const res = pack(gs);
    let t;
    if (res.error) t = `<span class="warn">${ic('alert')}Label lebih besar dari area cetak</span>`;
    else if (!n) t = 'Belum ada label';
    else if (gs.length > 1) t = `<b>${gs[0].n}</b> kepala + <b>${gs[1].n}</b> ring · ${res.pages.length} hal.`;
    else t = `<b>${n}</b> label · ${res.pages.length} halaman`;
    $('#summary').innerHTML = t;
    $('#btnGenerate').disabled = !!res.error || !n;
    if (state.tab === 'head') $('#headCount').textContent = `${headLines().length} teks → ${itemsOf('head').length} label`;
  }

  let raf = 0;
  function schedule() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      try { state.tab === 'head' ? previewHead() : previewRing(); } catch (e) { console.error(e); }
      updateSummary();
    });
  }

  // ---------- generate & hasil ----------
  let jobName = APP_TITLE;
  function generate() {
    const lite = liteGroups();
    const total = lite.reduce((s, g) => s + g.n, 0);
    if (!total) { toast('Isi teks label dulu'); return; }
    if (total > 5000) { toast('Maksimal 5000 label sekali generate'); return; }
    const res = pack(lite);
    if (res.error) { toast('Label lebih besar dari area cetak. Kecilkan label/margin atau ganti kertas.'); return; }
    const groups = lite.map(l => buildGroup(l.kind));
    const pages = res.pages.length;
    let html = '';
    res.pages.forEach((cells, p) => {
      const inner = cells.map(c => {
        const gr = groups[c.gi];
        return gr.make(gr.items[c.k], `position:absolute;left:${r4(c.x)}cm;top:${r4(c.y)}cm;`);
      }).join('');
      html += `<div class="page-tag">Halaman ${p + 1} dari ${pages}</div>` +
        `<div class="sheet-wrap" data-w="${res.pw}" data-h="${res.ph}"><div class="sheet-scale">` +
        `<div class="sheet" style="--sw:${res.pw}cm;--sh:${res.ph}cm;width:var(--sw);height:var(--sh)">${inner}</div></div></div>`;
    });
    $('#printArea').innerHTML = html;
    $('#pageStyle').textContent = `@page{size:${res.pw}cm ${res.ph}cm;margin:0}`;
    const pn = state.paper.size === 'custom' ? 'Manual' : state.paper.size;
    const parts = groups.length > 1
      ? `${groups[0].items.length} kepala kunci + ${groups[1].items.length} key ring`
      : `${total} label`;
    $('#rvInfo').textContent = `${parts} · ${pages} halaman · Kertas ${pn} (${fmt(res.pw)}×${fmt(res.ph)} cm)`;
    jobName = groups.length > 1 ? 'Label Kunci (gabungan)' : groups[0].name;
    openResult();
  }

  function fitSheets() {
    const rv = $('#resultView');
    if (rv.hidden) return;
    const avail = Math.min(rv.clientWidth - 24, 680);
    $$('.sheet-wrap').forEach(w => {
      const pw = +w.dataset.w, ph = +w.dataset.h;
      const s = avail / (pw * PX_CM);
      w.style.width = r4(pw * PX_CM * s) + 'px';
      w.style.height = r4(ph * PX_CM * s) + 'px';
      w.firstElementChild.style.transform = `scale(${r4(s)})`;
    });
  }
  function openResult() {
    $('#resultView').hidden = false;
    document.body.classList.add('result-open');
    $('#resultView').scrollTop = 0;
    try { history.pushState({ r: 1 }, ''); } catch (e) { /* abaikan */ }
    fitSheets();
  }
  function closeResult(fromPop) {
    if ($('#resultView').hidden) return;
    $('#resultView').hidden = true;
    document.body.classList.remove('result-open');
    $('#printArea').innerHTML = '';
    if (!fromPop && history.state && history.state.r) history.back();
  }
  async function doPrint() {
    try { await document.fonts.ready; } catch (e) { /* abaikan */ }
    const d = new Date();
    const ds = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    document.title = `${jobName} ${ds}`;
    window.print();
  }

  // ---------- binding form ----------
  const inferType = el => el.dataset.type || (el.type === 'checkbox' ? 'bool' : el.type === 'range' ? 'num' : 'text');

  function writeEl(el) {
    const v = getPath(state, el.dataset.bind), t = inferType(el);
    if (t === 'bool') el.checked = !!v;
    else if (t === 'num' && el.type !== 'range') el.value = fmt(v);
    else el.value = v;
  }
  function syncEls() {
    $$('[data-bind]').forEach(writeEl);
    $$('.seg').forEach(s => {
      const v = getPath(state, s.dataset.seg);
      $$('button', s).forEach(b => b.classList.toggle('on', b.dataset.v === v));
    });
    syncOut(); syncVis(); updateLogoUI();
  }
  function syncOut() {
    $$('[data-out]').forEach(o => { o.textContent = getPath(state, o.dataset.out) + (o.dataset.unit || ''); });
  }
  function syncVis() {
    $$('[data-show]').forEach(el => {
      const e = el.dataset.show;
      const neg = e.includes('!=');
      const [p, val] = e.split(neg ? '!=' : '=');
      const eq = String(getPath(state, p)) === val;
      el.hidden = neg ? eq : !eq;
    });
  }
  function changed(path) {
    if (path === 'paper.size' && PAPERS[state.paper.size]) {
      state.paper.w = PAPERS[state.paper.size][0];
      state.paper.h = PAPERS[state.paper.size][1];
      $$('[data-bind="paper.w"],[data-bind="paper.h"]').forEach(writeEl);
    }
    syncOut(); syncVis(); schedule(); save();
  }
  function bindAll() {
    $$('[data-bind]').forEach(el => {
      const path = el.dataset.bind, type = inferType(el);
      el.addEventListener('input', () => {
        let v;
        if (type === 'bool') v = el.checked;
        else if (type === 'num') {
          v = parseFloat(String(el.value).replace(',', '.'));
          const mn = parseFloat(el.dataset.min != null ? el.dataset.min : el.min);
          const mx = parseFloat(el.dataset.max != null ? el.dataset.max : el.max);
          if (!isFinite(v) || (isFinite(mn) && v < mn) || (isFinite(mx) && v > mx)) { el.classList.add('invalid'); return; }
          el.classList.remove('invalid');
        } else v = el.value;
        setPath(state, path, v);
        changed(path);
      });
      el.addEventListener('change', () => {
        if (el.classList.contains('invalid')) { el.classList.remove('invalid'); writeEl(el); }
      });
    });
    document.addEventListener('click', e => {
      const b = e.target.closest('.seg button');
      if (!b) return;
      const seg = b.parentElement, path = seg.dataset.seg;
      setPath(state, path, b.dataset.v);
      $$('button', seg).forEach(x => x.classList.toggle('on', x === b));
      changed(path);
    });
  }
  function fillFontSelects() {
    $$('select[data-fonts]').forEach(s => {
      s.innerHTML = Object.keys(FONTS).map(k => `<option value="${k}">${esc(FONTS[k].name)}</option>`).join('');
      writeEl(s);
    });
  }

  // ---------- impor font dari perangkat (.ttf / .otf / .woff / .woff2) ----------
  let fontRecs = []; // { id, name, data:ArrayBuffer } — disimpan di IndexedDB
  const fontKey = id => 'imp:' + id;
  function registerFont(rec) {
    const fam = 'KLG ' + rec.id;
    const ff = new FontFace(fam, rec.data.slice(0), { weight: '100 900' });
    return ff.load().then(() => {
      document.fonts.add(ff);
      FONTS[fontKey(rec.id)] = { name: rec.name + ' (impor)', fam, face: ff, custom: true,
        css: "'" + fam + "',Arial,Helvetica,sans-serif" };
    });
  }
  function fixFonts() {
    let ch = false;
    [['head', 'font', 'roboto-condensed'], ['ring', 'font', 'oswald'], ['ring', 'fontFoot', 'roboto-condensed']].forEach(x => {
      if (!FONTS[state[x[0]][x[1]]]) { state[x[0]][x[1]] = x[2]; ch = true; }
    });
    if (ch) save();
  }
  function renderFontList() {
    $('#fontList').innerHTML = fontRecs.length
      ? fontRecs.map(r => `<div class="font-item"><span class="font-ic">${ic('type')}</span><span class="font-name">${esc(r.name)}</span><button type="button" class="icon-btn del" data-id="${esc(r.id)}" aria-label="Hapus font ${esc(r.name)}" title="Hapus font">${ic('trash')}</button></div>`).join('')
      : '<div class="font-empty">Belum ada font impor.</div>';
  }
  function refreshFonts() { fixFonts(); renderFontList(); fillFontSelects(); schedule(); }
  const persistFonts = () => idb.set('fonts', fontRecs).catch(() => toast('Font dipakai, tetapi tidak bisa disimpan permanen'));

  async function loadFonts() {
    try {
      fontRecs = (await idb.get('fonts')) || [];
      // migrasi font Handelson Six yang diunggah di versi sebelumnya
      const old = await idb.get('font');
      if (old) {
        if (!fontRecs.some(r => r.id === 'legacy')) fontRecs.push({ id: 'legacy', name: 'Handelson Six', data: await old.arrayBuffer() });
        await idb.set('fonts', fontRecs); await idb.del('font');
      }
    } catch (e) { fontRecs = []; }
    const ok = [];
    for (const r of fontRecs) { try { await registerFont(r); ok.push(r); } catch (e) { /* file rusak: lewati */ } }
    fontRecs = ok;
    refreshFonts();
  }
  async function importFonts(files) {
    let n = 0, bad = 0;
    for (const f of files) {
      try {
        const rec = {
          id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
          name: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Font',
          data: await f.arrayBuffer()
        };
        await registerFont(rec);
        fontRecs.push(rec); n++;
      } catch (e) { bad++; }
    }
    if (n) { await persistFonts(); refreshFonts(); }
    toast(n ? `${n} font diimpor — bisa dipilih di daftar font` + (bad ? `, ${bad} gagal` : '')
            : 'File font tidak valid (gunakan .ttf, .otf, .woff, atau .woff2)');
  }
  async function deleteFont(id) {
    const rec = fontRecs.find(r => r.id === id); if (!rec) return;
    if (!confirm(`Hapus font "${rec.name}"?`)) return;
    const k = fontKey(id), ent = FONTS[k];
    if (ent) { try { document.fonts.delete(ent.face); } catch (e) { /* abaikan */ } delete FONTS[k]; }
    fontRecs = fontRecs.filter(r => r.id !== id);
    await persistFonts(); refreshFonts();
  }

  // ---------- tab ----------
  function applyTab() {
    $$('.tab').forEach(t => {
      const on = t.dataset.tab === state.tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on);
    });
    $('#panel-head').hidden = state.tab !== 'head';
    $('#panel-ring').hidden = state.tab !== 'ring';
  }

  // ---------- daftar item key ring ----------
  function renderItems() {
    const items = state.ring.items;
    $('#ringItems').innerHTML = items.map((it, i) =>
      `<div class="item${i === state.ring.active ? ' active' : ''}" data-i="${i}">
        <div class="item-top"><span class="item-no">${i + 1}</span><span class="item-live">Dipratinjau</span>
          <label class="qty-l"><span>Jumlah</span><input type="text" inputmode="numeric" class="qty" value="${it.qty || 1}" aria-label="Jumlah salinan item ${i + 1}"></label>
          <button type="button" class="icon-btn dup" aria-label="Gandakan item ${i + 1}" title="Gandakan">${ic('copy')}</button>
          <button type="button" class="icon-btn del" aria-label="Hapus item ${i + 1}" title="Hapus">${ic('trash')}</button></div>
        <label class="mini"><span>Teks utama</span>
          <input type="text" class="in-main" placeholder="mis. X 1312 XZZ" value="${esc(it.main)}" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
        <label class="mini"><span>Footer</span>
          <input type="text" class="in-foot" placeholder="mis. Mobil Pejabat" value="${esc(it.foot)}" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
      </div>`).join('');
  }
  function setActive(i) {
    if (state.ring.active === i) return;
    state.ring.active = i;
    $$('#ringItems .item').forEach((el, k) => el.classList.toggle('active', k === i));
    schedule(); save();
  }
  function bindItems() {
    const box = $('#ringItems');
    box.addEventListener('input', e => {
      const row = e.target.closest('.item'); if (!row) return;
      const i = +row.dataset.i, it = state.ring.items[i], cl = e.target.classList;
      if (cl.contains('in-main')) it.main = e.target.value;
      else if (cl.contains('in-foot')) it.foot = e.target.value;
      else if (cl.contains('qty')) it.qty = Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1));
      state.ring.active = i;
      $$('#ringItems .item').forEach((el, k) => el.classList.toggle('active', k === i));
      schedule(); save();
    });
    box.addEventListener('focusin', e => {
      const row = e.target.closest('.item'); if (row) setActive(+row.dataset.i);
    });
    box.addEventListener('click', e => {
      const row = e.target.closest('.item'); if (!row) return;
      const i = +row.dataset.i, items = state.ring.items;
      if (e.target.closest('.del')) {
        if (items.length === 1) items[0] = { main: '', foot: '', qty: 1 };
        else items.splice(i, 1);
        state.ring.active = Math.min(state.ring.active, items.length - 1);
        renderItems(); schedule(); save();
      } else if (e.target.closest('.dup')) {
        items.splice(i + 1, 0, Object.assign({}, items[i]));
        state.ring.active = i + 1;
        renderItems(); schedule(); save();
      }
    });
    $('#btnAddItem').addEventListener('click', () => {
      state.ring.items.push({ main: '', foot: '', qty: 1 });
      state.ring.active = state.ring.items.length - 1;
      renderItems(); schedule(); save();
      const last = $$('#ringItems .in-main').pop();
      if (last) { last.focus(); last.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
  }

  // ---------- logo ----------
  function updateLogoUI() {
    const th = $('#logoThumb');
    if (logo) { th.innerHTML = `<img src="${logo.url}" alt="Logo">`; }
    else { th.innerHTML = `${ic('image')}<span>Belum ada logo</span>`; }
    th.classList.toggle('has', !!logo);
    $('#btnLogoText').textContent = logo ? 'Ganti logo' : 'Unggah logo';
    $('#btnLogoDel').hidden = !logo;
  }
  function setLogo(blob) {
    if (logo) URL.revokeObjectURL(logo.url);
    logo = blob ? { blob, url: URL.createObjectURL(blob) } : null;
    updateLogoUI(); schedule();
  }
  async function onLogoFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Format harus PNG, JPG, atau WebP'); return; }
    try {
      const bmp = await createImageBitmap(file);
      const sc = Math.min(1, 800 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * sc));
      cv.height = Math.max(1, Math.round(bmp.height * sc));
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const type = file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png';
      const blob = await new Promise(r => cv.toBlob(r, type, 0.92));
      if (!blob) throw new Error('blob');
      setLogo(blob);
      try { await idb.set('logo', blob); } catch (e) { toast('Logo dipakai, tetapi tidak bisa disimpan permanen'); }
    } catch (e) { toast('Gambar tidak bisa dibaca'); }
  }

  // ---------- reset ----------
  async function resetAll() {
    if (!confirm('Kembalikan semua pengaturan ke default? Teks dan logo akan dihapus (font impor tetap tersimpan).')) return;
    state = defaults();
    setLogo(null);
    try { await idb.del('logo'); } catch (e) { /* abaikan */ }
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* abaikan */ }
    syncEls(); renderItems(); applyTab(); schedule();
    toast('Pengaturan dikembalikan ke default');
  }

  // ---------- toast ----------
  let tt = 0;
  function toast(m) {
    const t = $('#toast');
    t.textContent = m; t.classList.add('show');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), 2800);
  }

  // ---------- init ----------
  function init() {
    fillFontSelects();
    bindAll();
    bindItems();
    syncEls(); renderItems(); applyTab(); schedule();

    $$('.tab').forEach(t => t.addEventListener('click', () => {
      state.tab = t.dataset.tab; applyTab(); schedule(); save(); window.scrollTo(0, 0);
    }));
    $('#btnGenerate').addEventListener('click', generate);
    $('#btnPrint').addEventListener('click', doPrint);
    $('#btnBack').addEventListener('click', () => closeResult(false));
    $('#btnReset').addEventListener('click', resetAll);
    $('#btnLogo').addEventListener('click', () => $('#logoFile').click());
    $('#logoFile').addEventListener('change', e => { onLogoFile(e.target.files[0]); e.target.value = ''; });
    $('#btnLogoDel').addEventListener('click', async () => {
      setLogo(null); try { await idb.del('logo'); } catch (e) { /* abaikan */ }
    });

    window.addEventListener('popstate', () => closeResult(true));
    window.addEventListener('resize', () => { fitSheets(); schedule(); });
    window.addEventListener('afterprint', () => { document.title = APP_TITLE; });

    $('#btnFontImport').addEventListener('click', () => $('#fontFile').click());
    $('#fontFile').addEventListener('change', e => { importFonts(Array.from(e.target.files)); e.target.value = ''; });
    $('#fontList').addEventListener('click', e => { const b = e.target.closest('[data-id]'); if (b) deleteFont(b.dataset.id); });
    renderFontList();

    // tahap persiapan (dilaporkan ke layar loading — lihat boot.js)
    const boot = window.KLGBoot || { set() { }, ready() { } };
    boot.set(25);
    const pFonts = loadFonts();

    // logo tersimpan
    const pLogo = idb.get('logo').then(b => { if (b) setLogo(b); }).catch(() => { });

    // muat font agar pengukuran teks akurat, lalu render ulang
    let pWeb = Promise.resolve();
    if (document.fonts && document.fonts.load) {
      const loads = [];
      Object.keys(FONTS).forEach(k => {
        const f = FONTS[k].fam; if (!f) return;
        loads.push(document.fonts.load(`700 16px "${f}"`), document.fonts.load(`400 16px "${f}"`));
      });
      pWeb = Promise.allSettled(loads).then(schedule);
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', schedule);
    }
    const wait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
    pWeb = wait(pWeb, 2500); // jangan menahan aplikasi bila font web lambat/offline
    pWeb.then(() => boot.set(55));
    Promise.allSettled([pFonts, pLogo]).then(() => boot.set(85));
    Promise.allSettled([pWeb, pFonts, pLogo]).then(() => { schedule(); boot.ready(); });

    // PWA
    let deferred = null;
    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#btnInstall').hidden = false; });
    $('#btnInstall').addEventListener('click', async () => {
      if (!deferred) return;
      deferred.prompt(); await deferred.userChoice.catch(() => { });
      deferred = null; $('#btnInstall').hidden = true;
    });
    window.addEventListener('appinstalled', () => { $('#btnInstall').hidden = true; });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(() => { });
    }
  }
  init();
})();
