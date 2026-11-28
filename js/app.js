/* CÔS Concept Store — behaviour (no dependencies, classic script so it also runs from file://) */
(() => {
  'use strict';

  const D = window.COS_DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body, root = document.documentElement;
  const P = Object.fromEntries(D.products.map(p => [p.id, p]));
  const S = Object.fromEntries(D.stores.map(s => [s.id, s]));
  const C = Object.fromEntries(D.cats.map(c => [c.id, c]));
  const src = (id, size) => `assets/p/${id}-${size}.webp`;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const desk = matchMedia('(min-width: 900px)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const mod = (n, m) => ((n % m) + m) % m;
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const icon = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
  const pad2 = n => String(n).padStart(2, '0');
  const setInert = v => $$('#main, .dock, .brand, .chrome--status').forEach(el => { el.inert = v; });
  const trap = box => box.addEventListener('keydown', e => {           // keep Tab inside an open dialog
    if (e.key !== 'Tab') return;
    const f = $$('a[href], button:not([disabled])', box).filter(x => x.offsetParent !== null);
    if (!f.length) return;
    const first = f[0], last = f[f.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });

  /* --vh in px: stable on phones whose address bar resizes the viewport */
  let vhW = 0, vhH = 0;
  function setVh(force) {
    if (force || innerWidth !== vhW || Math.abs(innerHeight - vhH) > 130) {
      vhW = innerWidth; vhH = innerHeight;
      root.style.setProperty('--vh', innerHeight * 0.01 + 'px');
      return true;
    }
    return false;
  }
  setVh(true);

  /* ================================================================== vitrina (pared curva) */
  const Wall = (() => {
    const wall = $('.wall'), stage = $('.wall__stage');
    const order = D.wall, N = order.length, SHIFT = 2;
    // tile colours follow the grid position (neighbours always differ), nudged by how light the product is
    const TONES = ['bone', 'sage', 'mist', 'bone', 'deep', 'paper', 'bone', 'mist', 'sage', 'paper'];
    const toneAt = (index, row, p) => {
      const t = TONES[mod(index + 2 * row, TONES.length)];
      if (p.l > 0.7 && (t === 'bone' || t === 'paper')) return 'sage';
      if (p.l < 0.4 && (t === 'deep' || t === 'sage')) return 'mist';
      return t;
    };
    let tw, th, sx, sy, rows, cols, half, Rc, Rv;
    let slots = [];
    let offset = 0, vel = 0, drag = null, hover = false, drift = 0, running = false, covered = false, lastT = 0;
    let tiltX = 0, tiltY = 0, toTiltX = 0, toTiltY = 0, hp = 0, intro = true;
    const DRIFT = reduced ? 0 : 15;                       // px per second

    function measure() {
      const vw = innerWidth, vh = innerHeight, d = desk.matches;
      tw = Math.round(d ? clamp(vw * 0.15, 172, 252) : clamp(vw * 0.4, 132, 196));
      th = Math.round(tw * 1.2);
      const gap = Math.round(tw * (d ? 0.11 : 0.085));
      sx = tw + gap; sy = th + gap;
      rows = Math.ceil(vh / sy) + 1;
      cols = Math.ceil(vw / sx) + 3; if (cols % 2 === 0) cols++;
      half = (cols - 1) / 2;
      Rc = d ? vw * 0.78 : vw * 1.1;
      Rv = vh * (d ? 1.7 : 2.3);
      wall.style.setProperty('--tw', tw + 'px');
      wall.style.setProperty('--th', th + 'px');
      // phones: line a row up so it ends just above the headline instead of running behind it
      let cy = vh * 0.44;
      if (!d) {
        const copy = $('.hero__copy'), limit = vh - (copy.offsetHeight + parseFloat(getComputedStyle(copy).bottom)) - 22;
        let best = Infinity;
        for (let j = 0; j < rows; j++) {
          const c = limit - ((j - (rows - 1) / 2) * sy + th / 2);
          if (Math.abs(c - vh * 0.4) < Math.abs(best - vh * 0.4)) best = c;
        }
        cy = best;
      }
      stage.style.top = Math.round(cy) + 'px';
      wall.style.perspective = Math.round(d ? Math.max(900, vw * 0.8) : vw * 2) + 'px';
    }

    function build() {
      stage.textContent = '';
      slots = [];
      for (let k = 0; k < cols; k++) {
        const col = { index: null, tiles: [] };
        for (let j = 0; j < rows; j++) {
          const el = document.createElement('div');
          el.className = 'tile';
          el.innerHTML = '<div class="tile__card"><img alt="" decoding="async" draggable="false"><span class="tile__label"><b></b></span></div>';
          stage.appendChild(el);
          col.tiles.push({ el, card: el.firstChild, img: el.querySelector('img'), name: el.querySelector('b'), row: j });
        }
        slots.push(col);
      }
    }

    function assign(col, index) {
      col.index = index;
      for (const t of col.tiles) {
        const pid = order[mod((index + SHIFT) * rows + t.row, N)], p = P[pid];
        t.el.dataset.pid = pid;
        t.card.className = 'tile__card tone-' + toneAt(index, t.row, p);
        t.img.src = src(pid, 400);
        t.name.textContent = S[p.store].name;
        if (intro) t.card.style.setProperty('--d', (Math.hypot(index, t.row - (rows - 1) / 2) * 0.075).toFixed(2) + 's');
      }
    }

    function render() {
      const base = Math.floor(offset / sx + 0.5) - half;
      for (let k = 0; k < cols; k++) {
        const index = base + k, col = slots[mod(index, cols)];
        if (col.index !== index) assign(col, index);
        const x = index * sx - offset, a = x / Rc, X = Rc * Math.sin(a), Zx = Rc * (1 - Math.cos(a));
        for (const t of col.tiles) {
          const y = (t.row - (rows - 1) / 2) * sy, b = y / Rv;
          t.el.style.transform = `translate3d(${X.toFixed(1)}px,${(Rv * Math.sin(b)).toFixed(1)}px,${(Zx + Rv * (1 - Math.cos(b))).toFixed(1)}px) rotateY(${(-a).toFixed(4)}rad) rotateX(${b.toFixed(4)}rad)`;
        }
      }
      stage.style.transform = `translate3d(0,${(hp * innerHeight * 0.07).toFixed(1)}px,${(-hp * 340).toFixed(1)}px) rotateX(${(tiltX + hp * 9).toFixed(3)}deg) rotateY(${tiltY.toFixed(3)}deg)`;
    }

    function tick(t) {
      if (!running || covered || document.hidden) { lastT = t; return; }
      const dt = Math.min(0.05, Math.max(0.001, (t - lastT) / 1000)); lastT = t;
      if (!drag) {
        offset += vel * dt;
        vel *= Math.pow(0.045, dt);
        if (Math.abs(vel) < 3) vel = 0;
        drift = lerp(drift, hover ? 0 : DRIFT, 0.04);
        offset += drift * dt;
      }
      tiltX = lerp(tiltX, toTiltX, 0.06); tiltY = lerp(tiltY, toTiltY, 0.06);
      render();
    }

    /* drag (mouse + touch; vertical swipes stay with the page thanks to touch-action: pan-y) */
    wall.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, off: offset, moved: 0, lastX: e.clientX, lastT: performance.now(), v: 0, target: e.target };
      vel = 0;
      try { wall.setPointerCapture(e.pointerId); } catch (_) { /* older browsers */ }
    });
    wall.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) {
        if (e.pointerType === 'mouse') { toTiltY = (e.clientX / innerWidth - 0.5) * 5; toTiltX = -(e.clientY / innerHeight - 0.5) * 3.5; }
        return;
      }
      const dx = e.clientX - drag.x;
      drag.moved = Math.max(drag.moved, Math.abs(dx), Math.abs(e.clientY - drag.y));
      offset = drag.off - dx;
      const now = performance.now(), dtt = now - drag.lastT;
      if (dtt > 4) { drag.v = lerp(drag.v, -(e.clientX - drag.lastX) / dtt * 1000, 0.6); drag.lastX = e.clientX; drag.lastT = now; }
      if (drag.moved > 6) { wall.classList.add('is-drag'); Intro.dismissHint(); }
    });
    const endDrag = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const d = drag; drag = null;
      wall.classList.remove('is-drag');
      if (e.type === 'pointerup' && d.moved < 7) {
        const tile = d.target.closest && d.target.closest('.tile');
        if (tile && tile.dataset.pid) Sheet.open(P[tile.dataset.pid].store, { focus: tile.dataset.pid });
      } else if (performance.now() - d.lastT < 120) vel = clamp(d.v, -3200, 3200);
    };
    wall.addEventListener('pointerup', endDrag);
    wall.addEventListener('pointercancel', endDrag);
    wall.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') hover = true; });
    wall.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') { hover = false; toTiltX = toTiltY = 0; } });
    wall.addEventListener('wheel', e => {                 // sideways trackpad scroll moves the wall
      if (Math.abs(e.deltaX) > Math.abs(e.deltaY) * 1.2) { e.preventDefault(); offset += e.deltaX; vel = 0; Intro.dismissHint(); }
    }, { passive: false });
    wall.addEventListener('dragstart', e => e.preventDefault());

    return {
      init() { measure(); build(); render(); },
      urls() { return [...new Set(slots.flatMap(c => c.tiles.map(t => t.img.getAttribute('src'))))]; },
      upcoming() {                                         // product ids in the order the drift will bring them in
        const start = mod((half + SHIFT + 1) * rows, N);
        return order.map((_, i) => order[(start + i) % N]);
      },
      start() { running = true; lastT = performance.now(); },
      endIntro() { intro = false; for (const c of slots) for (const t of c.tiles) t.card.style.setProperty('--d', '0s'); },
      progress(v) { hp = v; covered = v >= 0.995; if (!running || covered) return; },
      resize() {
        const r0 = rows, c0 = cols; measure();
        if (rows !== r0 || cols !== c0) { intro = false; build(); }
        for (const c of slots) c.index = null;
        render();
      },
      tick,
    };
  })();

  /* ================================================================== hoja de tienda */
  const Sheet = (() => {
    const el = $('#sheet'), panel = $('.sheet__panel'), scroller = $('.sheet__scroll'), catEl = $('.sheet__cat');
    let current = null, lastFocus = null, closing = null;

    const tile = p => {
      const tag = p.post ? 'a' : 'div';
      const attrs = p.post ? ` href="${esc(p.post)}" target="_blank" rel="noopener" aria-label="${esc(p.name)}. Ver la publicación en Instagram"` : '';
      return `<${tag} class="ptile tone-${p.tone}" data-pid="${p.id}"${attrs}>` +
        (p.ref ? '<span class="ptile__ref">Foto de referencia</span>' : '') +
        (p.post ? `<span class="ptile__go">${icon('i-out')}</span>` : '') +
        `<img src="${src(p.id, 800)}" alt="${esc(p.name)}" loading="lazy" decoding="async">` +
        `<span class="ptile__brand">${esc(p.brand || '')}</span><span class="ptile__name">${esc(p.name)}</span>` +
        (p.price ? `<span class="ptile__row"><span>${esc(p.price)}</span></span>` : '') + `</${tag}>`;
    };

    function render(id, focusPid) {
      const s = S[id], c = C[s.cat];
      let prods = s.products.map(pid => P[pid]);
      if (focusPid && P[focusPid]) prods = [P[focusPid], ...prods.filter(p => p.id !== focusPid)];
      const lead = prods.length > 1 && (prods.length % 2 === 1 || !!focusPid);
      const i = D.stores.findIndex(x => x.id === id), prev = D.stores[mod(i - 1, D.stores.length)], next = D.stores[mod(i + 1, D.stores.length)];
      current = id;
      catEl.innerHTML = `<span>${esc(c.long)} · ${pad2(i + 1)} / ${D.stores.length}</span><b>${esc(s.name)}</b>`;
      el.classList.remove('is-scrolled');
      const grid = prods.length
        ? `<div class="sheet__grid${prods.length === 1 ? ' is-solo' : lead ? ' is-lead' : ''}">${prods.map(tile).join('')}</div>`
        : `<p class="sheet__empty">Esta guía todavía no tiene fotos de sus productos.${s.ig ? ' Mientras tanto, su Instagram lo muestra todo.' : ' Lo mejor es pasar a verla en persona.'}</p>`;
      scroller.innerHTML =
        `<h2 class="sheet__title" id="sheet-title">${esc(s.full || s.name)}</h2>` +
        `<p class="sheet__tagline">${esc(s.tagline)}</p><p class="sheet__blurb">${esc(s.blurb)}</p>` +
        `<ul class="sheet__tags">${s.tags.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` +
        (s.ig ? `<div class="sheet__cta"><a class="pill pill--dark" href="https://www.instagram.com/${esc(s.ig)}/" target="_blank" rel="noopener">${icon('i-ig')} @${esc(s.ig)}</a></div>` : '') +
        grid +
        `<nav class="sheet__nav" aria-label="Otras tiendas"><button type="button" data-store="${prev.id}"><small>Anterior</small><span>${esc(prev.name)}</span></button>` +
        `<button type="button" data-store="${next.id}"><small>Siguiente</small><span>${esc(next.name)}</span></button></nav>`;
      scroller.scrollTop = 0;
    }
    scroller.addEventListener('scroll', () => el.classList.toggle('is-scrolled', scroller.scrollTop > 90), { passive: true });

    function show() {
      clearTimeout(closing);
      if (!el.hidden) return;
      lastFocus = document.activeElement;
      el.hidden = false;
      root.classList.add('is-locked');
      setInert(true);
      requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('is-open'); panel.focus({ preventScroll: true }); }));
    }
    function hide() {
      if (el.hidden) return;
      el.classList.remove('is-open');
      root.classList.remove('is-locked');
      setInert(false);
      current = null;
      closing = setTimeout(() => { el.hidden = true; scroller.innerHTML = ''; }, 700);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }

    function open(id, { push = true, focus = null } = {}) {
      if (!S[id]) return;
      Spot.close();
      const wasOpen = !el.hidden && current;
      render(id, focus);
      show();
      const url = '#tienda/' + id;
      if (wasOpen) history.replaceState({ cos: 'sheet' }, '', url);
      else if (push) history.pushState({ cos: 'sheet' }, '', url);
    }
    function close() {
      if (el.hidden) return;
      if (history.state && history.state.cos === 'sheet') history.back();      // popstate does the hiding
      else { history.replaceState(null, '', location.pathname + location.search); hide(); }
    }
    function fromLocation() {
      const m = location.hash.match(/^#tienda\/([a-z0-9-]+)$/);
      if (m && S[m[1]]) { if (current !== m[1]) { render(m[1]); show(); } }
      else hide();
    }
    addEventListener('popstate', fromLocation);

    trap(panel);

    /* swipe the handle down to close on phones */
    let sw = null;
    $('.sheet__bar').addEventListener('touchstart', e => { sw = { y: e.touches[0].clientY, dy: 0 }; }, { passive: true });
    $('.sheet__bar').addEventListener('touchmove', e => {
      if (!sw) return;
      sw.dy = Math.max(0, e.touches[0].clientY - sw.y);
      panel.style.transition = 'none'; panel.style.transform = `translateY(${sw.dy}px)`;
    }, { passive: true });
    $('.sheet__bar').addEventListener('touchend', () => {
      if (!sw) return;
      panel.style.transition = ''; panel.style.transform = '';
      if (sw.dy > 90) close();
      sw = null;
    });

    return { open, close, fromLocation, get isOpen() { return !el.hidden; } };
  })();

  /* ================================================================== sorprendeme */
  const Spot = (() => {
    const el = $('#spot'), card = $('.spot__card'), stage = $('.spot__stage'), imgEl = $('img', stage), h2 = $('h2', el), store = $('.spot__store');
    let pick = null, busy = false, recent = [], lastFocus = null, closing = null;

    const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const paint = (p, size, cls) => { stage.className = `spot__stage tone-${p.tone}${cls ? ' ' + cls : ''}`; imgEl.src = src(p.id, size); imgEl.alt = cls === 'is-landed' ? p.name : ''; };

    async function roll() {
      if (busy) return;
      busy = true; el.classList.add('is-busy');
      const pool = shuffle(D.products).filter(p => !recent.includes(p.id));
      pick = pool[0]; recent = [pick.id, ...recent].slice(0, 14);
      const hi = new Image(); hi.src = src(pick.id, 800);
      if (!reduced) for (let i = 0; i < 7; i++) {
        paint(pool[i + 1] || pool[0], 400, ''); void stage.offsetWidth; stage.classList.add('is-shuffling');
        await sleep(74 + i * 24);
      }
      paint(pick, 400, ''); void stage.offsetWidth; stage.classList.add('is-landed');
      const swap = () => { if (pick && imgEl.src.includes(pick.id)) imgEl.src = hi.src; };
      if (hi.complete) swap(); else hi.onload = swap;
      imgEl.alt = pick.name;
      h2.textContent = pick.name;
      store.innerHTML = `${pick.brand ? esc(pick.brand) + ' · ' : ''}en <b>${esc(S[pick.store].name)}</b>${pick.ref ? '<small>Foto de referencia</small>' : ''}`;
      el.classList.remove('is-busy'); busy = false;
    }

    function open() {
      clearTimeout(closing);
      if (el.hidden) {
        lastFocus = document.activeElement;
        el.hidden = false; root.classList.add('is-locked'); setInert(true);
        requestAnimationFrame(() => requestAnimationFrame(() => { el.classList.add('is-open'); card.focus({ preventScroll: true }); }));
      }
      roll();
    }
    function close() {
      if (el.hidden) return;
      el.classList.remove('is-open');
      if (!Sheet.isOpen) { root.classList.remove('is-locked'); setInert(false); }
      closing = setTimeout(() => { el.hidden = true; }, 450);
      if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
    }
    trap(card);
    $('[data-spot-again]').addEventListener('click', roll);
    $('[data-spot-store]').addEventListener('click', () => { if (!pick) return; const p = pick; close(); Sheet.open(p.store, { focus: p.id }); });
    return { open, close, get isOpen() { return !el.hidden; } };
  })();

  /* ================================================================== contenido generado */
  function renderManifesto() {
    const h = $('[data-words]');
    const seq = [];
    const wrap = node => {
      for (const n of [...node.childNodes]) {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(part => {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
            const s = document.createElement('span'); s.className = 'w'; s.textContent = part; seq.push(s); frag.appendChild(s);
          });
          n.replaceWith(frag);
        } else if (n.classList && n.classList.contains('chip')) {
          const p = P[n.dataset.chip];
          if (p) { n.classList.add('tone-' + (p.tone === 'bone' ? 'mist' : p.tone)); n.setAttribute('aria-hidden', 'true'); n.innerHTML = `<img src="${src(p.id, 400)}" alt="" decoding="async">`; }
          seq.push(n);
        } else if (n.nodeType === 1) wrap(n);
      }
    };
    wrap(h);
    return seq;
  }

  const FLOATS = [
    '--w:30%;--x:54%;--y:9%;--rot:-6deg;--k:70;--xm:46%;--ym:8%',
    '--w:21%;--x:76%;--y:38%;--rot:8deg;--k:150;--xm:4%;--ym:12%',
    '--w:17%;--x:46%;--y:56%;--rot:6deg;--k:40;--xm:30%;--ym:31%',
    '--w:15%;--x:66%;--y:69%;--rot:-10deg;--k:110;--xm:70%;--ym:36%',
    '--w:12%;--x:84%;--y:8%;--rot:12deg;--k:190;--xm:2%;--ym:38%',
    '--w:11%;--x:86%;--y:72%;--rot:-4deg;--k:230;--xm:130%;--ym:0%',
  ];
  function renderCats() {
    $('.cats__track').innerHTML = D.cats.map((c, i) => {
      const stores = c.stores.map(id => `<li><button type="button" data-store="${id}">${esc(S[id].name)}</button></li>`).join('');
      const art = c.feature.length
        ? `<div class="cat__float" aria-hidden="true">${c.feature.slice(0, 6).map((pid, k) => `<img src="${src(pid, 800)}" alt="" loading="lazy" decoding="async" style="${FLOATS[k]}">`).join('')}</div>`
        : `<div class="cat__names" aria-hidden="true">${c.stores.map(id => `<span>${esc(S[id].name)}</span>`).join('')}</div>`;
      return `<article class="cat" style="--i:${i}" data-cat="${c.id}">
        <svg class="cat__roof" aria-hidden="true"><use href="#i-roof"/></svg>
        <div class="cat__top"><span class="cat__num">${pad2(i + 1)}</span><span>${esc(c.long)}</span><span>${c.stores.length} ${c.stores.length === 1 ? 'tienda' : 'tiendas'}</span></div>
        ${art}
        <div class="cat__body"><h3 class="cat__name">${esc(c.name)}</h3><p class="cat__line">${esc(c.line)}</p><ul class="cat__stores">${stores}</ul></div>
      </article>`;
    }).join('');
  }

  function renderDirectory() {
    $('.dir__list').innerHTML = D.stores.map((s, i) => {
      const thumbs = s.products.slice(0, 3).map(pid => `<i class="tone-${P[pid].tone}"><img src="${src(pid, 400)}" alt="" loading="lazy" decoding="async"></i>`).join('');
      return `<li class="row" data-cat="${s.cat}" data-id="${s.id}"><button type="button" data-store="${s.id}">
        <span class="row__n">${pad2(i + 1)}</span><span class="row__name">${esc(s.name)}</span>
        <span class="row__tag">${esc(s.tagline)}<small>${esc(C[s.cat].name)}</small></span>
        <span class="row__thumbs" aria-hidden="true">${thumbs}</span><span class="row__go">${icon('i-arrow')}</span></button></li>`;
    }).join('');
    $('.roof__grid').innerHTML = D.stores.map((s, i) => {
      const pid = s.products[0];
      return `<button type="button" class="rt${pid ? ' tone-' + P[pid].tone : ''}" style="--i:${i}" data-store="${s.id}" data-cat="${s.cat}" title="${esc(s.name)}" aria-label="${esc(s.name)}">${pid ? `<img src="${src(pid, 400)}" alt="" loading="lazy" decoding="async">` : esc(s.name[0])}</button>`;
    }).join('');
    // full rows under the roof whatever the store count: 14 -> 7 x 2, 27 -> 9 x 3
    $('.roof__grid').style.setProperty('--cols', Math.ceil(D.stores.length / (D.stores.length > 20 ? 3 : 2)));
    const chips = [{ id: 'all', name: 'Todas', n: D.stores.length }, ...D.cats.map(c => ({ id: c.id, name: c.name, n: c.stores.length }))];
    const box = $('.filters');
    box.innerHTML = chips.map((c, i) => `<button type="button" class="fchip" data-filter="${c.id}" aria-pressed="${i === 0}">${esc(c.name)} <small>${c.n}</small></button>`).join('');
    box.addEventListener('click', e => {
      const b = e.target.closest('.fchip'); if (!b) return;
      const f = b.dataset.filter;
      $$('.fchip', box).forEach(x => x.setAttribute('aria-pressed', String(x === b)));
      $$('.row').forEach(r => r.classList.toggle('is-out', f !== 'all' && r.dataset.cat !== f));
      $$('.rt').forEach(r => r.classList.toggle('is-out', f !== 'all' && r.dataset.cat !== f));
      Scroll.layout();
    });

    /* roof tile <-> row highlight, and the floating preview that follows the cursor */
    const list = $('.dir__list'), peek = $('.peek');
    let px = 0, py = 0, tx = 0, ty = 0, on = false, raf = 0;
    const follow = () => {
      px = lerp(px, tx, 0.16); py = lerp(py, ty, 0.16);
      peek.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0) rotate(${clamp((tx - px) * 0.05, -9, 9).toFixed(2)}deg)`;
      raf = on || Math.abs(tx - px) > 0.5 ? requestAnimationFrame(follow) : 0;
    };
    const hot = id => $$('.rt').forEach(r => r.classList.toggle('is-hot', r.dataset.store === id));
    list.addEventListener('pointerover', e => {
      const row = e.target.closest('.row'); if (!row) return;
      hot(row.dataset.id);
      if (!finePointer) return;
      const ids = S[row.dataset.id].products.slice(0, 3).reverse();
      if (!ids.length) { on = false; peek.classList.remove('is-on'); return; }
      peek.innerHTML = ids.map(pid => `<i class="tone-${P[pid].tone}"><img src="${src(pid, 400)}" alt=""></i>`).join('');
      if (!on) { px = tx; py = ty; }
      on = true; peek.classList.add('is-on');
      if (!raf) raf = requestAnimationFrame(follow);
    });
    list.addEventListener('pointermove', e => { tx = e.clientX + 28; ty = clamp(e.clientY - 150, 12, innerHeight - 302); if (tx + 250 > innerWidth) tx = e.clientX - 270; });
    list.addEventListener('pointerleave', () => { on = false; peek.classList.remove('is-on'); hot(null); });
  }

  function renderBrands() {
    const halfN = Math.ceil(D.brands.length / 2);
    const lists = [D.brands.slice(0, halfN), D.brands.slice(halfN)];
    $$('.marquee__row').forEach((row, i) => {
      const html = lists[i].map(b => `<span>${esc(b)}</span>${icon('i-roof')}`).join('');
      row.innerHTML = `<div style="display:contents">${html}</div><div style="display:contents" aria-hidden="true">${html}</div>`;
    });
  }

  function renderFooter() {
    $('.foot__cols').innerHTML = D.cats.map(c => `<div><h4>${esc(c.name)}</h4>${c.stores.map(id => `<button type="button" data-store="${id}">${esc(S[id].name)}</button>`).join('')}</div>`).join('');
    const ev = D.events.slice(0, 5);
    $('[data-events]').textContent = 'talleres y eventos como ' + ev.slice(0, -1).join(', ') + ' y ' + ev[ev.length - 1];
    $('[data-updated]').textContent = D.site.updated;
  }

  /* ================================================================== abierto / cerrado (hora de Honduras) */
  function openStatus() {
    let day, mins;
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Tegucigalpa', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date());
      const get = t => parts.find(p => p.type === t).value;
      day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(get('weekday'));
      mins = (Number(get('hour')) % 24) * 60 + Number(get('minute'));
    } catch (_) { return; }
    const H = D.site.hours, span = d => (d === 0 ? H.sunday : H.weekday);
    const fmt = h => `${((h + 11) % 12) + 1}:00 ${h >= 12 ? 'pm' : 'am'}`;
    const [o, c] = span(day);
    const open = mins >= o * 60 && mins < c * 60;
    let short, long;
    if (open) { short = `Abierto<b> · cierra ${fmt(c)}</b>`; long = `Abierto ahora · cierra a las ${fmt(c)}`; }
    else if (mins < o * 60) { short = `Cerrado<b> · abre ${fmt(o)}</b>`; long = `Cerrado ahora · abre hoy a las ${fmt(o)}`; }
    else { const o2 = span((day + 1) % 7)[0]; short = `Cerrado<b> · abre ${fmt(o2)}</b>`; long = `Cerrado ahora · abre mañana a las ${fmt(o2)}`; }
    body.classList.toggle('is-open-now', open);
    $('[data-open-short]').innerHTML = short;
    const abroad = new Date().getTimezoneOffset() !== 360;            // Honduras is UTC-6 all year
    $('[data-open-long] span').textContent = long + (abroad ? ' (hora de Honduras)' : '');
  }

  /* ================================================================== scroll */
  const Scroll = (() => {
    const hero = $('.hero'), copy = $('.hero__copy'), manText = $('.manifesto__text');
    const cats = $('.cats'), pin = $('.cats__pin'), track = $('.cats__track'), count = $('.cats__count b');
    const navs = $$('.dock [data-nav]');
    let seq = [], shown = 0, panels = [], centers = [];
    let heroH = 1, mTop = 0, mH = 1, cTop = 0, cLen = 0, uiTops = [], spyTops = [];
    let smooth = scrollY, lastSmooth = -1, lastY = scrollY, away = false, ui = '', spy = '', lastPanel = -1, heroCovered = false;

    function layout() {
      const y = scrollY, top = el => el.getBoundingClientRect().top + y;
      heroH = hero.offsetHeight || 1;
      panels = $$('.cat');
      if (desk.matches) {
        cLen = Math.max(0, track.scrollWidth - innerWidth);
        cats.style.height = pin.offsetHeight + cLen + 'px';
        const tl = track.getBoundingClientRect().left;
        centers = panels.map(p => { const r = p.getBoundingClientRect(); return r.left - tl + r.width / 2; });
      } else {
        cLen = 0; cats.style.height = ''; track.style.transform = '';
        panels.forEach(p => p.style.setProperty('--rel', '0'));
      }
      cTop = top(cats);
      mTop = top(manText); mH = manText.offsetHeight || 1;
      uiTops = $$('main > [data-ui]').map(el => ({ ui: el.dataset.ui, top: el === hero ? 0 : top(el) }));
      spyTops = $$('main > [data-spy]').map(el => ({ id: el.dataset.spy, top: el === hero ? 0 : top(el) }));      // '' = no dock item lit
      lastSmooth = -1;
    }

    function update(sm, y) {
      const vh = innerHeight, vw = innerWidth;
      /* vitrina se aleja mientras el manifiesto la tapa */
      const hp = clamp(sm / heroH, 0, 1);
      Wall.progress(hp);
      const cov = sm > heroH + 70;
      if (cov !== heroCovered) { heroCovered = cov; hero.classList.toggle('is-covered', cov); }
      if (root.dataset.stage === 'live') { copy.style.opacity = clamp(1 - hp * 2.2, 0, 1).toFixed(3); copy.style.transform = `translate3d(0,${(-hp * 70).toFixed(1)}px,0)`; }
      /* palabras del manifiesto */
      if (seq.length && !reduced) {
        const p = clamp((sm + vh * 0.8 - mTop) / (mH + vh * 0.26), 0, 1), n = Math.round(p * (seq.length + 2));
        if (n !== shown) {
          for (let i = Math.min(n, shown); i < Math.max(n, shown) && i < seq.length; i++) seq[i].classList.toggle('on', i < n);
          shown = n;
        }
      }
      /* categorías: el scroll vertical mueve la fila horizontal */
      if (cLen > 0) {
        const x = clamp(sm - cTop, 0, cLen);
        track.style.transform = `translate3d(${(-x).toFixed(1)}px,0,0)`;
        let best = 0, bd = 1e9;
        for (let i = 0; i < panels.length; i++) {
          const rel = (centers[i] - x - vw / 2) / vw;
          panels[i].style.setProperty('--rel', rel.toFixed(3));
          if (Math.abs(rel) < bd) { bd = Math.abs(rel); best = i; }
        }
        if (best !== lastPanel) { lastPanel = best; count.textContent = pad2(best + 1); }
      }
      /* color del logo según la sección, y sección activa del dock */
      let u = 'dark', s = spyTops.length ? spyTops[0].id : '';
      for (const t of uiTops) if (y + 44 >= t.top) u = t.ui;
      for (const t of spyTops) if (y + vh * 0.45 >= t.top) s = t.id;
      if (u !== ui) { ui = u; body.dataset.ui = u; }
      if (s !== spy) { spy = s; navs.forEach(a => a.classList.toggle('is-active', a.dataset.nav === s)); }
      /* el logo y el horario se esconden al bajar y vuelven al subir */
      if (y < heroH * 0.5) away = false; else if (y > lastY + 6) away = true; else if (y < lastY - 6) away = false;
      if (Math.abs(y - lastY) > 6) lastY = y;
      body.classList.toggle('is-away', away);
      if (y > 60) Intro.dismissHint();
    }

    function tick() {
      const y = scrollY;
      smooth = reduced ? y : lerp(smooth, y, 0.17);
      if (Math.abs(smooth - y) < 0.2) smooth = y;
      if (smooth !== lastSmooth) { update(smooth, y); lastSmooth = smooth; }
    }
    return { layout, tick, setSeq(s) { seq = s; if (reduced) s.forEach(e => e.classList.add('on')); } };
  })();

  /* ================================================================== intro: la barra de carga se vuelve el menú */
  const Intro = (() => {
    const dock = $('.dock'), hint = $('.hint');
    let hintTimer = 0, hintDone = false;
    const stage = s => { root.dataset.stage = s; };
    const preload = (urls, onProgress) => new Promise(resolve => {
      let done = 0; const total = urls.length + 1;
      const step = () => { done++; onProgress(done / total); if (done >= total) resolve(); };
      urls.forEach(u => { const im = new Image(); im.onload = im.onerror = step; im.src = u; });
      (document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve()).then(step, step);
    });
    const showHint = () => {
      if (hintDone || scrollY > 60) return;
      hint.classList.add('is-on');
      hintTimer = setTimeout(dismissHint, 5200);
    };
    function dismissHint() {
      if (hintDone) return;
      if (!hint.classList.contains('is-on') && root.dataset.stage !== 'live') return;
      hintDone = true; clearTimeout(hintTimer); hint.classList.remove('is-on');
    }
    const measureDock = () => { dock.style.setProperty('--dock-w', dock.scrollWidth + 'px'); };
    const stop = e => { if (e.type !== 'keydown' || /^(Arrow|Page|Home|End| |Spacebar)/.test(e.key)) e.preventDefault(); };
    const lock = on => ['wheel', 'touchmove', 'keydown'].forEach(t => (on ? addEventListener(t, stop, { passive: false }) : removeEventListener(t, stop)));
    function warm() {
      const c = navigator.connection;
      if (c && c.saveData) return;
      const have = new Set(Wall.urls());
      const rest = Wall.upcoming().map(id => src(id, 400)).filter(u => !have.has(u));
      let i = 0;
      const step = () => {
        for (let k = 0; k < 6 && i < rest.length; k++, i++) { const im = new Image(); im.src = rest[i]; }
        if (i < rest.length) setTimeout(step, 420);
      };
      setTimeout(step, 1200);
    }

    async function run() {
      Wall.init();
      const urls = Wall.urls();
      let seen = false, nav = 'navigate';
      try { seen = sessionStorage.getItem('cos-seen') === '1'; } catch (_) { /* storage blocked */ }
      try { nav = performance.getEntriesByType('navigation')[0].type; } catch (_) { /* older browsers */ }
      if (nav === 'reload' && location.hash.length < 2) scrollTo(0, 0);      // a reload starts over from the top
      // the intro plays on a first visit and on reload; deep links, coming back and repeat visits skip it
      const fast = reduced || location.hash.length > 1 || scrollY > 40 || nav === 'back_forward' || (seen && nav !== 'reload');
      if (fast) {
        body.classList.add('no-intro');
        Wall.endIntro(); stage('live'); Wall.start();
        preload(urls, () => {});
        setTimeout(() => { body.classList.remove('no-intro'); $('.hero__copy').classList.add('is-free'); }, 900);
        warm();
        return;
      }
      lock(true);                               // no scrolling until the menu has landed
      await frame();
      stage('load');
      const t0 = performance.now(), MIN = 1250;
      let real = 0, shown = 0, filling = true;
      const fill = () => {                  // the bar shows real progress, but never jumps: it eases towards it
        const cap = Math.min(1, (performance.now() - t0) / MIN);
        shown += (Math.min(real, cap) - shown) * 0.2;
        dock.style.setProperty('--p', shown.toFixed(3));
        if (filling) requestAnimationFrame(fill);
      };
      requestAnimationFrame(fill);
      await Promise.race([preload(urls, p => { real = p; }), sleep(7000)]);
      real = 1;
      await sleep(Math.max(0, MIN - (performance.now() - t0)) + 330);
      filling = false; dock.style.setProperty('--p', '1');
      measureDock();
      stage('morph');                       // la pastilla se estira y aparecen los íconos
      await sleep(860);
      stage('settle');                      // el menú baja, el logo sube
      Wall.start();
      await sleep(200);
      stage('reveal');                      // la pared se arma desde el centro
      lock(false);
      await sleep(1300);
      stage('live');
      Wall.endIntro();
      try { sessionStorage.setItem('cos-seen', '1'); } catch (_) { /* private mode */ }
      try { history.scrollRestoration = 'auto'; } catch (_) { /* older browsers */ }
      setTimeout(showHint, 500);
      warm();
      setTimeout(() => $('.hero__copy').classList.add('is-free'), 1500);
    }
    return { run, dismissHint };
  })();

  /* ================================================================== arranque */
  const seq = renderManifesto();
  renderCats();
  renderDirectory();
  renderBrands();
  renderFooter();
  openStatus();
  setInterval(openStatus, 60000);
  Scroll.setSeq(seq);

  /* aparecer al entrar en pantalla */
  const stagger = (sel, step) => $$(sel).forEach((el, i) => { el.dataset.reveal = ''; el.style.setProperty('--rd', (i * step).toFixed(2) + 's'); });
  stagger('.vcard', 0.09); stagger('.foot__cols > div', 0.05);
  ['.manifesto__foot', '.dir__head > div:first-child', '.filters', '.visit h2', '.visit__lead', '.visit__events', '.brands .eyebrow'].forEach(s => $$(s).forEach(el => { el.dataset.reveal = ''; }));
  $$('.row').forEach(el => { el.dataset.reveal = ''; });
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
    $$('[data-reveal], .roof').forEach(el => io.observe(el));
  } else $$('[data-reveal], .roof').forEach(el => el.classList.add('in'));

  if ('IntersectionObserver' in window) {
    const lo = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle('is-paused', !e.isIntersecting)));
    $$('.leaves').forEach(el => lo.observe(el));
  }

  /* clics: tiendas, cerrar, sorprendeme, navegación */
  document.addEventListener('click', e => {
    const t = e.target;
    const storeBtn = t.closest('[data-store]');
    if (storeBtn) { e.preventDefault(); Sheet.open(storeBtn.dataset.store); return; }
    if (t.closest('[data-surprise]')) { Spot.open(); return; }
    const closer = t.closest('[data-close]');
    if (closer) { if (closer.closest('#spot')) Spot.close(); else Sheet.close(); return; }
    const link = t.closest('[data-scroll]');
    if (link) {
      e.preventDefault();
      const id = link.getAttribute('href'), el = id === '#vitrina' ? null : $(id);
      const y = el ? el.getBoundingClientRect().top + scrollY : 0;
      scrollTo({ top: y, behavior: reduced ? 'auto' : 'smooth' });
    }
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (Spot.isOpen) Spot.close(); else if (Sheet.isOpen) Sheet.close();
  });

  let rz = 0;
  addEventListener('resize', () => {
    clearTimeout(rz);
    rz = setTimeout(() => { const big = setVh(false); if (big) Wall.resize(); Scroll.layout(); }, 160);
  });
  addEventListener('orientationchange', () => setTimeout(() => { setVh(true); Wall.resize(); Scroll.layout(); }, 250));
  addEventListener('load', () => Scroll.layout());
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => Scroll.layout());

  const loop = t => { Scroll.tick(); Wall.tick(t); requestAnimationFrame(loop); };
  Scroll.layout();
  requestAnimationFrame(loop);
  Intro.run().then(() => { Scroll.layout(); Sheet.fromLocation(); });
})();
