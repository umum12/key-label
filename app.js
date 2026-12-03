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
  const TJ = window.TJ_TEMPLATES || [];
  const TJ_BY_NO = {}; TJ.forEach(t => { TJ_BY_NO[t.no] = t; });
  const PAPERS = { A3: [29.7, 42], A4: [21, 29.7], A5: [14.8, 21], A6: [10.5, 14.8], A7: [7.4, 10.5], F4: [21.5, 33] };

  const TJ_SHEETS = Object.assign({ TJ165: [21, 16.5] }, PAPERS);
  const defaults = () => ({
    v: 1,
    tab: 'head',
    keyTab: 'head',
    docTab: 'doc',
    paper: { size: 'A5', w: 14.8, h: 21, orient: 'portrait', margin: 0.8, gap: 0.3 },
    layout: { include: { head: true, ring: true, photo: true, doc: false, tj: false }, arrange: 'auto', manual: {} },
    photos: [],
    photoStyle: { border: 'none' },
    doc: { w: 10, h: 6, border: 'solid', logoOn: false, toLabel: 'Kepada Yth.', senderMode: 'same',
      fromName: 'PT Contoh Sejahtera', fromAddr: 'Jl. Industri Raya No. 8, Jakarta 13210', fromPhone: '021-5550-1234',
      active: 0,
      items: [{ toName: 'Budi Santoso', toAddr: 'Jl. Merdeka No. 12, RT 03/RW 05\nKel. Sukamaju, Kec. Cibeunying\nBandung 40123', toPhone: '0812-3456-7890', qty: 1,
        fromName: 'PT Contoh Sejahtera', fromAddr: 'Jl. Industri Raya No. 8, Jakarta 13210', fromPhone: '021-5550-1234' }] },
    tj: { tpl: '103', sheet: 'A4', mt: 7, ml: 6, gx: 3, gy: 2, ox: 0, oy: 0, start: 1, guide: true,
      cw: 40, ch: 20, cols: 4, rows: 10, cshape: 'rect',
      font: 'roboto-condensed', size: 9, bold: true, align: 'center', active: 0,
      items: [{ l1: 'Kepada Yth.', l2: 'Bpk. Ahmad Subagja, S.T.', l3: 'Di Tempat', qty: 1 }] },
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
    if (['head', 'ring', 'photo', 'doc', 'tj', 'layout'].indexOf(s.tab) < 0) s.tab = 'head';
    if (s.keyTab !== 'ring') s.keyTab = 'head';
    if (!PAPERS[s.paper.size] && s.paper.size !== 'custom') s.paper.size = 'A5';
    if (['solid', 'dashed', 'dotted'].indexOf(s.doc.border) < 0) s.doc.border = 'solid';
    s.doc.w = Math.min(30, Math.max(2, +s.doc.w || 10)); s.doc.h = Math.min(30, Math.max(2, +s.doc.h || 6));
    if (s.doc.senderMode !== 'each') s.doc.senderMode = 'same';
    s.doc.toLabel = String(s.doc.toLabel == null ? '' : s.doc.toLabel).slice(0, 40);
    ['fromName', 'fromAddr', 'fromPhone'].forEach(k => { s.doc[k] = String(s.doc[k] == null ? '' : s.doc[k]).slice(0, 300); });
    let rawDoc = null;
    try { rawDoc = (JSON.parse(localStorage.getItem(LS_KEY)) || {}).doc; } catch (e) { /* abaikan */ }
    if (rawDoc && !Array.isArray(rawDoc.items)) { // migrasi dari versi satu label
      s.doc.items = [{ toName: rawDoc.toName, toAddr: rawDoc.toAddr, toPhone: rawDoc.toPhone, qty: rawDoc.copies }];
    }
    if (!Array.isArray(s.doc.items) || !s.doc.items.length) s.doc.items = defaults().doc.items;
    s.doc.items = s.doc.items.slice(0, 200).map(it => {
      const o = it && typeof it === 'object' ? it : {}, t = (k, n) => String(o[k] == null ? '' : o[k]).slice(0, n);
      return { toName: t('toName', 80), toAddr: t('toAddr', 300), toPhone: t('toPhone', 40), qty: Math.min(100, Math.max(1, Math.round(+o.qty || 1))),
        fromName: o.fromName == null ? s.doc.fromName : t('fromName', 80), fromAddr: o.fromAddr == null ? s.doc.fromAddr : t('fromAddr', 300), fromPhone: o.fromPhone == null ? s.doc.fromPhone : t('fromPhone', 40) };
    });
    if (!(s.doc.active >= 0 && s.doc.active < s.doc.items.length)) s.doc.active = 0;
    if (s.docTab !== 'tj') s.docTab = 'doc';
    {
      const T = s.tj, D = defaults().tj, num = (v, lo, hi, d) => (isFinite(+v) && v !== null && v !== '' ? Math.min(hi, Math.max(lo, +v)) : d);
      if (!TJ_BY_NO[T.tpl] && T.tpl !== 'custom') T.tpl = '103';
      if (!TJ_SHEETS[T.sheet]) T.sheet = 'A4';
      ['mt', 'ml', 'gx', 'gy'].forEach(k => { T[k] = num(T[k], 0, 400, D[k]); });
      ['ox', 'oy'].forEach(k => { T[k] = num(T[k], -30, 30, 0); });
      T.start = Math.round(num(T.start, 1, 999, 1));
      T.cw = num(T.cw, 3, 300, 40); T.ch = num(T.ch, 3, 300, 20);
      T.cols = Math.round(num(T.cols, 1, 40, 4)); T.rows = Math.round(num(T.rows, 1, 60, 10));
      T.cshape = T.cshape === 'circle' ? 'circle' : 'rect';
      T.size = num(T.size, 3, 60, 9); T.bold = !!T.bold; T.guide = !!T.guide;
      if (['left', 'center', 'right'].indexOf(T.align) < 0) T.align = 'center';
      T.font = normFont(T.font, D.font);
      if (!Array.isArray(T.items) || !T.items.length) T.items = D.items;
      T.items = T.items.slice(0, 200).map(it => {
        const o = it && typeof it === 'object' ? it : {}, t = k => String(o[k] == null ? '' : o[k]).slice(0, 120);
        return { l1: t('l1'), l2: t('l2'), l3: t('l3'), qty: Math.min(500, Math.max(1, Math.round(+o.qty || 1))) };
      });
      if (!(T.active >= 0 && T.active < T.items.length)) T.active = 0;
    }
    s.doc.logoOn = !!s.doc.logoOn;
    if (['auto', 'order', 'manual'].indexOf(s.layout.arrange) < 0) s.layout.arrange = 'auto';
    const man = {};
    if (s.layout.manual && typeof s.layout.manual === 'object' && !Array.isArray(s.layout.manual)) {
      Object.keys(s.layout.manual).forEach(k => {
        const v = s.layout.manual[k];
        if (Array.isArray(v) && (v.length === 3 || v.length === 4) && v.every(n => isFinite(n))) { man[k] = [Math.max(0, Math.round(v[0])), +v[1], +v[2]]; if (+v[3] === 1) man[k].push(1); }
      });
    }
    s.layout.manual = man;
    if (['none', 'solid', 'dashed', 'dotted'].indexOf(s.photoStyle.border) < 0) s.photoStyle.border = 'none';
    s.photos = (Array.isArray(s.photos) ? s.photos : []).filter(p => p && typeof p.id === 'string' &&
      isFinite(p.nw) && isFinite(p.nh) && p.nw > 0 && p.nh > 0 && isFinite(p.w) && isFinite(p.h) && p.w > 0 && p.h > 0)
      .map(p => ({ id: p.id, name: String(p.name || 'Gambar'), nw: p.nw, nh: p.nh, w: p.w, h: p.h,
        fit: p.fit === 'fit' ? 'fit' : 'fill', zoom: Math.min(4, Math.max(1, +p.zoom || 1)),
        ox: Math.min(1, Math.max(-1, +p.ox || 0)), oy: Math.min(1, Math.max(-1, +p.oy || 0)),
        qty: Math.min(500, Math.max(1, Math.round(+p.qty || 1))),
        taken: String(p.taken || '').slice(0, 40), capOn: !!p.capOn, cap: String(p.cap || '').slice(0, 80),
        tsOn: !!p.tsOn, ts: String(p.ts || '').slice(0, 40) }));
    s.head.font = normFont(s.head.font, 'roboto-condensed');
    s.ring.font = normFont(s.ring.font, 'oswald');
    s.ring.fontFoot = normFont(s.ring.fontFoot, 'roboto-condensed');
    return s;
  }

  let state = load();
  let logo = null; // { blob, url }
  let docLogo = null; // logo label alamat { blob, url }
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
  const TAB_TITLE = { head: 'Kepala Kunci', ring: 'Label Key Ring', photo: 'Gambar ke PDF', doc: 'Mailing Address Label', tj: 'Label T&J', layout: 'Print Layout' };
  const TABS = ['head', 'ring', 'photo', 'doc', 'tj', 'layout'];
  const photoURLs = new Map(); // id → blob URL (blob-nya di IndexedDB)
  const photoById = id => state.photos.find(p => p.id === id);
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // Tiap elemen cetak punya kunci tetap (jenis|isi|urutan salinan) agar posisi manualnya bisa diingat.
  function entriesOf(kind) {
    const out = [];
    if (kind === 'head') {
      const copies = Math.max(1, Math.round(state.head.copies || 1)), seen = Object.create(null);
      headLines().forEach(t => {
        for (let i = 0; i < copies; i++) { seen[t] = (seen[t] || 0) + 1; out.push({ it: t, key: 'h|' + t + '|' + seen[t] }); }
      });
    } else if (kind === 'ring') {
      state.ring.items.forEach((it, idx) => {
        if (!((it.main || '').trim() || (it.foot || '').trim())) return;
        for (let i = 0; i < Math.max(1, Math.round(it.qty || 1)); i++) out.push({ it, key: 'r|' + idx + '|' + i });
      });
    } else if (kind === 'doc') {
      state.doc.items.forEach((it, idx) => {
        if (!(it.toName.trim() || it.toAddr.trim() || it.toPhone.trim())) return;
        for (let i = 0; i < Math.max(1, Math.round(it.qty || 1)); i++) out.push({ it, key: 'd|' + idx + '|' + i });
      });
    } else {
      state.photos.forEach(p => {
        if (!photoURLs.has(p.id)) return;
        for (let i = 0; i < Math.max(1, Math.round(p.qty || 1)); i++) out.push({ it: p, key: 'p|' + p.id + '|' + i });
      });
    }
    return out;
  }
  const itemsOf = kind => entriesOf(kind).map(e => e.it);
  // Footer gambar: tiap baris (keterangan / timestamp) setinggi FOOT_LH; kosong → tidak memakan ruang.
  const FOOT_LH = 0.42, FOOT_FS = 0.3;
  const capText = p => (p.capOn ? String(p.cap || '').trim() : '');
  const tsText = p => (p.tsOn ? String(p.ts || '').trim() : '');
  const footH = p => r4((capText(p) ? FOOT_LH : 0) + (tsText(p) ? FOOT_LH : 0));
  const dimOf = (kind, it) => (kind === 'head' ? state.head : kind === 'ring' ? state.ring : kind === 'doc' ? { w: state.doc.w, h: state.doc.h } : { w: it.w, h: r4(it.h + footH(it)) });

  // Urutan kelompok: Auto Arrange menaruh yang terbesar dulu agar sisa ruang terisi label kecil.
  const arrangeFor = tab => ((tab === 'head' || tab === 'ring' || tab === 'doc') ? 'order' : (tab === 'photo' && state.layout.arrange === 'manual') ? 'auto' : state.layout.arrange);
  function kindsFor(tab, arrange) {
    if (tab === 'tj') return [];
    if (tab !== 'layout') return [tab];
    return (arrange === 'order' ? ['head', 'ring', 'photo', 'doc'] : ['doc', 'photo', 'ring', 'head']).filter(k => state.layout.include[k]);
  }

  // Rencana cetak: kelompok → elemen → posisi tiap elemen per halaman.
  function plan(tab, o) {
    o = o || {};
    const arrange = o.arrange || arrangeFor(tab);
    const groups = kindsFor(tab, arrange).map(kind => {
      let ents = entriesOf(kind);
      if (o.exclude && kind === 'photo') ents = ents.filter(e => e.it.id !== o.exclude);
      return { kind, items: ents.map(e => e.it), keys: ents.map(e => e.key) };
    }).filter(g => g.items.length);
    const els = [];
    groups.forEach((gr, gi) => gr.items.forEach((it, k) => {
      const d = dimOf(gr.kind, it), mv = arrange === 'manual' ? (state.layout.manual || {})[gr.keys[k]] : null;
      const rot = !!(mv && mv[3] === 1);
      els.push({ gi, k, w: rot ? d.h : d.w, h: rot ? d.w : d.h, key: gr.keys[k], rot });
    }));
    const tj = (tab === 'tj' || (tab === 'layout' && state.layout.include.tj)) ? tjPlan() : null;
    const res = els.length ? pack(els, arrange) : (() => { const s = paperSize(); return { pw: s.w, ph: s.h, pages: [], free: null }; })();
    return { tab, arrange, groups, els, tj, total: els.length + (tj ? tj.count : 0), res };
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
    if (arrange === 'manual') return packManual(els, pw, ph, m, g, aw, ah);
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
    let best = null; // sisa ruang kosong terbesar (untuk saran ukuran gambar)
    pages.forEach((p, i) => p.free.forEach(r => {
      const fw = (r.w - G) / U, fh = (r.h - G) / U;
      if (fw > 0 && fh > 0 && (!best || fw * fh > best.w * best.h)) best = { w: fw, h: fh, page: i + 1 };
    }));
    return { pw, ph, pages: pages.map(p => p.cells), free: best };
  }

  // Manual: elemen yang posisinya tersimpan dipakai apa adanya (selama valid: di dalam kertas dan tidak
  // bertumpuk); elemen lain (baru/tidak valid) otomatis ditaruh di ruang kosong yang tersisa.
  function packManual(els, pw, ph, m, g, aw, ah) {
    const U = 100, G = Math.round(g * U);
    const lo = Math.ceil(m * U - 1e-6), hx = Math.floor((pw - m) * U + 1e-6), hy = Math.floor((ph - m) * U + 1e-6);
    const man = state.layout.manual || {}, pages = [];
    const pageAt = i => { while (pages.length <= i) pages.push({ rects: [], cells: [], free: null }); return pages[i]; };
    const placed = new Set();
    els.forEach((e, idx) => {
      const v = man[e.key]; if (!v) return;
      const x = Math.round(v[1] * U), y = Math.round(v[2] * U);
      const w = Math.ceil(e.w * U - 1e-6), h = Math.ceil(e.h * U - 1e-6);
      if (x < lo || y < lo || x + w > hx || y + h > hy) return;
      const P = pageAt(Math.min(v[0], 400));
      if (P.rects.some(r => x < r.x + r.w && r.x < x + w && y < r.y + r.h && r.y < y + h)) return;
      P.rects.push({ x, y, w, h });
      P.cells.push({ gi: e.gi, k: e.k, x: r4(x / U), y: r4(y / U), rot: e.rot });
      placed.add(idx);
    });
    const freshFree = () => [{ x: lo, y: lo, w: hx - lo + G, h: hy - lo + G }];
    pages.forEach(P => { P.free = freshFree(); P.rects.forEach(r => placeRect(P.free, r.x, r.y, r.w + G, r.h + G)); });
    for (let idx = 0; idx < els.length; idx++) {
      if (placed.has(idx)) continue;
      const e = els[idx];
      const w = Math.ceil(e.w * U - 1e-6) + G, h = Math.ceil(e.h * U - 1e-6) + G;
      let pos = null, pg = null;
      for (const P of pages) { pos = bestPos(P.free, w, h); if (pos) { pg = P; break; } }
      if (!pos) { pg = pageAt(pages.length); pg.free = freshFree(); pos = bestPos(pg.free, w, h); }
      if (!pos) return { error: 'size', pw, ph };
      placeRect(pg.free, pos.x, pos.y, w, h);
      pg.cells.push({ gi: e.gi, k: e.k, x: r4(pos.x / U), y: r4(pos.y / U), rot: e.rot });
    }
    const out = pages.map(P => P.cells).filter(c => c.length);
    return { pw, ph, pages: out.length ? out : [[]], free: null };
  }

  // geometri gambar di dalam bingkai (cm): "isi" = menutupi bingkai (di-crop), "muat" = utuh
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
  let _fctx = null;
  function footFs(text, wcm, bold) {
    _fctx = _fctx || document.createElement('canvas').getContext('2d');
    _fctx.font = `${bold ? 600 : 400} ${FOOT_FS * PX_CM}px "Open Sans", sans-serif`;
    const tw = _fctx.measureText(text).width, av = wcm * PX_CM;
    return r4(FOOT_FS * Math.max(0.55, tw > av ? av / tw : 1));
  }
  function photoFactory() {
    const bs = state.photoStyle.border;
    const line = (t, w, bold) => `<div class="pf-ft" style="height:${FOOT_LH}cm;line-height:${FOOT_LH}cm;font-size:${footFs(t, w, bold)}cm;font-weight:${bold ? 600 : 400}">${esc(t)}</div>`;
    return (p, pos) => {
      const cap = capText(p), ts = tsText(p);
      return `<div class="pfw" style="width:${p.w}cm;height:${r4(p.h + footH(p))}cm;${pos || ''}">` +
        `<div class="lb pf" style="width:${p.w}cm;height:${p.h}cm"><img src="${photoURLs.get(p.id)}" alt="" draggable="false" style="${photoImgStyle(p)}">` +
        (bs !== 'none' ? `<i class="pf-bd" style="border:0.06cm ${bs} #111"></i>` : '') + '</div>' +
        (cap ? line(cap, p.w, true) : '') + (ts ? line(ts, p.w, false) : '') + '</div>';
    };
  }
  // ---------- Mailing Address Label (Dokumen) ----------
  // Ukuran huruf penerima dicari terbesar yang muat (diukur di DOM yang sama dengan hasil cetak), jadi teks panjang tidak terpotong.
  const docCache = new Map();
  const DOC_PAD = 0.3, DOC_BD = 0.05;
  function docInner(d, R, logoUrl) {
    const S = r4(R * 0.5), pre = (t, p) => (t.trim() ? p + t.trim() : '');
    const lbl = d.toLabel.trim(), nm = d.toName.trim(), ad = d.toAddr.trim(), ph = pre(d.toPhone, 'Telp. ');
    const to = `<div class="dl-to">` +
      (lbl ? `<div class="dl-lbl" style="font-size:${r4(R * 0.62)}cm">${esc(lbl)}</div>` : '') +
      (nm ? `<div class="dl-nm" style="font-size:${r4(R)}cm">${esc(nm)}</div>` : '') +
      (ad ? `<div class="dl-ad" style="font-size:${r4(R * 0.82)}cm">${esc(ad)}</div>` : '') +
      (ph ? `<div class="dl-ad" style="font-size:${r4(R * 0.82)}cm">${esc(ph)}</div>` : '') + '</div>';
    const fn = d.fromName.trim(), fa = d.fromAddr.trim(), fp = pre(d.fromPhone, 'Telp. ');
    const hasFrom = fn || fa || fp || logoUrl;
    const from = hasFrom ? `<div class="dl-from">` + (logoUrl ? `<img class="dl-lg" src="${logoUrl}" alt="">` : '') +
      `<div class="dl-ft">` + (fn ? `<div class="dl-fn" style="font-size:${S}cm">${esc(fn)}</div>` : '') +
      (fa ? `<div class="dl-fa" style="font-size:${S}cm">${esc(fa)}</div>` : '') +
      (fp ? `<div class="dl-fa" style="font-size:${S}cm">${esc(fp)}</div>` : '') + '</div></div>' : '';
    return to + from;
  }
  // data efektif satu label: penerima dari item; pengirim dari pengaturan bersama atau milik item
  function docEff(it) {
    const d = state.doc, same = d.senderMode !== 'each', s = same ? d : it;
    return { w: d.w, h: d.h, border: d.border, toLabel: d.toLabel, toName: it.toName, toAddr: it.toAddr, toPhone: it.toPhone,
      fromName: s.fromName, fromAddr: s.fromAddr, fromPhone: s.fromPhone };
  }
  const docBox = d => `width:${d.w}cm;border:${DOC_BD}cm ${d.border} #000;`;
  function docFit(d, logoUrl) {
    const key = JSON.stringify([d.w, d.h, d.border, d.toLabel, d.toName, d.toAddr, d.toPhone, d.fromName, d.fromAddr, d.fromPhone, !!logoUrl]);
    if (docCache.has(key)) return docCache.get(key);
    const m = document.createElement('div');
    m.className = 'dl dl-m';
    m.style.cssText = docBox(d);
    document.body.appendChild(m);
    const limit = d.h * PX_CM - 0.5;
    let R = Math.min(1.0, d.h * 0.2), fits = false;
    for (let i = 0; i < 60; i++) {
      m.innerHTML = docInner(d, R, logoUrl);
      if (m.offsetHeight <= limit) { fits = true; break; }
      R = r4(R * 0.94);
      if (R < 0.08) break;
    }
    m.remove();
    const out = { R, fits };
    if (docCache.size > 40) docCache.clear();
    docCache.set(key, out);
    return out;
  }
  function docFactory() {
    return (item, pos) => {
      const d = docEff(item), url = state.doc.logoOn && docLogo ? docLogo.url : '';
      const f = docFit(d, url);
      return `<div class="dl" style="${docBox(d)}height:${d.h}cm;${pos || ''}">${docInner(d, f.R, url)}</div>`;
    };
  }
  const makerFor = kind => (kind === 'head' ? headFactory(headLines()) : kind === 'ring' ? ringFactory() : kind === 'doc' ? docFactory() : photoFactory());

  const rotStyle = effW => `position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(${effW}cm,0) rotate(90deg);`;

  // ---------- Label T&J: mesin template dinamis (semua seri = satu baris konfigurasi) ----------
  function tjSpec() {
    const t = state.tj;
    const b = t.tpl === 'custom' ? { no: 'Kustom', shape: t.cshape, w: t.cw, h: t.ch, cols: t.cols, rows: t.rows, gx: 2, gy: 2 } : (TJ_BY_NO[t.tpl] || TJ[0]);
    return { no: b.no, shape: b.shape, w: b.w, h: b.h, cols: b.cols, rows: b.rows, gx: b.gx, gy: b.gy, chk: !!b.chk, perCat: b.perCat };
  }
  function tjApplyDefaults() {
    const s = tjSpec(), sw = (TJ_SHEETS[state.tj.sheet] || PAPERS.A4)[0];
    const gw = s.cols * s.w + (s.cols - 1) * s.gx;
    Object.assign(state.tj, { ml: Math.max(0, Math.round((sw * 10 - gw) / 2 * 2) / 2), mt: 7, gx: s.gx, gy: s.gy });
  }
  function tjPlan() {
    const t = state.tj, s = tjSpec(), dims = TJ_SHEETS[t.sheet] || PAPERS.A4, sw = dims[0], sh = dims[1];
    const per = s.cols * s.rows, labels = [];
    t.items.forEach(it => {
      if (!(it.l1.trim() || it.l2.trim() || it.l3.trim())) return;
      for (let i = 0; i < (it.qty || 1); i++) labels.push(it);
    });
    const start = Math.min(Math.max(1, Math.round(t.start || 1)), per) - 1, sheets = [];
    if (labels.length) {
      const n = Math.ceil((start + labels.length) / per);
      for (let i = 0; i < n; i++) sheets.push(new Array(per).fill(null));
      labels.forEach((it, k) => { const p = start + k; sheets[Math.floor(p / per)][p % per] = it; });
    }
    const gw = s.cols * s.w + (s.cols - 1) * t.gx, gh = s.rows * s.h + (s.rows - 1) * t.gy;
    const x0 = t.ml + t.ox, y0 = t.mt + t.oy;
    const error = (x0 < -0.01 || y0 < -0.01 || x0 + gw > sw * 10 + 0.01 || y0 + gh > sh * 10 + 0.01) ? 'grid' : null;
    return { spec: s, sw, sh, per, sheets, count: labels.length, error };
  }
  const PT_CM = 2.54 / 72;
  function tjInner(item, S, pt) {
    const t = state.tj, fs = pt * PT_CM;
    const ln = (txt, k, bold) => (txt.trim() ? `<div style="font-size:${r4(fs * k)}cm;font-weight:${bold ? 700 : 400}">${esc(txt.trim())}</div>` : '');
    return `<div class="tj-in" style="text-align:${t.align}">${ln(item.l1, 0.8, false)}${ln(item.l2, 1, t.bold)}${ln(item.l3, 0.8, false)}</div>`;
  }
  const tjPad = S => (S.shape === 'circle' ? r4(S.w / 10 * 0.14) : 0.06);
  function tjFit(item, S) {
    const t = state.tj;
    const key = 'tj|' + JSON.stringify([S.w, S.h, S.shape, t.font, t.bold, t.align, t.size, item.l1, item.l2, item.l3]);
    if (docCache.has(key)) return docCache.get(key);
    const m = document.createElement('div');
    m.className = 'tj-cell tj-m';
    m.style.cssText = `width:${S.w / 10}cm;height:${S.h / 10}cm;padding:${tjPad(S)}cm;font-family:${fontCss(t.font)}`;
    document.body.appendChild(m);
    const room = (S.h / 10 - 2 * tjPad(S)) * PX_CM - 0.5;
    let pt = t.size;
    for (let i = 0; i < 60; i++) {
      m.innerHTML = tjInner(item, S, pt);
      if (m.firstElementChild.offsetHeight <= room) break;
      pt = Math.round(pt * 0.94 * 100) / 100;
      if (pt < 3) { pt = 3; break; }
    }
    m.remove();
    if (docCache.size > 200) docCache.clear();
    docCache.set(key, pt);
    return pt;
  }
  function tjCell(item, S, x, y) {
    const t = state.tj;
    return `<div class="tj-cell${S.shape === 'circle' ? ' tj-c' : ''}${t.guide ? ' tj-g' : ''}" style="left:${r4(x)}cm;top:${r4(y)}cm;width:${S.w / 10}cm;height:${S.h / 10}cm;padding:${tjPad(S)}cm;font-family:${fontCss(t.font)}">` +
      (item ? tjInner(item, S, tjFit(item, S)) : '') + '</div>';
  }
  function tjSheetHTML(tp, si, pageNo, n) {
    const t = state.tj, S = tp.spec;
    let cells = '';
    for (let i = 0; i < tp.per; i++) {
      const col = i % S.cols, row = Math.floor(i / S.cols);
      cells += tjCell(tp.sheets[si][i], S, (t.ml + t.ox + col * (S.w + t.gx)) / 10, (t.mt + t.oy + row * (S.h + t.gy)) / 10);
    }
    return `<div class="page-tag">Halaman ${pageNo} dari ${n} · Label T&amp;J No. ${esc(S.no)}</div>` +
      `<div class="sheet-wrap" style="page:tj" data-w="${tp.sw}" data-h="${tp.sh}"><div class="sheet-scale">` +
      `<div class="sheet" style="--sw:${tp.sw}cm;--sh:${tp.sh}cm;width:var(--sw);height:var(--sh)">${cells}</div></div></div>`;
  }
  function pageCSS(pl) {
    const hasN = pl.res.pages.length > 0, tj = pl.tj && pl.tj.sheets.length ? pl.tj : null;
    const base = hasN || !tj ? [pl.res.pw, pl.res.ph] : [tj.sw, tj.sh];
    return `@page{size:${base[0]}cm ${base[1]}cm;margin:0}` + (tj ? `@page tj{size:${tj.sw}cm ${tj.sh}cm;margin:0}` : '');
  }

  // HTML lembar kertas (dipakai preview Layout dan halaman hasil → keduanya identik)
  function sheetsHTML(pl) {
    const makers = pl.groups.map(g => makerFor(g.kind));
    const { res } = pl, nN = res.pages.length, nT = pl.tj ? pl.tj.sheets.length : 0, n = nN + nT;
    const tjHtml = nT ? pl.tj.sheets.map((_, si) => tjSheetHTML(pl.tj, si, nN + si + 1, n)).join('') : '';
    return res.pages.map((cells, p) => {
      const inner = cells.map(c => {
        const g = pl.groups[c.gi], it = g.items[c.k];
        if (!c.rot) return makers[c.gi](it, `position:absolute;left:${r4(c.x)}cm;top:${r4(c.y)}cm;`);
        const d = dimOf(g.kind, it);
        return `<div style="position:absolute;left:${r4(c.x)}cm;top:${r4(c.y)}cm;width:${d.h}cm;height:${d.w}cm">` +
          makers[c.gi](it, rotStyle(d.h)) + '</div>';
      }).join('');
      return `<div class="page-tag">Halaman ${p + 1} dari ${n}</div>` +
        `<div class="sheet-wrap" data-w="${res.pw}" data-h="${res.ph}"><div class="sheet-scale">` +
        `<div class="sheet" style="--sw:${res.pw}cm;--sh:${res.ph}cm;width:var(--sw);height:var(--sh)">${inner}</div></div></div>`;
    }).join('') + tjHtml;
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

  function previewDoc() {
    const el = $('#docPreview'), d = state.doc;
    $('#docDim').textContent = `${fmt(d.w)} × ${fmt(d.h)} cm`;
    const it = d.items[d.active] || d.items[0];
    if (!(it.toName.trim() || it.toAddr.trim() || it.toPhone.trim())) { el.innerHTML = '<div class="empty">Isi data penerima di bawah</div>'; $('#docWarn').hidden = true; return; }
    const cw = (el.clientWidth || window.innerWidth - 60) - 24;
    const s = Math.min(cw / (d.w * PX_CM), 300 / (d.h * PX_CM), 1.6);
    el.innerHTML = scaled(docFactory()(it, ''), d.w, d.h, s);
    const f = docFit(docEff(it), d.logoOn && docLogo ? docLogo.url : '');
    $('#docWarn').hidden = f.fits;
  }

  function paperLabel() {
    const s = paperSize(), p = state.paper;
    return `${p.size === 'custom' ? 'Manual' : p.size} · ${fmt(s.w)}×${fmt(s.h)} cm · margin ${fmt(p.margin)} cm`;
  }

  function updateSummary(pl) {
    const tab = state.tab, res = pl.res;
    const noun = tab === 'photo' ? 'gambar' : tab === 'layout' ? 'elemen' : 'label';
    const tjErr = pl.tj && pl.tj.error, pages = res.pages.length + (pl.tj ? pl.tj.sheets.length : 0);
    let t;
    if (!pl.total) t = tab === 'photo' ? 'Belum ada gambar' : tab === 'layout' ? 'Aktifkan isi cetakan yang berisi' : 'Belum ada label';
    else if (res.error || tjErr) t = `<span class="warn">${ic('alert')}${tjErr ? 'Grid label T&amp;J melebihi kertas' : res.error === 'area' ? 'Margin terlalu besar untuk kertas ini' : 'Ada elemen lebih besar dari area cetak'}</span>`;
    else t = `<b>${pl.total}</b> ${noun} · ${pages} halaman`;
    $('#summary').innerHTML = t;
    $('#btnGenerate').disabled = !pl.total || !!res.error || !!tjErr;
    if (tab === 'head') $('#headCount').textContent = `${headLines().length} teks → ${itemsOf('head').length} label`;
    if (tab === 'layout') {
      $('#cntHead').textContent = `${itemsOf('head').length} label`;
      $('#cntRing').textContent = `${itemsOf('ring').length} label`;
      $('#cntPhoto').textContent = `${itemsOf('photo').length} gambar`;
      $('#cntDoc').textContent = `${itemsOf('doc').length} label`;
      $('#cntTj').textContent = `${tjPlan().count} label`;
    }
    const pi = paperLabel();
    $$('.paper-info').forEach(el => { el.textContent = pi; });
  }

  function renderLayoutPreview(pl) {
    const box = $('#layoutPreview'), info = $('#layoutInfo'), free = $('#layoutFree');
    const err = pl.res.error || (pl.tj && pl.tj.error);
    if (!pl.total || err) {
      info.textContent = '';
      free.hidden = true;
      box.innerHTML = `<div class="empty-state">${ic(err && pl.total ? 'alert' : 'layers')}<b>${pl.total ? 'Tidak bisa menyusun halaman' : 'Belum ada yang disusun'}</b>` +
        `<span>${pl.total ? (pl.tj && pl.tj.error ? 'Grid label T&amp;J melebihi lembar. Sesuaikan margin, offset, atau ukuran kertas T&amp;J.' : 'Ada elemen yang lebih besar dari area cetak. Kecilkan ukurannya atau ganti kertas/margin.') : 'Aktifkan Kepala Kunci, Key Ring, Gambar, Dokumen, atau Label T&amp;J di atas.'}</span></div>`;
      return;
    }
    info.textContent = `${pl.total} elemen · ${pl.res.pages.length + (pl.tj ? pl.tj.sheets.length : 0)} hal.`;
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
        else if (state.tab === 'doc') previewDoc();
        else if (state.tab === 'tj') previewTj(pl);
        else if (state.tab === 'layout') renderLayoutPreview(pl);
        else flagOversize();
        updateSummary(pl); updateTjUI(pl);
      } catch (e) { console.error(e); }
    });
  }

  // ---------- generate & hasil ----------
  let jobName = APP_TITLE;
  const JOB_NAME = { head: 'Label Kepala Kunci', ring: 'Label Key Ring', photo: 'Gambar ke PDF', doc: 'Mailing Address Label', tj: 'Label T&J', layout: 'Print Layout' };
  function generate() {
    const pl = plan(state.tab);
    if (!pl.total) { toast(state.tab === 'photo' ? 'Tambahkan gambar dulu' : state.tab === 'doc' ? 'Isi data penerima dulu' : state.tab === 'tj' ? 'Isi teks label T&J dulu' : state.tab === 'layout' ? 'Aktifkan isi cetakan yang berisi' : 'Isi teks label dulu'); return; }
    if (pl.total > 5000) { toast('Maksimal 5000 elemen sekali generate'); return; }
    if (pl.tj && pl.tj.error) { toast('Grid label T&J melebihi lembar. Sesuaikan margin atau ukuran kertas.'); return; }
    if (pl.res.error) { toast(pl.res.error === 'area' ? 'Margin terlalu besar untuk kertas ini.' : 'Ada elemen lebih besar dari area cetak. Kecilkan ukuran atau ganti kertas.'); return; }
    const res = pl.res, pages = res.pages.length + (pl.tj ? pl.tj.sheets.length : 0);
    $('#printArea').innerHTML = sheetsHTML(pl);
    $('#pageStyle').textContent = pageCSS(pl);
    const pn = state.paper.size === 'custom' ? 'Manual' : state.paper.size;
    const NAME = { head: 'kepala kunci', ring: 'key ring', photo: 'gambar', doc: 'label alamat' };
    const tjN = pl.tj ? pl.tj.count : 0;
    const arr = pl.groups.map(g => `${g.items.length} ${NAME[g.kind]}`);
    if (tjN) arr.push(`${tjN} label T&J`);
    const parts = pl.groups.length === 1 && !tjN && pl.groups[0].kind !== 'photo' && state.tab !== 'layout' ? `${pl.total} label` : arr.join(' + ');
    const papers = [];
    if (res.pages.length) papers.push(`Kertas ${pn} (${fmt(res.pw)}×${fmt(res.ph)} cm)`);
    if (tjN) papers.push(`Lembar T&J No. ${pl.tj.spec.no} (${fmt(pl.tj.sw)}×${fmt(pl.tj.sh)} cm)`);
    $('#rvInfo').textContent = `${parts} · ${pages} halaman · ${papers.join(' + ')}`;
    jobName = pl.groups.length + (tjN ? 1 : 0) > 1 ? JOB_NAME.layout : JOB_NAME[state.tab];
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
    syncOut(); syncVis(); updateLogoUI(); updateDocLogoUI();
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
    if (path === 'tj.tpl' || path === 'tj.sheet') {
      tjApplyDefaults();
      $$('[data-bind^="tj."]').forEach(el => { if (el !== document.activeElement) writeEl(el); });
    }
    if (path === 'doc.senderMode') {
      if (state.doc.senderMode === 'each') state.doc.items.forEach(it => { // item tanpa pengirim → mulai dari pengirim bersama
        if (!(it.fromName.trim() || it.fromAddr.trim() || it.fromPhone.trim())) { it.fromName = state.doc.fromName; it.fromAddr = state.doc.fromAddr; it.fromPhone = state.doc.fromPhone; }
      });
      renderDocItems();
    }
    if (path === 'layout.arrange' && state.layout.arrange === 'manual' && !Object.keys(state.layout.manual).length) seedManual();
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
      const on = t.dataset.tab === state.tab || (t.dataset.tab === 'key' && (state.tab === 'head' || state.tab === 'ring')) || (t.dataset.tab === 'docs' && (state.tab === 'doc' || state.tab === 'tj'));
      t.classList.toggle('active', on);
      t.setAttribute('aria-current', on ? 'page' : 'false');
    });
    TABS.forEach(k => { $('#panel-' + k).hidden = state.tab !== k; });
    $('#pageTitle').textContent = TAB_TITLE[state.tab];
    const isKey = state.tab === 'head' || state.tab === 'ring';
    $('#keySeg').hidden = !isKey;
    $('#docSeg').hidden = !(state.tab === 'doc' || state.tab === 'tj');
    $$('#docSeg button').forEach(b => b.classList.toggle('on', b.dataset.goto === state.tab));
    $$('#keySeg button').forEach(b => b.classList.toggle('on', b.dataset.goto === state.tab));
    document.body.dataset.tab = state.tab;
  }
  function setTab(t) {
    if (t === 'key') t = state.keyTab;
    if (t === 'docs') t = state.docTab;
    if (TABS.indexOf(t) < 0) return;
    if (t === 'head' || t === 'ring') state.keyTab = t;
    if (t === 'doc' || t === 'tj') state.docTab = t;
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

  // ---------- daftar item dokumen (penerima) ----------
  const blankDocItem = () => {
    const d = state.doc;
    return { toName: '', toAddr: '', toPhone: '', qty: 1, fromName: d.fromName, fromAddr: d.fromAddr, fromPhone: d.fromPhone };
  };
  function renderDocItems() {
    const d = state.doc, each = d.senderMode === 'each';
    $('#docItems').innerHTML = d.items.map((it, i) =>
      `<div class="item${i === d.active ? ' active' : ''}" data-i="${i}">
        <div class="item-top"><span class="item-no">${i + 1}</span><span class="item-live">Dipratinjau</span>
          <label class="qty-l"><span>Jumlah</span><input type="text" inputmode="numeric" class="qty" value="${it.qty || 1}" aria-label="Jumlah salinan item ${i + 1}"></label>
          <button type="button" class="icon-btn dup" aria-label="Gandakan item ${i + 1}" title="Gandakan">${ic('copy')}</button>
          <button type="button" class="icon-btn del" aria-label="Hapus item ${i + 1}" title="Hapus">${ic('trash')}</button></div>
        <label class="mini"><span>Nama penerima</span><input type="text" class="d-name" maxlength="80" value="${esc(it.toName)}" autocomplete="off"></label>
        <label class="mini"><span>Alamat lengkap</span><textarea class="d-addr" rows="3" maxlength="300">${esc(it.toAddr)}</textarea></label>
        <label class="mini"><span>Telepon (opsional)</span><input type="text" class="d-phone" inputmode="tel" maxlength="40" value="${esc(it.toPhone)}"></label>
        ${each ? `<div class="item-from"><b>Pengirim item ini</b>
          <label class="mini"><span>Nama pengirim / perusahaan</span><input type="text" class="d-fname" maxlength="80" value="${esc(it.fromName)}"></label>
          <label class="mini"><span>Alamat pengirim</span><textarea class="d-faddr" rows="2" maxlength="300">${esc(it.fromAddr)}</textarea></label>
          <label class="mini"><span>Telepon pengirim</span><input type="text" class="d-fphone" inputmode="tel" maxlength="40" value="${esc(it.fromPhone)}"></label></div>` : ''}
      </div>`).join('');
  }
  function setDocActive(i) {
    if (state.doc.active === i) return;
    state.doc.active = i;
    $$('#docItems .item').forEach((el, k) => el.classList.toggle('active', k === i));
    schedule(); save();
  }
  function bindDocItems() {
    const box = $('#docItems'), d = state.doc;
    const FIELD = { 'd-name': 'toName', 'd-addr': 'toAddr', 'd-phone': 'toPhone', 'd-fname': 'fromName', 'd-faddr': 'fromAddr', 'd-fphone': 'fromPhone' };
    box.addEventListener('input', e => {
      const row = e.target.closest('.item'); if (!row) return;
      const i = +row.dataset.i, it = state.doc.items[i], cl = e.target.classList;
      const k = Object.keys(FIELD).find(c => cl.contains(c));
      if (k) it[FIELD[k]] = e.target.value;
      else if (cl.contains('qty')) it.qty = Math.min(100, Math.max(1, parseInt(e.target.value, 10) || 1));
      else return;
      state.doc.active = i;
      $$('#docItems .item').forEach((el, n) => el.classList.toggle('active', n === i));
      schedule(); save();
    });
    box.addEventListener('focusin', e => { const row = e.target.closest('.item'); if (row) setDocActive(+row.dataset.i); });
    box.addEventListener('click', e => {
      const row = e.target.closest('.item'); if (!row) return;
      const i = +row.dataset.i, items = state.doc.items;
      if (e.target.closest('.del')) {
        if (items.length === 1) items[0] = blankDocItem();
        else items.splice(i, 1);
        state.doc.active = Math.min(state.doc.active, items.length - 1);
        renderDocItems(); schedule(); save();
      } else if (e.target.closest('.dup')) {
        items.splice(i + 1, 0, Object.assign({}, items[i]));
        state.doc.active = i + 1;
        renderDocItems(); schedule(); save();
      }
    });
    $('#btnAddDocItem').addEventListener('click', () => {
      state.doc.items.push(blankDocItem());
      state.doc.active = state.doc.items.length - 1;
      renderDocItems(); schedule(); save();
      const last = $$('#docItems .d-name').pop();
      if (last) { last.focus(); last.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
  }

  // ---------- Label T&J: daftar item, preview, info template ----------
  function fillTjSelects() {
    const opts = TJ.map(t => `<option value="${esc(t.no)}">No. ${esc(t.no)} — ${fmt(t.w)} × ${fmt(t.h)} mm${t.shape === 'circle' ? ' (bulat)' : ''}</option>`).join('') +
      '<option value="custom">Kustom (atur sendiri)</option>';
    $$('select[data-tjtpl]').forEach(s => { s.innerHTML = opts; writeEl(s); });
  }
  function renderTjItems() {
    const t = state.tj;
    $('#tjItems').innerHTML = t.items.map((it, i) =>
      `<div class="item${i === t.active ? ' active' : ''}" data-i="${i}">
        <div class="item-top"><span class="item-no">${i + 1}</span><span class="item-live">Dipratinjau</span>
          <label class="qty-l"><span>Jumlah</span><input type="text" inputmode="numeric" class="qty" value="${it.qty || 1}" aria-label="Jumlah salinan item ${i + 1}"></label>
          <button type="button" class="icon-btn dup" aria-label="Gandakan item ${i + 1}" title="Gandakan">${ic('copy')}</button>
          <button type="button" class="icon-btn del" aria-label="Hapus item ${i + 1}" title="Hapus">${ic('trash')}</button></div>
        <label class="mini"><span>Baris 1 (kecil, mis. Kepada Yth.)</span><input type="text" class="t-l1" maxlength="120" value="${esc(it.l1)}" autocomplete="off"></label>
        <label class="mini"><span>Baris 2 (utama)</span><input type="text" class="t-l2" maxlength="120" value="${esc(it.l2)}" autocomplete="off"></label>
        <label class="mini"><span>Baris 3 (kecil, mis. alamat)</span><input type="text" class="t-l3" maxlength="120" value="${esc(it.l3)}" autocomplete="off"></label>
      </div>`).join('');
  }
  function bindTjItems() {
    const box = $('#tjItems'), setAct = i => {
      if (state.tj.active === i) return;
      state.tj.active = i;
      $$('#tjItems .item').forEach((el, k) => el.classList.toggle('active', k === i));
      schedule(); save();
    };
    const FIELD = { 't-l1': 'l1', 't-l2': 'l2', 't-l3': 'l3' };
    box.addEventListener('input', e => {
      const row = e.target.closest('.item'); if (!row) return;
      const i = +row.dataset.i, it = state.tj.items[i], cl = e.target.classList;
      const k = Object.keys(FIELD).find(c => cl.contains(c));
      if (k) it[FIELD[k]] = e.target.value;
      else if (cl.contains('qty')) it.qty = Math.min(500, Math.max(1, parseInt(e.target.value, 10) || 1));
      else return;
      state.tj.active = i;
      $$('#tjItems .item').forEach((el, n) => el.classList.toggle('active', n === i));
      schedule(); save();
    });
    box.addEventListener('focusin', e => { const row = e.target.closest('.item'); if (row) setAct(+row.dataset.i); });
    box.addEventListener('click', e => {
      const row = e.target.closest('.item'); if (!row) return;
      const i = +row.dataset.i, items = state.tj.items;
      if (e.target.closest('.del')) {
        if (items.length === 1) items[0] = { l1: '', l2: '', l3: '', qty: 1 };
        else items.splice(i, 1);
        state.tj.active = Math.min(state.tj.active, items.length - 1);
        renderTjItems(); schedule(); save();
      } else if (e.target.closest('.dup')) {
        items.splice(i + 1, 0, Object.assign({}, items[i]));
        state.tj.active = i + 1;
        renderTjItems(); schedule(); save();
      }
    });
    $('#btnAddTjItem').addEventListener('click', () => {
      state.tj.items.push({ l1: '', l2: '', l3: '', qty: 1 });
      state.tj.active = state.tj.items.length - 1;
      renderTjItems(); schedule(); save();
      const last = $$('#tjItems .t-l2').pop();
      if (last) { last.focus(); last.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    });
    $('#btnTjReset').addEventListener('click', () => {
      tjApplyDefaults(); state.tj.ox = 0; state.tj.oy = 0;
      $$('[data-bind^="tj."]').forEach(writeEl);
      schedule(); save(); toast('Kalibrasi dikembalikan ke standar template');
    });
  }
  function previewTj(pl) {
    const el = $('#tjPreview'), t = state.tj, S = pl.tj.spec;
    $('#tjDim').textContent = `${fmt(S.w)} × ${fmt(S.h)} mm`;
    const it = t.items[t.active] || t.items[0];
    if (!(it.l1.trim() || it.l2.trim() || it.l3.trim())) el.innerHTML = '<div class="empty">Isi teks label di bawah</div>';
    else {
      const w = S.w / 10, h = S.h / 10, cw = (el.clientWidth || window.innerWidth - 60) - 24;
      const s = Math.min(cw / (w * PX_CM), 220 / (h * PX_CM), 10);
      el.innerHTML = scaled(tjCell(it, S, 0, 0), w, h, s);
    }
    const box = $('#tjSheet');
    box.innerHTML = pl.tj.sheets.length ? sheetsHTML(pl) : '<div class="empty">Belum ada label</div>';
    fitSheets(box, Math.max(220, box.clientWidth - 24));
  }
  function updateTjUI(pl) {
    if (state.tab !== 'tj' && state.tab !== 'layout') return;
    const S = tjSpec(), per = S.cols * S.rows, tp = pl && pl.tj ? pl.tj : tjPlan();
    const txt = `No. ${S.no} · ${fmt(S.w)} × ${fmt(S.h)} mm · ${S.cols} × ${S.rows} = ${per} label/lembar`;
    $$('.tj-spec').forEach(e => { e.textContent = txt; });
    $$('.tj-chk').forEach(e => { e.hidden = !S.chk; if (S.chk) e.textContent = `Katalog menyebut ${S.perCat} label/lembar, tetapi grid ${S.cols} × ${S.rows} = ${per}. Cocokkan dengan stiker asli, lalu koreksi lewat Kalibrasi atau template Kustom.`; });
    $$('.tj-err').forEach(e => { e.hidden = !tp.error; });
    $$('.tj-count').forEach(e => { e.textContent = `${tp.count} label · ${tp.sheets.length} lembar`; });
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

  function updateDocLogoUI() {
    const th = $('#docLogoThumb'); if (!th) return;
    th.innerHTML = docLogo ? `<img src="${docLogo.url}" alt="Logo">` : `${ic('image')}<span>Belum ada logo</span>`;
    th.classList.toggle('has', !!docLogo);
    $('#btnDocLogoText').textContent = docLogo ? 'Ganti logo' : 'Unggah logo';
    $('#btnDocLogoDel').hidden = !docLogo;
  }
  function setDocLogo(blob) {
    if (docLogo) URL.revokeObjectURL(docLogo.url);
    docLogo = blob ? { blob, url: URL.createObjectURL(blob) } : null;
    updateDocLogoUI(); docCache.clear(); schedule();
  }
  async function onDocLogoFile(file) {
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { toast('Format harus PNG, JPG, atau WebP'); return; }
    try {
      const bmp = await createImageBitmap(file);
      const sc = Math.min(1, 600 / Math.max(bmp.width, bmp.height));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(bmp.width * sc)); cv.height = Math.max(1, Math.round(bmp.height * sc));
      cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
      const blob = await new Promise(r => cv.toBlob(r, file.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', 0.92));
      if (!blob) throw new Error('blob');
      state.doc.logoOn = true;
      $$('[data-bind="doc.logoOn"]').forEach(writeEl);
      setDocLogo(blob); save();
      try { await idb.set('doclogo', blob); } catch (e) { toast('Logo dipakai, tetapi tidak bisa disimpan permanen'); }
    } catch (e) { toast('Gambar tidak bisa dibaca'); }
  }

  // ---------- gambar (impor, resize lokal, crop, urutan) ----------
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

  const pad2 = n => String(n).padStart(2, '0');
  const fmtDate = ms => { const d = new Date(ms); return isFinite(d) && ms ? `${pad2(d.getDate())}/${pad2(d.getMonth() + 1)}/${d.getFullYear()} ${pad2(d.getHours())}:${pad2(d.getMinutes())}` : ''; };
  // waktu pengambilan dari EXIF (JPEG); jika tidak ada → tanggal file; jika tidak ada → kosong
  async function exifDate(file) {
    try {
      const v = new DataView(await file.slice(0, 131072).arrayBuffer());
      if (v.getUint16(0) !== 0xFFD8) return '';
      let o = 2;
      while (o + 4 < v.byteLength) {
        const m = v.getUint16(o); if (m === 0xFFDA || (m & 0xFF00) !== 0xFF00) break;
        const len = v.getUint16(o + 2);
        if (m === 0xFFE1 && v.getUint32(o + 4) === 0x45786966) {
          const t = o + 10, le = v.getUint16(t) === 0x4949;
          const u16 = x => v.getUint16(x, le), u32 = x => v.getUint32(x, le);
          const rd = (ifd, tag) => { const n = u16(t + ifd); for (let i = 0; i < n; i++) { const e = t + ifd + 2 + i * 12; if (u16(e) === tag) return { cnt: u32(e + 4), val: e + 8 }; } return null; };
          const str = e => { const off = e.cnt > 4 ? t + u32(e.val) : e.val; let s = ''; for (let i = 0; i < e.cnt - 1; i++) s += String.fromCharCode(v.getUint8(off + i)); return s; };
          const i0 = u32(t + 4), ex = rd(i0, 0x8769);
          let d = null;
          if (ex) { const sub = u32(ex.val); d = rd(sub, 0x9003) || rd(sub, 0x9004); }
          if (!d) d = rd(i0, 0x0132);
          const mm = d && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d)/.exec(str(d));
          return mm && mm[1] !== '0000' ? `${mm[3]}/${mm[2]}/${mm[1]} ${mm[4]}:${mm[5]}` : '';
        }
        o += 2 + len;
      }
    } catch (e) { /* abaikan */ }
    return '';
  }

  async function addOnePhoto(file) {
    const taken = (await exifDate(file)) || fmtDate(file.lastModified);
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
    state.photos.push({ id, name: (file.name || 'Gambar').replace(/\.[^.]+$/, '').slice(0, 60) || 'Gambar',
      nw: cw, nh: ch, w: floor1(w), h: floor1(h), fit: 'fill', zoom: 1, ox: 0, oy: 0, qty: 1,
      taken, capOn: false, cap: '', tsOn: false, ts: '' });
    return saved;
  }
  async function addPhotos(files) {
    const list = Array.from(files).filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|webp|gif|bmp)$/i.test(f.name));
    if (!list.length) { toast('Pilih file gambar (JPG, PNG, atau WebP)'); return; }
    const room = MAX_PHOTOS - state.photos.length;
    if (room <= 0) { toast(`Maksimal ${MAX_PHOTOS} gambar`); return; }
    const take = list.slice(0, room);
    let n = 0, bad = 0, unsaved = 0;
    for (let i = 0; i < take.length; i++) {
      toast(`Memproses gambar ${i + 1} dari ${take.length}...`, 60000);
      try { if (!(await addOnePhoto(take[i]))) unsaved++; n++; } catch (e) { bad++; }
      await new Promise(r => setTimeout(r, 0)); // beri napas ke UI
    }
    save(); renderPhotos(); schedule();
    let m = n ? `${n} gambar ditambahkan` : 'Gambar tidak bisa dibaca';
    if (bad && n) m += `, ${bad} gagal`;
    if (list.length > take.length) m += ` (batas ${MAX_PHOTOS} gambar)`;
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
      card.classList.toggle('over', !!p && (p.w > a.w + 1e-6 || p.h + footH(p) > a.h + 1e-6));
    });
  }
  function photoCard(p, i) {
    const last = i === state.photos.length - 1;
    return `<div class="ph${p.fit === 'fit' ? ' is-fit' : ''}${flashId === p.id ? ' moved' : ''}" data-id="${p.id}">
      <div class="ph-top"><span class="item-no">${i + 1}</span><span class="ph-name">${esc(p.name)}</span>
        <button type="button" class="icon-btn" data-act="up" ${i === 0 ? 'disabled' : ''} aria-label="Naikkan urutan" title="Naikkan">${ic('up')}</button>
        <button type="button" class="icon-btn" data-act="down" ${last ? 'disabled' : ''} aria-label="Turunkan urutan" title="Turunkan">${ic('down')}</button>
        <button type="button" class="icon-btn del" data-act="del" aria-label="Hapus gambar" title="Hapus">${ic('trash')}</button></div>
      <div class="ph-body">
        <div class="ph-cropwrap"><div class="ph-crop"><img src="${photoURLs.get(p.id)}" alt="" draggable="false"></div>
          <div class="ph-hint">Geser gambar untuk atur posisi</div></div>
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
      <div class="ph-ex">
        <label class="chk"><input type="checkbox" class="ph-capon" ${p.capOn ? 'checked' : ''}><span>Keterangan</span></label>
        <input type="text" class="ph-cap" maxlength="80" placeholder="Tulis keterangan" value="${esc(p.cap)}" ${p.capOn ? '' : 'hidden'}>
        <label class="chk"><input type="checkbox" class="ph-tson" ${p.tsOn ? 'checked' : ''}><span>Timestamp</span></label>
        <input type="text" class="ph-ts" maxlength="40" placeholder="mis. 01/12/2026 14:30" value="${esc(p.ts)}" ${p.tsOn ? '' : 'hidden'}>
      </div>
      <div class="ph-foot">
        <label class="qty-l"><span>Jumlah</span><input type="text" inputmode="numeric" class="ph-qty" value="${p.qty}" aria-label="Jumlah salinan"></label>
        <button type="button" class="btn" data-act="rest">${ic('maximize')}Isi sisa ruang</button>
      </div>
    </div>`;
  }
  function renderPhotos() {
    const box = $('#photoList');
    $('#photoCount').textContent = state.photos.length ? `${state.photos.length} gambar` : '';
    if (!state.photos.length) {
      box.innerHTML = `<div class="empty-state card">${ic('image')}<b>Belum ada gambar</b><span>Tambahkan gambar dari galeri untuk dicetak sendiri atau digabung dengan label di menu Layout.</span></div>`;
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

  // Isi sisa ruang: ukuran gambar = ruang kosong terbesar yang tersisa (label & gambar lain tidak bergeser ke halaman baru)
  function fillRest(p) {
    const base = plan('layout', { exclude: p.id, arrange: 'auto' });
    if (base.res.error) { toast('Ada elemen yang melebihi area cetak'); return; }
    const f = base.res.free;
    if (!f) { toast('Tidak ada ruang kosong tersisa'); return; }
    const basePages = base.res.pages.length;
    let w = floor1(f.w), h = floor1(f.h - footH(p));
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
    if (!ok) { p.w = keep.w; p.h = keep.h; toast('Sisa ruang terlalu kecil untuk gambar'); return; }
    const card = $(`#photoList .ph[data-id="${p.id}"]`);
    if (card) { $('.ph-w', card).value = fmt(p.w); $('.ph-h', card).value = fmt(p.h); paintCrop($('.ph-crop', card), p); }
    flagOversize(); schedule(); save();
    toast(`Ukuran gambar: ${fmt(p.w)} × ${fmt(p.h)} cm`);
  }

  async function deletePhoto(id) {
    const p = photoById(id); if (!p) return;
    if (!confirm(`Hapus gambar "${p.name}"?`)) return;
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
      } else if (cl.contains('ph-capon')) {
        p.capOn = e.target.checked; $('.ph-cap', card).hidden = !p.capOn; flagOversize();
      } else if (cl.contains('ph-tson')) {
        p.tsOn = e.target.checked;
        const ti = $('.ph-ts', card);
        if (p.tsOn && !p.ts) { p.ts = p.taken || ''; ti.value = p.ts; }
        ti.hidden = !p.tsOn; flagOversize();
      } else if (cl.contains('ph-cap')) {
        p.cap = e.target.value; flagOversize();
      } else if (cl.contains('ph-ts')) {
        p.ts = e.target.value; flagOversize();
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

    // geser gambar di dalam bingkai (crop & posisi)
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

  // ---------- editor manual: geser elemen di halaman ----------
  const ED = { pl: null, els: [], sel: -1, zoom: 1, scale: 1, undo: [], drag: null, step: 0.1, pending: null };
  const Q = v => Math.round(v * 100);                 // cm → satuan 0,01 cm (bilangan bulat)
  const wU = v => Math.ceil(v * 100 - 1e-6);          // ukuran dibulatkan ke atas → tidak pernah menumpuk
  const r2 = v => Math.round(v * 100) / 100;
  const edBounds = () => {
    const s = paperSize(), m = state.paper.margin;
    return { lo: Math.ceil(m * 100 - 1e-6), hx: Math.floor((s.w - m) * 100 + 1e-6), hy: Math.floor((s.h - m) * 100 + 1e-6), pw: s.w, ph: s.h };
  };
  function rectOK(B, x, y, w, h, others) {
    const xi = Q(x), yi = Q(y), wi = wU(w), hi = wU(h);
    if (xi < B.lo || yi < B.lo || xi + wi > B.hx || yi + hi > B.hy) return false;
    for (const o of others) {
      if (xi < Q(o.x) + wU(o.w) && Q(o.x) < xi + wi && yi < Q(o.y) + wU(o.h) && Q(o.y) < yi + hi) return false;
    }
    return true;
  }
  const edOthers = (i) => ED.els.filter((e, j) => j !== i && e.page === ED.els[i].page);

  // Gerak sejauh mungkin ke arah target tanpa menabrak/keluar kertas (menyelip di sepanjang penghalang).
  function settle(B, E, others, tx, ty) {
    const ok = (x, y) => rectOK(B, x, y, E.w, E.h, others);
    tx = r2(tx); ty = r2(ty);
    if (ok(tx, ty)) return { x: tx, y: ty };
    const far = (fx, fy, gx, gy) => {
      if (ok(gx, gy)) return { x: gx, y: gy };
      let lo = 0, hi = 1;
      for (let n = 0; n < 16; n++) {
        const mid = (lo + hi) / 2;
        if (ok(r2(fx + (gx - fx) * mid), r2(fy + (gy - fy) * mid))) lo = mid; else hi = mid;
      }
      return { x: r2(fx + (gx - fx) * lo), y: r2(fy + (gy - fy) * lo) };
    };
    const c1 = far(E.x, E.y, tx, E.y), c2 = far(c1.x, c1.y, c1.x, ty);
    const d1 = far(E.x, E.y, E.x, ty), d2 = far(d1.x, d1.y, tx, d1.y);
    const dist = p => (p.x - tx) * (p.x - tx) + (p.y - ty) * (p.y - ty);
    return dist(c2) <= dist(d2) ? c2 : d2;
  }
  // Magnet: menempel ke tepi kertas/elemen lain (dengan jarak antarlabel) atau rata dengan tepi mereka.
  function snapTo(B, E, others, tx, ty, thr) {
    const g = state.paper.gap;
    let sx = null, sy = null, dx = thr, dy = thr;
    const tx_ = c => { const d = Math.abs(tx - c); if (d < dx) { dx = d; sx = c; } };
    const ty_ = c => { const d = Math.abs(ty - c); if (d < dy) { dy = d; sy = c; } };
    tx_(B.lo / 100); tx_(B.hx / 100 - E.w); ty_(B.lo / 100); ty_(B.hy / 100 - E.h);
    others.forEach(o => {
      tx_(o.x + o.w + g); tx_(o.x - E.w - g); tx_(o.x); tx_(o.x + o.w - E.w);
      ty_(o.y + o.h + g); ty_(o.y - E.h - g); ty_(o.y); ty_(o.y + o.h - E.h);
    });
    return { x: sx != null ? sx : Math.round(tx * 10) / 10, y: sy != null ? sy : Math.round(ty * 10) / 10 };
  }

  // titik awal manual = susunan Auto Arrange saat ini
  function seedManual() {
    const pl = plan('layout', { arrange: 'auto' }), map = {};
    if (!pl.res.error) pl.res.pages.forEach((cells, pi) => cells.forEach(c => { map[pl.groups[c.gi].keys[c.k]] = [pi, c.x, c.y]; }));
    state.layout.manual = map; save();
  }

  function buildEditorEls(pl) {
    ED.els = [];
    pl.res.pages.forEach((cells, pi) => cells.forEach(c => {
      const g = pl.groups[c.gi], it = g.items[c.k], d = dimOf(g.kind, it);
      ED.els.push({ key: g.keys[c.k], gi: c.gi, k: c.k, kind: g.kind, rot: !!c.rot, w: c.rot ? d.h : d.w, h: c.rot ? d.w : d.h, x: c.x, y: c.y, page: pi });
    }));
  }
  function edName(E) {
    const it = ED.pl.groups[E.gi].items[E.k];
    if (E.kind === 'head') return 'Kepala Kunci · ' + it;
    if (E.kind === 'doc') return 'Dokumen · Label alamat';
    if (E.kind === 'ring') return 'Key Ring · ' + ((it.main || it.foot || '').trim());
    return 'Gambar · ' + it.name;
  }
  const edEl = i => $(`#editCanvas .ed-el[data-i="${i}"]`);

  function renderEditor() {
    const pl = ED.pl, makers = pl.groups.map(g => makerFor(g.kind));
    const n = ED.els.reduce((m, e) => Math.max(m, e.page + 1), 1);
    let html = '';
    for (let p = 0; p < n; p++) {
      const inner = ED.els.map((E, i) => E.page !== p ? '' :
        `<div class="ed-el${i === ED.sel ? ' sel' : ''}" data-i="${i}" style="position:absolute;left:${r4(E.x)}cm;top:${r4(E.y)}cm;width:${E.w}cm;height:${E.h}cm">` +
        `${makers[E.gi](pl.groups[E.gi].items[E.k], E.rot ? rotStyle(E.w) : '')}</div>`).join('');
      html += `<div class="page-tag">Halaman ${p + 1} dari ${n}</div>` +
        `<div class="sheet-wrap" data-w="${pl.res.pw}" data-h="${pl.res.ph}"><div class="sheet-scale">` +
        `<div class="sheet" style="--sw:${pl.res.pw}cm;--sh:${pl.res.ph}cm;width:var(--sw);height:var(--sh)">${inner}</div></div></div>`;
    }
    $('#editCanvas').innerHTML = html;
    fitEditor(); edPanel();
  }
  function fitEditor() {
    const cv = $('#editCanvas');
    if (!cv || $('#editView').hidden) return;
    const avail = Math.max(200, cv.clientWidth - 24) * ED.zoom;
    fitSheets(cv, avail);
    const first = $('.sheet-wrap', cv);
    ED.scale = first ? avail / (+first.dataset.w * PX_CM) : 1;
    cv.style.setProperty('--inv', String(1 / ED.scale));
    $('#edZoom').textContent = Math.round(ED.zoom * 100) + '%';
  }
  function edSetZoom(z) {
    z = clamp(z, 1, 6);
    const cv = $('#editCanvas');
    const rx = (cv.scrollLeft + cv.clientWidth / 2) / (cv.scrollWidth || 1), ry = (cv.scrollTop + cv.clientHeight / 2) / (cv.scrollHeight || 1);
    ED.zoom = z; fitEditor();
    cv.scrollLeft = rx * cv.scrollWidth - cv.clientWidth / 2;
    cv.scrollTop = ry * cv.scrollHeight - cv.clientHeight / 2;
  }

  function edPanel() {
    const E = ED.els[ED.sel];
    $('#edHint').hidden = !!E; $('#edSel').hidden = !E;
    $('#edUndo').disabled = !ED.undo.length;
    if (!E) return;
    $('#edName').textContent = edName(E);
    $('#edSize').textContent = `${fmt(E.w)} × ${fmt(E.h)} cm`;
    $('#edPage').textContent = 'Hal. ' + (E.page + 1);
    edFillInputs(true);
  }
  function edFillInputs(force) {
    const E = ED.els[ED.sel]; if (!E) return;
    const ax = $('#edX'), ay = $('#edY');
    if (force || document.activeElement !== ax) { ax.value = fmt(E.x); ax.classList.remove('invalid'); }
    if (force || document.activeElement !== ay) { ay.value = fmt(E.y); ay.classList.remove('invalid'); }
  }
  function edSelect(i) {
    if (ED.sel === i) return;
    const prev = edEl(ED.sel); if (prev) prev.classList.remove('sel');
    ED.sel = i;
    const cur = edEl(i); if (cur) cur.classList.add('sel');
    edPanel();
  }
  function edPaint(i) {
    const E = ED.els[i], el = edEl(i);
    if (el) { el.style.left = r4(E.x) + 'cm'; el.style.top = r4(E.y) + 'cm'; }
    if (i === ED.sel) edFillInputs(false);
  }

  // simpan semua posisi (halaman kosong dihapus & dinomori ulang) lalu segarkan ringkasan
  function edStore() {
    const used = Array.from(new Set(ED.els.map(e => e.page))).sort((x, y) => x - y);
    const remap = new Map(used.map((p, i) => [p, i]));
    const shifted = used.some((p, i) => p !== i), map = {};
    ED.els.forEach(e => { e.page = remap.get(e.page); map[e.key] = e.rot ? [e.page, r4(e.x), r4(e.y), 1] : [e.page, r4(e.x), r4(e.y)]; });
    state.layout.manual = map; save(); schedule();
    if (shifted) renderEditor();
  }
  function edCommit(before) {
    if (before != null) { ED.undo.push(before); if (ED.undo.length > 30) ED.undo.shift(); }
    edStore(); $('#edUndo').disabled = !ED.undo.length;
    if (ED.sel >= 0) $('#edPage').textContent = 'Hal. ' + (ED.els[ED.sel].page + 1);
  }
  function edUndo() {
    const snap = ED.undo.pop(); if (snap == null) return;
    const key = ED.sel >= 0 && ED.els[ED.sel] ? ED.els[ED.sel].key : null;
    try { state.layout.manual = JSON.parse(snap); } catch (e) { return; }
    save();
    ED.pl = plan('layout'); buildEditorEls(ED.pl);
    ED.sel = key ? ED.els.findIndex(e => e.key === key) : -1;
    renderEditor(); schedule();
  }
  const edSnap = () => JSON.stringify(state.layout.manual);

  function edNudge(dx, dy) {
    const E = ED.els[ED.sel]; if (!E) return;
    const B = edBounds(), before = edSnap();
    const r = settle(B, E, edOthers(ED.sel), E.x + dx, E.y + dy);
    if (r.x === E.x && r.y === E.y) { toast('Terhalang elemen lain atau tepi kertas'); return; }
    E.x = r.x; E.y = r.y; edPaint(ED.sel); edCommit(before);
  }
  function edRotate() {
    const E = ED.els[ED.sel]; if (!E) return;
    const B = edBounds(), others = edOthers(ED.sel), before = edSnap();
    const nw = E.h, nh = E.w;
    let pos = null;
    if (rectOK(B, E.x, E.y, nw, nh, others)) pos = { x: E.x, y: E.y };
    else {
      const free = [{ x: B.lo, y: B.lo, w: B.hx - B.lo, h: B.hy - B.lo }];
      others.forEach(o => placeRect(free, Q(o.x), Q(o.y), wU(o.w), wU(o.h)));
      const f = bestPos(free, wU(nw), wU(nh));
      if (f) pos = { x: f.x / 100, y: f.y / 100 };
    }
    if (!pos) { toast('Tidak muat diputar di halaman ini'); return; }
    E.rot = !E.rot; E.w = nw; E.h = nh; E.x = pos.x; E.y = pos.y;
    edCommit(before); renderEditor();
  }
  function edMovePage(dir) {
    const E = ED.els[ED.sel]; if (!E) return;
    const target = E.page + dir;
    if (target < 0) { toast('Ini sudah halaman pertama'); return; }
    const last = ED.els.reduce((m, e) => Math.max(m, e.page), 0);
    if (target > last && ED.els.filter(e => e.page === E.page).length < 2) { toast('Halaman ini hanya berisi elemen ini'); return; }
    const B = edBounds(), others = ED.els.filter((e, j) => j !== ED.sel && e.page === target);
    let pos = null;
    if (rectOK(B, E.x, E.y, E.w, E.h, others)) pos = { x: E.x, y: E.y };
    else {
      const free = [{ x: B.lo, y: B.lo, w: B.hx - B.lo, h: B.hy - B.lo }];
      others.forEach(o => placeRect(free, Q(o.x), Q(o.y), wU(o.w), wU(o.h)));
      const f = bestPos(free, wU(E.w), wU(E.h));
      if (f) pos = { x: f.x / 100, y: f.y / 100 };
    }
    if (!pos) { toast('Tidak ada ruang kosong di halaman itu'); return; }
    const before = edSnap();
    E.page = target; E.x = pos.x; E.y = pos.y;
    edCommit(before); renderEditor();
    const el = edEl(ED.sel); if (el) el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
  }

  function openEditor() {
    if (state.layout.arrange !== 'manual') return;
    const pl = plan('layout');
    if (!pl.els.length) { toast('Mode Manual berlaku untuk Kepala Kunci, Key Ring, Gambar, dan Dokumen. Aktifkan salah satunya.'); return; }
    if (pl.res.error) { toast('Ada elemen lebih besar dari area cetak. Perbaiki dulu.'); return; }
    ED.pl = pl; buildEditorEls(pl);
    ED.sel = -1; ED.zoom = 1; ED.undo = []; ED.drag = null; ED.pending = null;
    $('#editView').hidden = false;
    document.body.classList.add('result-open');
    try { history.pushState({ e: 1 }, ''); } catch (e) { /* abaikan */ }
    renderEditor();
  }
  function closeEditor(fromPop) {
    if ($('#editView').hidden) return;
    $('#editView').hidden = true;
    document.body.classList.remove('result-open');
    $('#editCanvas').innerHTML = '';
    ED.pl = null; ED.els = []; ED.sel = -1; ED.drag = null;
    if (!fromPop && history.state && history.state.e) history.back();
    schedule();
  }

  function bindEditor() {
    const cv = $('#editCanvas');
    cv.addEventListener('pointerdown', e => {
      const el = e.target.closest('.ed-el'); if (!el) return;
      const i = +el.dataset.i;
      // mouse: langsung geser; sentuh: ketuk dulu untuk memilih, baru geser (agar layar tetap bisa di-scroll)
      if (!(e.pointerType === 'mouse' || i === ED.sel)) return;
      edSelect(i);
      const E = ED.els[i];
      ED.drag = { i, sx: e.clientX, sy: e.clientY, ox: E.x, oy: E.y, pid: e.pointerId, moved: false,
        B: edBounds(), others: edOthers(i), before: edSnap(), el };
      try { el.setPointerCapture(e.pointerId); } catch (err) { /* abaikan */ }
    });
    cv.addEventListener('pointermove', e => {
      const d = ED.drag; if (!d || e.pointerId !== d.pid) return;
      const k = 1 / (PX_CM * ED.scale), dxp = e.clientX - d.sx, dyp = e.clientY - d.sy;
      if (!d.moved && Math.hypot(dxp, dyp) < 3) return;
      d.moved = true;
      const E = ED.els[d.i];
      const s = snapTo(d.B, E, d.others, d.ox + dxp * k, d.oy + dyp * k, Math.min(0.5, 7 * k));
      const r = settle(d.B, E, d.others, s.x, s.y);
      E.x = r.x; E.y = r.y; edPaint(d.i);
    });
    const end = () => {
      const d = ED.drag; if (!d) return;
      ED.drag = null;
      if (d.moved) edCommit(d.before);
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('click', e => { const el = e.target.closest('.ed-el'); edSelect(el ? +el.dataset.i : -1); });

    ['edX', 'edY'].forEach(id => {
      const inp = $('#' + id);
      inp.addEventListener('input', () => {
        const E = ED.els[ED.sel]; if (!E) return;
        const x = parseFloat(String($('#edX').value).replace(',', '.')), y = parseFloat(String($('#edY').value).replace(',', '.'));
        if (!isFinite(x) || !isFinite(y) || !rectOK(edBounds(), x, y, E.w, E.h, edOthers(ED.sel))) { inp.classList.add('invalid'); return; }
        $('#edX').classList.remove('invalid'); $('#edY').classList.remove('invalid');
        if (ED.pending == null) ED.pending = edSnap();
        E.x = r2(x); E.y = r2(y); edPaint(ED.sel);
      });
      inp.addEventListener('change', () => {
        if (ED.pending != null) { const b = ED.pending; ED.pending = null; edCommit(b); }
        edFillInputs(true);
      });
    });
    $('#edLeft').addEventListener('click', () => edNudge(-ED.step, 0));
    $('#edRight').addEventListener('click', () => edNudge(ED.step, 0));
    $('#edUp').addEventListener('click', () => edNudge(0, -ED.step));
    $('#edDown').addEventListener('click', () => edNudge(0, ED.step));
    $('#edStep').addEventListener('click', e => {
      const b = e.target.closest('button[data-step]'); if (!b) return;
      ED.step = parseFloat(b.dataset.step);
      $$('#edStep button').forEach(x => x.classList.toggle('on', x === b));
    });
    $('#edPrev').addEventListener('click', () => edMovePage(-1));
    $('#edNext').addEventListener('click', () => edMovePage(1));
    $('#edUndo').addEventListener('click', edUndo);
    $('#edRot').addEventListener('click', edRotate);
    $('#edZoomIn').addEventListener('click', () => edSetZoom(ED.zoom * 1.5));
    $('#edZoomOut').addEventListener('click', () => edSetZoom(ED.zoom / 1.5));
    $('#btnEditDone').addEventListener('click', () => closeEditor(false));

    $('#btnEditLayout').addEventListener('click', openEditor);
    $('#btnReseed').addEventListener('click', () => {
      if (!confirm('Susun ulang dari Auto Arrange? Posisi manual yang sudah Anda atur akan diganti.')) return;
      seedManual(); schedule(); toast('Susunan manual diatur ulang dari Auto Arrange');
    });
  }

  // ---------- reset ----------
  async function resetAll() {
    if (!confirm('Kembalikan semua pengaturan ke default? Teks, logo, dan gambar akan dihapus (font impor tetap tersimpan).')) return;
    const oldPhotos = state.photos.slice();
    state = defaults();
    oldPhotos.forEach(p => {
      const u = photoURLs.get(p.id); if (u) URL.revokeObjectURL(u);
      idb.del('photo:' + p.id).catch(() => { });
    });
    photoURLs.clear();
    setLogo(null); setDocLogo(null);
    try { await idb.del('logo'); await idb.del('doclogo'); } catch (e) { /* abaikan */ }
    try { localStorage.removeItem(LS_KEY); } catch (e) { /* abaikan */ }
    syncEls(); renderItems(); renderDocItems(); renderTjItems(); renderPhotos(); applyTab(); schedule();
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
    fillFontSelects(); fillTjSelects();
    bindAll();
    bindItems();
    bindPhotos();
    bindEditor();
    bindDocItems(); bindTjItems();
    syncEls(); renderItems(); renderDocItems(); renderTjItems(); renderPhotos(); applyTab(); schedule();

    $$('.nav-item[data-tab]').forEach(t => t.addEventListener('click', () => setTab(t.dataset.tab)));
    document.addEventListener('click', e => { const g = e.target.closest('[data-goto]'); if (g) setTab(g.dataset.goto); });
    $('#btnGenerate').addEventListener('click', generate);
    $('#btnPrint').addEventListener('click', doPrint);
    $('#btnBack').addEventListener('click', () => closeResult(false));
    $('#btnReset').addEventListener('click', resetAll);
    $('#btnDocLogo').addEventListener('click', () => $('#docLogoFile').click());
    $('#docLogoFile').addEventListener('change', e => { onDocLogoFile(e.target.files[0]); e.target.value = ''; });
    $('#btnDocLogoDel').addEventListener('click', async () => {
      setDocLogo(null); try { await idb.del('doclogo'); } catch (e) { /* abaikan */ }
    });
    $('#btnLogo').addEventListener('click', () => $('#logoFile').click());
    $('#logoFile').addEventListener('change', e => { onLogoFile(e.target.files[0]); e.target.value = ''; });
    $('#btnLogoDel').addEventListener('click', async () => {
      setLogo(null); try { await idb.del('logo'); } catch (e) { /* abaikan */ }
    });

    window.addEventListener('popstate', () => { closeEditor(true); closeResult(true); });
    window.addEventListener('resize', () => { fitResult(); fitEditor(); schedule(); });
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
    const pDocLogo = idb.get('doclogo').then(b => { if (b) setDocLogo(b); }).catch(() => { });
    const pPhotos = loadPhotos().catch(() => { });

    // muat font agar pengukuran teks akurat, lalu render ulang
    let pWeb = Promise.resolve();
    if (document.fonts && document.fonts.load) {
      const loads = [];
      Object.keys(FONTS).forEach(k => {
        const f = FONTS[k].fam; if (!f) return;
        loads.push(document.fonts.load(`700 16px "${f}"`), document.fonts.load(`400 16px "${f}"`));
      });
      pWeb = Promise.allSettled(loads).then(() => { docCache.clear(); schedule(); });
      if (document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', () => { docCache.clear(); schedule(); });
    }
    const wait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
    pWeb = wait(pWeb, 2500); // jangan menahan aplikasi bila font web lambat/offline
    pWeb.then(() => boot.set(55));
    Promise.allSettled([pFonts, pLogo, pDocLogo, pPhotos]).then(() => boot.set(85));
    Promise.allSettled([pWeb, pFonts, pLogo, pDocLogo, pPhotos]).then(() => { docCache.clear(); schedule(); boot.ready(); });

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
