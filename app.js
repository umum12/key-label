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
    paper: { size: 'A5', w: 14.8, h: 21, orient: 'portrait', margin: 0.8, gap: 0.3 },
    layout: { include: { head: true, ring: true, photo: true }, arrange: 'auto' },
    photos: [],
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
    if (['head', 'ring', 'photo', 'layout'].indexOf(s.tab) < 0) s.tab = 'head';
    if (['auto', 'order'].indexOf(s.layout.arrange) < 0) s.layout.arrange = 'auto';
    s.photos = (Array.isArray(s.photos) ? s.photos : []).filter(p => p && typeof p.id === 'string' &&
      isFinite(p.nw) && isFinite(p.nh) && p.nw > 0 && p.nh > 0 && isFinite(p.w) && isFinite(p.h) && p.w > 0 && p.h > 0)
      .map(p => ({ id: p.id, name: String(p.name || 'Foto'), nw: p.nw, nh: p.nh, w: p.w, h: p.h,
        fit: p.fit === 'fit' ? 'fit' : 'fill', zoom: Math.min(4, Math.max(1, +p.zoom || 1)),
        ox: Math.min(1, Math.max(-1, +p.ox || 0)), oy: Math.min(1, Math.max(-1, +p.oy || 0)),
        qty: Math.min(500, Math.max(1, Math.round(+p.qty || 1))) }));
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
  const TAB_TITLE = { head: 'Kepala Kunci', ring: 'Label Key Ring', photo: 'Foto ke PDF', layout: 'Print Layout' };
  const TABS = ['head', 'ring', 'photo', 'layout'];
  const photoURLs = new Map(); // id → blob URL (blob-nya di IndexedDB)
  const photoById = id => state.photos.find(p => p.id === id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  function itemsOf(kind) {
    const out = [];
    if (kind === 'head') {
      const copies = Math.max(1, Math.round(state.head.copies || 1));
      headLines().forEach(t => { for (let i = 0; i < copies; i++) out.push(t); });
    } else if (kind === 'ring') {
      state.ring.items.forEach(it => {
        if (!((it.main || '').trim() || (it.foot || '').trim())) return;
        for (let i = 0; i < Math.max(1, Math.round(it.qty || 1)); i++) out.push(it);
      });
    } else {
      state.photos.forEach(p => {
        if (!photoURLs.has(p.id)) return;
        for (let i = 0; i < Math.max(1, Math.round(p.qty || 1)); i++) out.push(p);
      });
    }
    return out;
  }
  const dimOf = (kind, it) => (kind === 'head' ? state.head : kind === 'ring' ? state.ring : it);

  // Urutan kelompok: Auto Arrange menaruh yang terbesar dulu agar sisa ruang terisi label kecil.
  const arrangeFor = tab => ((tab === 'head' || tab === 'ring') ? 'order' : state.layout.arrange);
  function kindsFor(tab, arrange) {
    if (tab !== 'layout') return [tab];
    return (arrange === 'auto' ? ['photo', 'ring', 'head'] : ['head', 'ring', 'photo']).filter(k => state.layout.include[k]);
  }

  // Rencana cetak: kelompok → elemen → posisi tiap elemen per halaman.
  function plan(tab, o) {
    o = o || {};
    const arrange = o.arrange || arrangeFor(tab);
    const groups = kindsFor(tab, arrange).map(kind => {
      let items = itemsOf(kind);
      if (o.exclude && kind === 'photo') items = items.filter(p => p.id !== o.exclude);
      return { kind, items };
    }).filter(g => g.items.length);
    const els = [];
    groups.forEach((gr, gi) => gr.items.forEach((it, k) => {
      const d = dimOf(gr.kind, it);
      els.push({ gi, k, w: d.w, h: d.h });
    }));
    return { tab, arrange, groups, els, total: els.length, res: pack(els, arrange) };
  }

  // Ukuran elemen tidak pernah diubah; hanya posisinya yang dihitung.
  function pack(els, arrange) {
    const { w: pw, h: ph } = paperSize();
    const m = state.paper.margin, g = state.paper.gap;
    const aw = pw - 2 * m, ah = ph - 2 * m;
    if (aw <= 0 || ah <= 0) return { error: 'area', pw, ph };
    const U = 100, maxW = Math.floor(aw * U + 1e-6), maxH = Math.floor(ah * U + 1e-6);
    for (const e of els) {
      if (Math.ceil(e.w * U - 1e-6) > maxW || Math.ceil(e.h * U - 1e-6) > maxH) return { error: 'size', pw, ph };
    }
    return arrange === 'auto' ? packAuto(els, pw, ph, m, g, aw, ah) : packOrder(els, pw, ph, m, g, aw, ah);
  }

  // Berurutan: tiap kelompok mulai di baris baru, kiri→kanan, lalu baris/halaman berikutnya.
  function packOrder(els, pw, ph, m, g, aw, ah) {
    const eps = 1e-6, pages = [[]];
    let x = 0, y = 0, rh = 0, lastG = -1;
    els.forEach(e => {
      if (e.gi !== lastG) { if (x > 0) { y += rh + g; x = 0; rh = 0; } lastG = e.gi; }
      if (x > 0 && x + e.w > aw + eps) { y += rh + g; x = 0; rh = 0; }
      if (y + e.h > ah + eps) { pages.push([]); x = 0; y = 0; rh = 0; }
      pages[pages.length - 1].push({ gi: e.gi, k: e.k, x: r4(m + x), y: r4(m + y) });
      x += e.w + g; rh = Math.max(rh, e.h);
    });
    return { pw, ph, pages, free: null };
  }

  // Auto Arrange: MaxRects (posisi paling atas-kiri). Satuan bulat 0,01 cm agar tidak ada selisih desimal;
  // setiap elemen "digemukkan" sebesar jarak antarlabel sehingga jarak otomatis terjaga.
  function bestPos(free, w, h) {
    let best = null;
    for (const r of free) {
      if (r.w >= w && r.h >= h && (!best || r.y < best.y || (r.y === best.y && r.x < best.x))) best = r;
    }
    return best && { x: best.x, y: best.y };
  }
  function placeRect(free, x, y, w, h) {
    const out = [];
    for (const r of free) {
      if (x >= r.x + r.w || x + w <= r.x || y >= r.y + r.h || y + h <= r.y) { out.push(r); continue; }
      if (x > r.x) out.push({ x: r.x, y: r.y, w: x - r.x, h: r.h });
      if (x + w < r.x + r.w) out.push({ x: x + w, y: r.y, w: r.x + r.w - (x + w), h: r.h });
      if (y > r.y) out.push({ x: r.x, y: r.y, w: r.w, h: y - r.y });
      if (y + h < r.y + r.h) out.push({ x: r.x, y: y + h, w: r.w, h: r.y + r.h - (y + h) });
    }
    const keep = [];
    for (let i = 0; i < out.length; i++) {
      const a = out[i];
      let inside = false;
      for (let j = 0; j < out.length && !inside; j++) {
        if (i === j) continue;
        const b = out[j];
        if (a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h &&
          (a.x !== b.x || a.y !== b.y || a.w !== b.w || a.h !== b.h || j < i)) inside = true;
      }
      if (!inside) keep.push(a);
    }
    free.length = 0;
    keep.forEach(r => free.push(r));
  }
  function packAuto(els, pw, ph, m, g, aw, ah) {
    const U = 100, G = Math.round(g * U);
    const AW = Math.floor(aw * U + 1e-6) + G, AH = Math.floor(ah * U + 1e-6) + G;
    const pages = [];
    const newPage = () => { const p = { free: [{ x: 0, y: 0, w: AW, h: AH }], cells: [] }; pages.push(p); return p; };
    for (const e of els) {
      const w = Math.ceil(e.w * U - 1e-6) + G, h = Math.ceil(e.h * U - 1e-6) + G;
      let pos = null, pg = null;
      for (const p of pages) { pos = bestPos(p.free, w, h); if (pos) { pg = p; break; } }
      if (!pos) { pg = newPage(); pos = bestPos(pg.free, w, h); }
      if (!pos) return { error: 'size', pw, ph };
      placeRect(pg.free, pos.x, pos.y, w, h);
      pg.cells.push({ gi: e.gi, k: e.k, x: r4(m + pos.x / U), y: r4(m + pos.y / U) });
    }
    if (!pages.length) newPage();
    let best = null; // sisa ruang kosong terbesar (untuk saran ukuran foto)
    pages.forEach((p, i) => p.free.forEach(r => {
      const fw = (r.w - G) / U, fh = (r.h - G) / U;
      if (fw > 0 && fh > 0 && (!best || fw * fh > best.w * best.h)) best = { w: fw, h: fh, page: i + 1 };
    }));
    return { pw, ph, pages: pages.map(p => p.cells), free: best };
  }

  // geometri foto di dalam bingkai (cm): "isi" = menutupi bingkai (di-crop), "muat" = utuh
  function photoGeom(p) {
    const W = p.w, H = p.h, r = p.nw / p.nh, isFit = p.fit === 'fit';
    let iw, ih;
    if (isFit) { if (r > W / H) { iw = W; ih = W / r; } else { ih = H; iw = H * r; } }
    else { const z = Math.max(1, p.zoom || 1); if (r > W / H) { ih = H * z; iw = ih * r; } else { iw = W * z; ih = iw / r; } }
    const ox = isFit ? 0 : (p.ox || 0), oy = isFit ? 0 : (p.oy || 0);
    return { iw, ih, left: (W - iw) / 2 + ox * (iw - W) / 2, top: (H - ih) / 2 + oy * (ih - H) / 2 };
  }
  const photoImgStyle = p => {
    const g = photoGeom(p);
    return `left:${r4(g.left / p.w * 100)}%;top:${r4(g.top / p.h * 100)}%;width:${r4(g.iw / p.w * 100)}%;height:${r4(g.ih / p.h * 100)}%;`;
  };
  function photoFactory() {
    return (p, pos) =>
      `<div class="lb pf" style="width:${p.w}cm;height:${p.h}cm;${pos || ''}"><img src="${photoURLs.get(p.id)}" alt="" draggable="false" style="${photoImgStyle(p)}"></div>`;
  }
  const makerFor = kind => (kind === 'head' ? headFactory(headLines()) : kind === 'ring' ? ringFactory() : photoFactory());

  // HTML lembar kertas (dipakai preview Layout dan halaman hasil → keduanya identik)
  function sheetsHTML(pl) {
    const makers = pl.groups.map(g => makerFor(g.kind));
    const { res } = pl, n = res.pages.length;
    return res.pages.map((cells, p) => {
      const inner = cells.map(c =>
        makers[c.gi](pl.groups[c.gi].items[c.k], `position:absolute;left:${r4(c.x)}cm;top:${r4(c.y)}cm;`)).join('');
      return `<div class="page-tag">Halaman ${p + 1} dari ${n}</div>` +
        `<div class="sheet-wrap" data-w="${res.pw}" data-h="${res.ph}"><div class="sheet-scale">` +
        `<div class="sheet" style="--sw:${res.pw}cm;--sh:${res.ph}cm;width:var(--sw);height:var(--sh)">${inner}</div></div></div>`;
    }).join('');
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

  function paperLabel() {
    const s = paperSize(), p = state.paper;
    return `${p.size === 'custom' ? 'Manual' : p.size} · ${fmt(s.w)}×${fmt(s.h)} cm · margin ${fmt(p.margin)} cm`;
  }

  function updateSummary(pl) {
    const tab = state.tab, res = pl.res;
    const noun = tab === 'photo' ? 'foto' : tab === 'layout' ? 'elemen' : 'label';
    let t;
    if (!pl.total) t = tab === 'photo' ? 'Belum ada foto' : tab === 'layout' ? 'Aktifkan isi cetakan yang berisi' : 'Belum ada label';
    else if (res.error) t = `<span class="warn">${ic('alert')}${res.error === 'area' ? 'Margin terlalu besar untuk kertas ini' : 'Ada elemen lebih besar dari area cetak'}</span>`;
    else t = `<b>${pl.total}</b> ${noun} · ${res.pages.length} halaman`;
    $('#summary').innerHTML = t;
    $('#btnGenerate').disabled = !pl.total || !!res.error;
    if (tab === 'head') $('#headCount').textContent = `${headLines().length} teks → ${itemsOf('head').length} label`;
    if (tab === 'layout') {
      $('#cntHead').textContent = `${itemsOf('head').length} label`;
      $('#cntRing').textContent = `${itemsOf('ring').length} label`;
      $('#cntPhoto').textContent = `${itemsOf('photo').length} foto`;
    }
    const pi = paperLabel();
    $$('.paper-info').forEach(el => { el.textContent = pi; });
  }

  function renderLayoutPreview(pl) {
    const box = $('#layoutPreview'), info = $('#layoutInfo'), free = $('#layoutFree');
    if (!pl.total || pl.res.error) {
      info.textContent = '';
      free.hidden = true;
      box.innerHTML = `<div class="empty-state">${ic(pl.res.error && pl.total ? 'alert' : 'layers')}<b>${pl.total ? 'Tidak bisa menyusun halaman' : 'Belum ada yang disusun'}</b>` +
        `<span>${pl.total ? 'Ada elemen yang lebih besar dari area cetak. Kecilkan ukurannya atau ganti kertas/margin.' : 'Aktifkan Kepala Kunci, Key Ring, atau Foto di atas.'}</span></div>`;
      return;
    }
    info.textContent = `${pl.total} elemen · ${pl.res.pages.length} hal.`;
    box.innerHTML = sheetsHTML(pl);
    fitSheets(box, Math.max(220, box.clientWidth - 24));
    const f = pl.res.free;
    free.hidden = !f || pl.arrange !== 'auto';
    if (f) free.innerHTML = `${ic('maximize')}<span>Sisa ruang kosong terbesar: <b>${fmt(Math.floor(f.w * 10 + 1e-6) / 10)} × ${fmt(Math.floor(f.h * 10 + 1e-6) / 10)} cm</b> (hal. ${f.page})</span>`;
  }

  let raf = 0;
  function schedule() {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      let pl;
      try {
        pl = plan(state.tab);
        if (state.tab === 'head') previewHead();
        else if (state.tab === 'ring') previewRing();
        else if (state.tab === 'layout') renderLayoutPreview(pl);
        else flagOversize();
        updateSummary(pl);
      } catch (e) { console.error(e); }
    });
  }

  // ---------- generate & hasil ----------
  let jobName = APP_TITLE;
  const JOB_NAME = { head: 'Label Kepala Kunci', ring: 'Label Key Ring', photo: 'Foto ke PDF', layout: 'Print Layout' };
  function generate() {
    const pl = plan(state.tab);
    if (!pl.total) { toast(state.tab === 'photo' ? 'Tambahkan foto dulu' : state.tab === 'layout' ? 'Aktifkan isi cetakan yang berisi' : 'Isi teks label dulu'); return; }
    if (pl.total > 5000) { toast('Maksimal 5000 elemen sekali generate'); return; }
    if (pl.res.error) { toast(pl.res.error === 'area' ? 'Margin terlalu besar untuk kertas ini.' : 'Ada elemen lebih besar dari area cetak. Kecilkan ukuran atau ganti kertas.'); return; }
    const res = pl.res, pages = res.pages.length;
    $('#printArea').innerHTML = sheetsHTML(pl);
    $('#pageStyle').textContent = `@page{size:${res.pw}cm ${res.ph}cm;margin:0}`;
    const pn = state.paper.size === 'custom' ? 'Manual' : state.paper.size;
    const NAME = { head: 'kepala kunci', ring: 'key ring', photo: 'foto' };
    const parts = pl.groups.length === 1 && pl.groups[0].kind !== 'photo' && state.tab !== 'layout'
      ? `${pl.total} label`
      : pl.groups.map(g => `${g.items.length} ${NAME[g.kind]}`).join(' + ');
    $('#rvInfo').textContent = `${parts} · ${pages} halaman · Kertas ${pn} (${fmt(res.pw)}×${fmt(res.ph)} cm)`;
    jobName = pl.groups.length > 1 ? JOB_NAME.layout : JOB_NAME[state.tab];
    openResult();
  }

  function fitSheets(root, avail) {
    $$('.sheet-wrap', root).forEach(w => {
      const pw = +w.dataset.w, ph = +w.dataset.h;
      const s = avail / (pw * PX_CM);
      w.style.width = r4(pw * PX_CM * s) + 'px';
      w.style.height = r4(ph * PX_CM * s) + 'px';
      w.firstElementChild.style.transform = `scale(${r4(s)})`;
    });
  }
  function fitResult() {
    const rv = $('#resultView');
    if (rv.hidden) return;
    fitSheets($('#printArea'), Math.min(rv.clientWidth - 28, 680));
  }
  function openResult() {
    $('#resultView').hidden = false;
    document.body.classList.add('result-open');
    $('#resultView').scrollTop = 0;
    try { history.pushState({ r: 1 }, ''); } catch (e) { /* abaikan */ }
    fitResult();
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
    try { await Promise.all($$('#printArea img').map(i => (i.decode ? i.decode().catch(() => { }) : null))); } catch (e) { /* abaikan */ }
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
    $$('.seg[data-seg]').forEach(s => {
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
    // input lain yang terikat ke data yang sama ikut diperbarui
    $$('[data-bind="' + path + '"]').forEach(el => { if (el !== document.activeElement) writeEl(el); });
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
      if (!b || !b.parentElement.dataset.seg) return;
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

  // ---------- navigasi (bottom nav) ----------
  function applyTab() {
    $$('.nav-item[data-tab]').forEach(t => {
      const on = t.dataset.tab === state.tab;
      t.classList.toggle('active', on);
      t.setAttribute('aria-current', on ? 'page' : 'false');
    });
    TABS.forEach(k => { $('#panel-' + k).hidden = state.tab !== k; });
    $('#pageTitle').textContent = TAB_TITLE[state.tab];
    document.body.dataset.tab = state.tab;
  }
  function setTab(t) {
    if (TABS.indexOf(t) < 0) return;
    state.tab = t; applyTab(); schedule(); save(); window.scrollTo(0, 0);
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

  // ---------- foto (impor, resize lokal, crop, urutan) ----------
  const MAX_PHOTOS = 60, PHOTO_MAXPX = 2600; // 2600 px ≈ 300 dpi pada lebar A4
  const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const floor1 = v => Math.max(0.5, Math.floor(v * 10 + 1e-6) / 10);
  const areaCm = () => { const s = paperSize(), m = state.paper.margin; return { w: Math.max(0.5, s.w - 2 * m), h: Math.max(0.5, s.h - 2 * m) }; };
  let flashId = null;

  async function loadPhotos() {
    const ok = [];
    for (const p of state.photos) {
      try {
        const b = await idb.get('photo:' + p.id);
        if (b) { photoURLs.set(p.id, URL.createObjectURL(b)); ok.push(p); }
      } catch (e) { /* lewati */ }
    }
    if (ok.length !== state.photos.length) { state.photos = ok; save(); }
    renderPhotos(); schedule();
  }

  async function addOnePhoto(file) {
    const bmp = await createImageBitmap(file); // orientasi EXIF dihormati browser
    const sc = Math.min(1, PHOTO_MAXPX / Math.max(bmp.width, bmp.height));
    const cw = Math.max(1, Math.round(bmp.width * sc)), ch = Math.max(1, Math.round(bmp.height * sc));
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const c2 = cv.getContext('2d');
    c2.fillStyle = '#fff'; c2.fillRect(0, 0, cw, ch);
    c2.drawImage(bmp, 0, 0, cw, ch);
    if (bmp.close) bmp.close();
    const blob = await new Promise(r => cv.toBlob(r, 'image/jpeg', 0.9));
    cv.width = cv.height = 0; // lepas memori kanvas
    if (!blob) throw new Error('blob');
    const id = newId();
    let saved = true;
    try { await idb.set('photo:' + id, blob); } catch (e) { saved = false; }
    photoURLs.set(id, URL.createObjectURL(blob));
    const a = areaCm();
    let w = Math.min(6, a.w), h = w * ch / cw;
    if (h > a.h) { h = a.h; w = h * cw / ch; }
    state.photos.push({ id, name: (file.name || 'Foto').replace(/\.[^.]+$/, '').slice(0, 60) || 'Foto',
      nw: cw, nh: ch, w: floor1(w), h: floor1(h), fit: 'fill', zoom: 1, ox: 0, oy: 0, qty: 1 });
    return saved;
  }
  async function addPhotos(files) {
    const list = Array.from(files).filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
    if (!list.length) { toast('Pilih file gambar (JPG, PNG, atau WebP)'); return; }
    const room = MAX_PHOTOS - state.photos.length;
    if (room <= 0) { toast(`Maksimal ${MAX_PHOTOS} foto`); return; }
    const take = list.slice(0, room);
    let n = 0, bad = 0, unsaved = 0;
    for (let i = 0; i < take.length; i++) {
      toast(`Memproses foto ${i + 1} dari ${take.length}...`, 60000);
      try { if (!(await addOnePhoto(take[i]))) unsaved++; n++; } catch (e) { bad++; }
      await new Promise(r => setTimeout(r, 0)); // beri napas ke UI
    }
    save(); renderPhotos(); schedule();
    let m = n ? `${n} foto ditambahkan` : 'Foto tidak bisa dibaca';
    if (bad && n) m += `, ${bad} gagal`;
    if (list.length > take.length) m += ` (batas ${MAX_PHOTOS} foto)`;
    if (unsaved) m += ' — tidak bisa disimpan permanen';
    toast(m);
  }

  function paintCrop(el, p) {
    if (!el) return;
    const s = 128 / Math.max(p.w, p.h);
    el.style.width = Math.max(24, Math.round(p.w * s)) + 'px';
    el.style.height = Math.max(24, Math.round(p.h * s)) + 'px';
    el.firstElementChild.style.cssText = photoImgStyle(p);
  }
  function flagOversize() {
    const a = areaCm();
    $$('#photoList .ph').forEach(card => {
      const p = photoById(card.dataset.id);
      card.classList.toggle('over', !!p && (p.w > a.w + 1e-6 || p.h > a.h + 1e-6));
    });
  }
  function photoCard(p, i) {
    const last = i === state.photos.length - 1;
    return `<div class="ph${p.fit === 'fit' ? ' is-fit' : ''}${flashId === p.id ? ' moved' : ''}" data-id="${p.id}">
      <div class="ph-top"><span class="item-no">${i + 1}</span><span class="ph-name">${esc(p.name)}</span>
        <button type="button" class="icon-btn" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="Naikkan urutan" title="Naikkan">${ic('up')}</button>
        <button type="button" class="icon-btn" data-act="down" ${last ? 'disabled' : ''} aria-label="Turunkan urutan" title="Turunkan">${ic('down')}</button>
        <button type="button" class="icon-btn del" data-act="del" aria-label="Hapus foto" title="Hapus">${ic('trash')}</button></div>
      <div class="ph-body">
        <div class="ph-cropwrap"><div class="ph-crop"><img src="${photoURLs.get(p.id)}" alt="" draggable="false"></div>
          <div class="ph-hint">Geser foto untuk atur posisi</div></div>
        <div class="ph-fields">
          <label class="mini"><span>Lebar (cm)</span><input type="text" inputmode="decimal" class="ph-w" value="${fmt(p.w)}"></label>
          <label class="mini"><span>Tinggi (cm)</span><input type="text" inputmode="decimal" class="ph-h" value="${fmt(p.h)}"></label>
          <div class="ph-over">${ic('alert')}Melebihi area kertas</div>
        </div>
      </div>
      <div class="seg ph-seg">
        <button type="button" data-act="fit" data-v="fill" class="${p.fit === 'fit' ? '' : 'on'}">Isi &amp; crop</button>
        <button type="button" data-act="fit" data-v="fit" class="${p.fit === 'fit' ? 'on' : ''}">Muat utuh</button>
      </div>
      <div class="ph-zoom-row"><label class="field"><span>Zoom <b class="ph-zv">${fmt(p.zoom)}×</b></span>
        <input type="range" class="ph-zoom" min="1" max="4" step="0.05" value="${p.zoom}"></label>
        <button type="button" class="btn-link" data-act="reset">Reset posisi</button></div>
      <div class="ph-foot">
        <label class="qty-l"><span>Jumlah</span><input type="text" inputmode="numeric" class="ph-qty" value="${p.qty}" aria-label="Jumlah salinan"></label>
        <button type="button" class="btn" data-act="rest">${ic('maximize')}Isi sisa ruang</button>
      </div>
    </div>`;
  }
  function renderPhotos() {
    const box = $('#photoList');
    $('#photoCount').textContent = state.photos.length ? `${state.photos.length} foto` : '';
    if (!state.photos.length) {
      box.innerHTML = `<div class="empty-state card">${ic('image')}<b>Belum ada foto</b><span>Tambahkan foto dari galeri untuk dicetak sendiri atau digabung dengan label di menu Layout.</span></div>`;
      return;
    }
    box.innerHTML = state.photos.map(photoCard).join('');
    $$('#photoList .ph').forEach(card => paintCrop($('.ph-crop', card), photoById(card.dataset.id)));
    flagOversize();
    if (flashId) {
      const el = $(`#photoList .ph[data-id="${flashId}"]`);
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      flashId = null;
    }
  }

  // Isi sisa ruang: ukuran foto = ruang kosong terbesar yang tersisa (label & foto lain tidak bergeser ke halaman baru)
  function fillRest(p) {
    const base = plan('layout', { exclude: p.id, arrange: 'auto' });
    if (base.res.error) { toast('Ada elemen yang melebihi area cetak'); return; }
    const f = base.res.free;
    if (!f) { toast('Tidak ada ruang kosong tersisa'); return; }
    const basePages = base.res.pages.length;
    let w = floor1(f.w), h = floor1(f.h);
    if (p.fit === 'fit') {
      const r = p.nw / p.nh;
      if (r > w / h) h = floor1(w / r); else w = floor1(h * r);
    }
    const keep = { w: p.w, h: p.h, qty: p.qty };
    p.qty = 1;
    let ok = false;
    for (let t = 0; t < 14; t++) {
      p.w = w; p.h = h;
      const chk = plan('layout', { arrange: 'auto' });
      if (!chk.res.error && chk.res.pages.length <= basePages) { ok = true; break; }
      w = floor1(w * 0.94); h = floor1(h * 0.94);
    }
    p.qty = keep.qty;
    if (!ok) { p.w = keep.w; p.h = keep.h; toast('Sisa ruang terlalu kecil untuk foto'); return; }
    const card = $(`#photoList .ph[data-id="${p.id}"]`);
    if (card) { $('.ph-w', card).value = fmt(p.w); $('.ph-h', card).value = fmt(p.h); paintCrop($('.ph-crop', card), p); }
    flagOversize(); schedule(); save();
    toast(`Ukuran foto: ${fmt(p.w)} × ${fmt(p.h)} cm`);
  }

  async function deletePhoto(id) {
    const p = photoById(id); if (!p) return;
    if (!confirm(`Hapus foto "${p.name}"?`)) return;
    const u = photoURLs.get(id); if (u) URL.revokeObjectURL(u);
    photoURLs.delete(id);
    state.photos = state.photos.filter(x => x.id !== id);
    try { await idb.del('photo:' + id); } catch (e) { /* abaikan */ }
    renderPhotos(); schedule(); save();
  }

  function bindPhotos() {
    const box = $('#photoList');
    box.addEventListener('input', e => {
      const card = e.target.closest('.ph'); if (!card) return;
      const p = photoById(card.dataset.id); if (!p) return;
      const cl = e.target.classList;
      if (cl.contains('ph-w') || cl.contains('ph-h')) {
        const v = parseFloat(String(e.target.value).replace(',', '.'));
        if (!isFinite(v) || v < 0.5 || v > 100) { cl.add('invalid'); return; }
        cl.remove('invalid');
        p[cl.contains('ph-w') ? 'w' : 'h'] = v;
        paintCrop($('.ph-crop', card), p); flagOversize();
      } else if (cl.contains('ph-qty')) {
        p.qty = clamp(parseInt(e.target.value, 10) || 1, 1, 500);
      } else if (cl.contains('ph-zoom')) {
        p.zoom = parseFloat(e.target.value) || 1;
        $('.ph-zv', card).textContent = fmt(p.zoom) + '×';
        paintCrop($('.ph-crop', card), p);
      } else return;
      schedule(); save();
    });
    box.addEventListener('change', e => {
      const cl = e.target.classList;
      if (!cl.contains('invalid') && !cl.contains('ph-qty')) return;
      const card = e.target.closest('.ph'), p = card && photoById(card.dataset.id); if (!p) return;
      cl.remove('invalid');
      if (cl.contains('ph-w')) e.target.value = fmt(p.w);
      else if (cl.contains('ph-h')) e.target.value = fmt(p.h);
      else if (cl.contains('ph-qty')) e.target.value = p.qty;
    });
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
      const card = b.closest('.ph'), p = card && photoById(card.dataset.id); if (!p) return;
      const act = b.dataset.act, i = state.photos.indexOf(p);
      if (act === 'up' || act === 'down') {
        const j = act === 'up' ? i - 1 : i + 1;
        if (j < 0 || j >= state.photos.length) return;
        state.photos[i] = state.photos[j]; state.photos[j] = p;
        flashId = p.id; renderPhotos(); schedule(); save();
      } else if (act === 'del') deletePhoto(p.id);
      else if (act === 'fit') {
        p.fit = b.dataset.v;
        card.classList.toggle('is-fit', p.fit === 'fit');
        $$('.ph-seg button', card).forEach(x => x.classList.toggle('on', x === b));
        paintCrop($('.ph-crop', card), p); schedule(); save();
      } else if (act === 'reset') {
        p.zoom = 1; p.ox = 0; p.oy = 0;
        $('.ph-zoom', card).value = 1; $('.ph-zv', card).textContent = fmt(1) + '×';
        paintCrop($('.ph-crop', card), p); schedule(); save();
      } else if (act === 'rest') fillRest(p);
    });

    // geser foto di dalam bingkai (crop & posisi)
    let pan = null;
    box.addEventListener('pointerdown', e => {
      const el = e.target.closest('.ph-crop'); if (!el) return;
      const p = photoById(el.closest('.ph').dataset.id);
      if (!p || p.fit === 'fit') return;
      const g = photoGeom(p);
      pan = { p, el, x: e.clientX, y: e.clientY, ox: p.ox || 0, oy: p.oy || 0,
        pxcm: el.clientWidth / p.w, rx: (g.iw - p.w) / 2, ry: (g.ih - p.h) / 2 };
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
      el.classList.add('panning');
    });
    box.addEventListener('pointermove', e => {
      if (!pan) return;
      const dx = (e.clientX - pan.x) / pan.pxcm, dy = (e.clientY - pan.y) / pan.pxcm;
      if (pan.rx > 1e-6) pan.p.ox = clamp(pan.ox + dx / pan.rx, -1, 1);
      if (pan.ry > 1e-6) pan.p.oy = clamp(pan.oy + dy / pan.ry, -1, 1);
      paintCrop(pan.el, pan.p);
    });
    const endPan = () => { if (!pan) return; pan.el.classList.remove('panning'); pan = null; schedule(); save(); };
    box.addEventListener('pointerup', endPan);
    box.addEventListener('pointercancel', endPan);

    $('#btnAddPhotos').addEventListener('click', () => $('#photoFile').click());
    $('#photoFile').addEventListener('change', e => { addPhotos(e.target.files); e.target.value = ''; });
  }

  // ---------- reset ----------
  async function resetAll() {
    if (!confirm('Kembalikan semua pengaturan ke default? Teks, logo, dan foto akan dihapus (font impor tetap tersimpan).')) return;
    const oldPhotos = state.photos.slice();
    state = defaults();
    oldPhotos.forEach(p => {
      const u = photoURLs.get(p.id); if (u) URL.revokeObjectURL(u);
      idb.del('photo:' + p.id).catch(() => { });
    });
    photoURLs.clear();
    setLogo(null);
    try { await idb.del('logo'); } catch (e) { /* abaikan */ }
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* abaikan */ }
    syncEls(); renderItems(); renderPhotos(); applyTab(); schedule();
    toast('Pengaturan dikembalikan ke default');
  }

  // ---------- toast ----------
  let tt = 0;
  function toast(m, ms) {
    const t = $('#toast');
    t.textContent = m; t.classList.add('show');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('show'), ms || 2800);
  }

  // ---------- init ----------
  function init() {
    fillFontSelects();
    bindAll();
    bindItems();
    bindPhotos();
    syncEls(); renderItems(); renderPhotos(); applyTab(); schedule();

    $$('.nav-item[data-tab]').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));
    document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) setTab(g.dataset.goto); });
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
    window.addEventListener('resize', () => { fitResult(); schedule(); });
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
    const pPhotos = loadPhotos().catch(() => { });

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
    Promise.allSettled([pFonts, pLogo, pPhotos]).then(() => boot.set(85));
    Promise.allSettled([pWeb, pFonts, pLogo, pPhotos]).then(() => { schedule(); boot.ready(); });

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
