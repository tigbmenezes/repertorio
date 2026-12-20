/* Repertório — gerenciador de repertório para apresentações ao vivo.
   Sem dependências externas. Dados salvos no localStorage. */
(() => {
  'use strict';

  const STORE_KEY = 'repertorio.v1';
  const ALL = 'all';
  const NA = 'Não informado';

  // ---------- Ícones ----------
  const I = {
    grip: '<svg viewBox="0 0 24 24"><path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" stroke-width="3.2"/></svg>',
    more: '<svg viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.4"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="m6 9 6 6 6-6"/></svg>',
    left: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24"><path d="m9 18 6-6-6-6"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="M20 6 9 17l-5-5"/></svg>',
    undo: '<svg viewBox="0 0 24 24"><path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-15-6.7L3 13"/></svg>',
    reset: '<svg viewBox="0 0 24 24"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>',
    move: '<svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
    add: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 8v8M8 12h8"/></svg>',
    minus: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M8 12h8"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4v16l13-8Z" fill="currentColor"/></svg>',
    tag: '<svg viewBox="0 0 24 24"><path d="M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8Z"/><path d="M7.5 7.5h.01" stroke-width="3"/></svg>',
    download: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
    upload: '<svg viewBox="0 0 24 24"><path d="M12 21V9M7 14l5-5 5 5M5 3h14"/></svg>',
    music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
  };

  // ---------- Utilidades ----------
  const $ = (s, el = document) => el.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const uid = (p) => p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const clean = (s) => String(s ?? '').trim();
  const has = (s) => clean(s) !== '' && norm(s) !== norm(NA);
  const firstLine = (s) => clean(s).split(/\n/)[0];
  const keysOf = (m) => (has(m.key) ? m.key.split('/').map(clean).filter(Boolean) : []);
  const haystack = (m) => [m.title, m.artist, m.lyrics, m.key, m.category, ...(m.aliases || [])];

  // ---------- Estado ----------
  let state = load();
  let ui = { search: '', cat: '', key: '', open: null };

  function seedState() {
    const s = JSON.parse(JSON.stringify(window.SEED || { songs: [], blocks: [], categories: [] }));
    return normalizeState({ ...s, current: (s.blocks[0] && s.blocks[0].id) || ALL });
  }

  function normalizeState(s) {
    const out = {
      schema: 1,
      songs: Array.isArray(s.songs) ? s.songs : [],
      blocks: Array.isArray(s.blocks) ? s.blocks : [],
      categories: Array.isArray(s.categories) ? s.categories : [],
      current: s.current || ALL,
    };
    const seen = new Set();
    out.songs = out.songs.filter((m) => m && typeof m === 'object').map((m) => {
      let id = clean(m.id) || uid('s');
      if (seen.has(id)) id = uid('s');
      seen.add(id);
      const key = Array.isArray(m.key) ? m.key.map(clean).filter(Boolean).join(' / ') : clean(m.key);
      const aliases = (Array.isArray(m.aliases) ? m.aliases : String(m.aliases || '').split(',')).map(clean).filter(Boolean);
      return { id, title: clean(m.title) || NA, artist: clean(m.artist) || NA, key: key || NA, lyrics: clean(m.lyrics ?? m.start) || NA, category: clean(m.category) || NA, aliases };
    });
    const ids = new Set(out.songs.map((m) => m.id));
    out.blocks = out.blocks.filter((b) => b && typeof b === 'object').map((b) => {
      const songIds = (Array.isArray(b.songIds) ? b.songIds : []).filter((id, i, a) => ids.has(id) && a.indexOf(id) === i);
      const played = (Array.isArray(b.played) ? b.played : []).filter((id) => songIds.includes(id));
      return { id: clean(b.id) || uid('b'), name: clean(b.name) || 'Bloco', songIds, played };
    });
    // categorias: as declaradas + as que aparecem nas músicas
    const cats = [];
    [...out.categories, ...out.songs.map((m) => m.category)].forEach((c) => {
      c = clean(c);
      if (has(c) && !cats.some((x) => norm(x) === norm(c))) cats.push(c);
    });
    out.categories = cats;
    if (out.current !== ALL && !out.blocks.some((b) => b.id === out.current)) out.current = out.blocks[0] ? out.blocks[0].id : ALL;
    return out;
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) return normalizeState(JSON.parse(raw));
    } catch (e) { console.warn('Falha ao ler dados salvos', e); }
    const s = seedState();
    try { localStorage.setItem(STORE_KEY, JSON.stringify(s)); } catch (e) {}
    return s;
  }

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('Não foi possível salvar no aparelho'); }
  }

  const song = (id) => state.songs.find((m) => m.id === id);
  const block = (id) => state.blocks.find((b) => b.id === id);

  // ---------- Toast ----------
  let toastT;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(() => t.classList.add('hidden'), 2200);
  }

  // ---------- Renderização principal ----------
  function render() {
    renderTabs();
    if (state.current === ALL) renderAll(); else renderBlock(block(state.current));
  }

  function renderTabs() {
    const tabs = $('#tabs');
    tabs.innerHTML =
      state.blocks.map((b) => `<button class="tab ${state.current === b.id ? 'active' : ''}" data-tab="${esc(b.id)}">${esc(b.name)} <span class="n">${b.songIds.length}</span></button>`).join('') +
      `<button class="tab ${state.current === ALL ? 'active' : ''}" data-tab="${ALL}">Todas <span class="n">${state.songs.length}</span></button>` +
      `<button class="tab add" data-act="new-block" aria-label="Novo bloco">${I.plus}</button>`;
    const active = $('.tab.active', tabs);
    if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  function keyBadge(k) {
    return has(k) ? `<span class="key">${esc(k)}</span>` : `<span class="key na">–</span>`;
  }

  function rowHTML(m, i, opts) {
    const played = opts.played && opts.played.includes(m.id);
    const open = ui.open === m.id;
    return `<li class="row ${played ? 'played' : ''} ${open ? 'open' : ''}" data-id="${esc(m.id)}">
      <div class="row-main">
        ${opts.number ? `<span class="num">${played ? '✓' : i + 1}</span>` : ''}
        <div class="body" data-toggle="${esc(m.id)}">
          <div class="t">${esc(m.title)}</div>
          <div class="a">${esc(m.artist)}</div>
          ${has(m.lyrics) ? `<div class="l">${esc(firstLine(m.lyrics))}</div>` : ''}
        </div>
        ${keyBadge(m.key)}
        <button class="more" data-more="${esc(m.id)}" aria-label="Opções">${I.more}</button>
        ${opts.drag ? `<span class="handle" aria-label="Arrastar para reordenar">${I.grip}</span>` : ''}
      </div>
      ${open ? `<div class="expand">
        <div class="x-lyrics ${has(m.lyrics) ? '' : 'na'}" data-toggle="${esc(m.id)}">${has(m.lyrics) ? esc(m.lyrics) : 'Início não informado'}</div>
        ${m.aliases && m.aliases.length ? `<div class="x-alias">Também conhecida como: ${esc(m.aliases.join(', '))}</div>` : ''}
        <div class="x-actions">
          ${opts.block
            ? `<button class="big" data-x="unplayed" data-id="${esc(m.id)}">${I.undo} Não tocada</button><button class="big go" data-x="played" data-id="${esc(m.id)}">${I.check} Tocada</button>`
            : `<button class="big" data-x="add" data-id="${esc(m.id)}">${I.add} Adicionar</button><button class="big" data-x="edit" data-id="${esc(m.id)}">${I.edit} Editar</button>`}
        </div>
      </div>` : ''}
    </li>`;
  }

  // Arrastar e soltar feito para toque (iPhone) e mouse.
  function enableDrag(list, onDone) {
    list.querySelectorAll('.handle').forEach((h) => {
      h.addEventListener('touchstart', (e) => { e.preventDefault(); begin(h.closest('li'), e.touches[0].clientY, true); }, { passive: false });
      h.addEventListener('mousedown', (e) => { e.preventDefault(); begin(h.closest('li'), e.clientY, false); });
    });
    function begin(row, y0, touch) {
      const rows = [...list.children];
      const from = rows.indexOf(row);
      const sc = list.closest('.sheet') || document.scrollingElement;
      const s0 = sc.scrollTop;
      const tops = rows.map((r) => r.getBoundingClientRect().top + s0);
      const hs = rows.map((r) => r.offsetHeight);
      const h = hs[from];
      let lastY = y0, to = from, raf = 0;
      row.classList.add('dragging');
      list.classList.add('drag-on');
      const move = () => {
        const dy = lastY - y0 + (sc.scrollTop - s0);
        row.style.transform = `translateY(${dy}px)`;
        const center = tops[from] + h / 2 + dy;
        to = 0;
        rows.forEach((r, i) => { if (i !== from && tops[i] + hs[i] / 2 < center) to++; });
        rows.forEach((r, i) => {
          if (i === from) return;
          const sh = from < i && i <= to ? -h : to <= i && i < from ? h : 0;
          r.style.transform = sh ? `translateY(${sh}px)` : '';
        });
      };
      const tick = () => {
        const box = sc === document.scrollingElement ? { top: $('#tabs').getBoundingClientRect().bottom, bottom: window.innerHeight } : sc.getBoundingClientRect();
        let v = 0;
        if (lastY < box.top + 50) v = -Math.ceil((box.top + 50 - lastY) / 5);
        else if (lastY > box.bottom - 90) v = Math.ceil((lastY - (box.bottom - 90)) / 5);
        if (v) { const before = sc.scrollTop; sc.scrollTop += v; if (sc.scrollTop !== before) move(); }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      const onMove = (e) => { if (e.cancelable) e.preventDefault(); lastY = (e.touches ? e.touches[0] : e).clientY; move(); };
      const onEnd = () => {
        cancelAnimationFrame(raf);
        document.removeEventListener(touch ? 'touchmove' : 'mousemove', onMove);
        document.removeEventListener(touch ? 'touchend' : 'mouseup', onEnd);
        document.removeEventListener('touchcancel', onEnd);
        rows.forEach((r) => { r.style.transform = ''; });
        row.classList.remove('dragging');
        list.classList.remove('drag-on');
        if (to !== from) {
          const ids = rows.map((r) => r.dataset.id);
          const [x] = ids.splice(from, 1);
          ids.splice(to, 0, x);
          onDone(ids);
        }
      };
      document.addEventListener(touch ? 'touchmove' : 'mousemove', onMove, { passive: false });
      document.addEventListener(touch ? 'touchend' : 'mouseup', onEnd);
      if (touch) document.addEventListener('touchcancel', onEnd);
    }
  }

  function renderBlock(b) {
    const v = $('#view');
    if (!b) { state.current = ALL; return render(); }
    const songs = b.songIds.map(song).filter(Boolean);
    const playedN = b.played.length;
    v.innerHTML = `
      <div class="block-head">
        <div>
          <h2>${esc(b.name)}</h2>
          <div class="meta">${songs.length} ${songs.length === 1 ? 'música' : 'músicas'}${playedN ? ` · ${playedN} tocada${playedN > 1 ? 's' : ''}` : ''}</div>
        </div>
        <div class="head-actions">
          ${playedN ? `<button class="pill" data-act="reset-block">${I.reset} Resetar</button>` : ''}
          <button class="pill" data-act="block-menu" aria-label="Opções do bloco">${I.more}</button>
        </div>
      </div>
      ${songs.length ? `<ul class="list" id="block-list">${songs.map((m, i) => rowHTML(m, i, { number: true, drag: true, block: true, played: b.played })).join('')}</ul>
        <p class="hint">Toque na música para ver o início da letra · segure ⠿ e arraste para reordenar</p>`
        : `<div class="empty"><b>Bloco vazio</b>Adicione músicas pela aba <i>Todas</i> ou pelo botão abaixo.</div>`}
      <button class="fab secondary" data-act="add-to-block">${I.plus} Músicas</button>
      ${songs.length && playedN < songs.length ? `<button class="fab" data-act="start">${I.play} ${playedN ? 'Próxima' : 'Começar'}</button>` : ''}
    `;
    const list = $('#block-list');
    if (list) enableDrag(list, (ids) => { b.songIds = ids; save(); render(); });
  }

  function scrollToRow(id, center) {
    const li = document.querySelector(`.row[data-id="${CSS.escape(id)}"]`);
    if (!li) return;
    const top = li.getBoundingClientRect().top;
    const minTop = $('#tabs').getBoundingClientRect().bottom + 8;
    const maxBottom = window.innerHeight - 100;
    const bottom = li.getBoundingClientRect().bottom;
    if (center) window.scrollBy({ top: top - minTop - 60, behavior: 'smooth' });
    else if (bottom > maxBottom) window.scrollBy({ top: Math.min(bottom - maxBottom, top - minTop), behavior: 'smooth' });
    else if (top < minTop) window.scrollBy({ top: top - minTop, behavior: 'smooth' });
  }

  function toggleOpen(id) {
    ui.open = ui.open === id ? null : id;
    if (state.current === ALL) renderResults(); else render();
    if (ui.open) scrollToRow(id, false);
  }

  function nextUnplayed(b, afterId) {
    const start = afterId ? b.songIds.indexOf(afterId) + 1 : 0;
    for (let i = start; i < b.songIds.length; i++) if (!b.played.includes(b.songIds[i])) return b.songIds[i];
    return b.songIds.find((id) => !b.played.includes(id)) || null;
  }

  function filteredSongs() {
    const q = norm(ui.search);
    return state.songs.filter((m) => {
      if (ui.cat && norm(m.category) !== norm(ui.cat)) return false;
      if (ui.key && !keysOf(m).some((k) => norm(k) === norm(ui.key))) return false;
      if (!q) return true;
      return haystack(m).some((f) => norm(f).includes(q));
    });
  }

  function allKeys() {
    const ks = [];
    state.songs.forEach((m) => keysOf(m).forEach((k) => { if (!ks.includes(k)) ks.push(k); }));
    const order = ['C', 'C#', 'Db', 'D', 'D#', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'G#', 'Ab', 'A', 'A#', 'Bb', 'B'];
    const rank = (k) => { const r = k.match(/^([A-G][#b]?)(.*)$/); return r ? order.indexOf(r[1]) * 10 + (r[2] ? 1 : 0) : 999; };
    return ks.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  }

  function renderAll() {
    const v = $('#view');
    v.innerHTML = `
      <div class="search-wrap">
        <input class="search" id="search" type="search" placeholder="Música, artista, letra ou tom" value="${esc(ui.search)}" autocomplete="off" autocorrect="off" spellcheck="false">
        <div class="filters">
          <button class="chip ${ui.cat ? 'on' : ''}" data-act="filter-cat">${esc(ui.cat || 'Categoria')} ${I.down}</button>
          <button class="chip ${ui.key ? 'on' : ''}" data-act="filter-key">${ui.key ? 'Tom ' + esc(ui.key) : 'Tom'} ${I.down}</button>
          ${ui.cat || ui.key || ui.search ? `<button class="chip" data-act="clear-filters">Limpar</button>` : ''}
        </div>
      </div>
      <div id="all-results"></div>
      <button class="fab" data-act="new-song">${I.plus} Música</button>
    `;
    renderResults();
    const input = $('#search');
    input.addEventListener('input', () => {
      ui.search = input.value;
      renderResults();
      const clear = $('[data-act="clear-filters"]');
      if (!!(ui.cat || ui.key || ui.search) !== !!clear) { const pos = input.selectionStart; renderAll(); const n = $('#search'); n.focus(); n.setSelectionRange(pos, pos); }
    });
  }

  function renderResults() {
    const list = filteredSongs();
    const box = $('#all-results');
    const canDrag = !ui.search && !ui.cat && !ui.key;
    if (!state.songs.length) {
      box.innerHTML = `<div class="empty"><b>Nenhuma música ainda</b>Toque em “+ Música” ou importe um backup em Ajustes.</div>`;
      return;
    }
    box.innerHTML = `<div class="result-count">${list.length} de ${state.songs.length} músicas</div>` +
      (list.length ? `<ul class="list" id="all-list">${list.map((m, i) => rowHTML(m, i, { drag: canDrag })).join('')}</ul>` +
        (canDrag ? '<p class="hint">Segure ⠿ e arraste para reordenar a biblioteca</p>' : '<p class="hint">Limpe a busca e os filtros para reordenar</p>')
        : `<div class="empty"><b>Nada encontrado</b>Tente outra busca ou limpe os filtros.</div>`);
    const al = $('#all-list');
    if (al && canDrag) enableDrag(al, (ids) => { state.songs.sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id)); save(); renderResults(); });
  }

  // ---------- Folha inferior ----------
  function openSheet(html, onReady) {
    const sh = $('#sheet');
    sh.innerHTML = `<div class="grab"></div>${html}`;
    sh.classList.remove('hidden');
    $('#sheet-backdrop').classList.remove('hidden');
    sh.scrollTop = 0;
    if (onReady) onReady(sh);
  }
  function closeSheet() {
    $('#sheet').classList.add('hidden');
    $('#sheet-backdrop').classList.add('hidden');
    $('#sheet').innerHTML = '';
  }

  function confirmSheet(title, text, okLabel, danger) {
    return new Promise((resolve) => {
      openSheet(`<h3>${esc(title)}</h3><p class="sub">${esc(text)}</p>
        <div class="btn-row"><button class="btn" data-r="0">Cancelar</button><button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(okLabel)}</button></div>`, (sh) => {
        sh.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => { closeSheet(); resolve(b.dataset.r === '1'); });
      });
      $('#sheet-backdrop').onclick = () => { closeSheet(); resolve(false); };
    });
  }

  function promptSheet(title, label, value, okLabel = 'Salvar') {
    return new Promise((resolve) => {
      openSheet(`<h3>${esc(title)}</h3><div style="height:12px"></div>
        <label class="field"><span>${esc(label)}</span><input id="pr-in" value="${esc(value || '')}" autocomplete="off"></label>
        <div class="btn-row"><button class="btn" data-r="0">Cancelar</button><button class="btn primary" data-r="1">${esc(okLabel)}</button></div>`, (sh) => {
        const inp = $('#pr-in', sh);
        setTimeout(() => inp.focus(), 50);
        const done = (ok) => { const v = clean(inp.value); closeSheet(); resolve(ok && v ? v : null); };
        sh.querySelectorAll('[data-r]').forEach((b) => b.onclick = () => done(b.dataset.r === '1'));
        inp.onkeydown = (e) => { if (e.key === 'Enter') done(true); };
      });
      $('#sheet-backdrop').onclick = () => { closeSheet(); resolve(null); };
    });
  }

  // Menu de uma música
  function songMenu(id) {
    const m = song(id);
    if (!m) return;
    const inBlock = state.current !== ALL ? block(state.current) : null;
    const others = state.blocks.filter((b) => !inBlock || b.id !== inBlock.id);
    openSheet(`
      <h3>${esc(m.title)}</h3><p class="sub">${esc(m.artist)} · ${esc(m.key)}</p>
      <button class="opt" data-o="add">${I.add} Adicionar a um bloco</button>
      ${inBlock && others.length ? `<button class="opt" data-o="move">${I.move} Mover para outro bloco</button>` : ''}
      <button class="opt" data-o="edit">${I.edit} Editar música</button>
      ${inBlock ? `<button class="opt" data-o="remove">${I.minus} Remover deste bloco</button>` : ''}
      <div class="sep"></div>
      <button class="opt danger" data-o="delete">${I.trash} Excluir do repertório</button>
    `, (sh) => {
      sh.querySelectorAll('[data-o]').forEach((b) => b.onclick = async () => {
        const o = b.dataset.o;
        if (o === 'add') pickBlocks(id);
        if (o === 'move') pickMove(id, inBlock);
        if (o === 'edit') songForm(m);
        if (o === 'remove') {
          inBlock.songIds = inBlock.songIds.filter((x) => x !== id);
          inBlock.played = inBlock.played.filter((x) => x !== id);
          save(); closeSheet(); render(); toast('Removida do bloco');
        }
        if (o === 'delete') {
          const n = state.blocks.filter((bl) => bl.songIds.includes(id)).length;
          const ok = await confirmSheet('Excluir música?', `“${m.title}” sai da biblioteca${n ? ` e de ${n} bloco${n > 1 ? 's' : ''}` : ''}. Isso não pode ser desfeito.`, 'Excluir', true);
          if (ok) {
            state.songs = state.songs.filter((x) => x.id !== id);
            state.blocks.forEach((bl) => { bl.songIds = bl.songIds.filter((x) => x !== id); bl.played = bl.played.filter((x) => x !== id); });
            save(); render(); toast('Música excluída');
          }
        }
      });
    });
    $('#sheet-backdrop').onclick = closeSheet;
  }

  // Escolher blocos (marcar/desmarcar) para uma música
  function pickBlocks(id) {
    const m = song(id);
    const draw = () => `
      <h3>Adicionar a um bloco</h3><p class="sub">${esc(m.title)} — toque para incluir ou tirar</p>
      ${state.blocks.map((b) => {
        const on = b.songIds.includes(id);
        return `<button class="opt ${on ? 'check' : ''}" data-b="${esc(b.id)}">${on ? I.check : I.add} ${esc(b.name)}<span class="right">${on ? 'no bloco' : b.songIds.length}</span></button>`;
      }).join('')}
      <button class="opt" data-new="1">${I.plus} Novo bloco…</button>
      <div class="btn-row"><button class="btn primary" data-done="1">Pronto</button></div>`;
    const bind = (sh) => {
      sh.querySelectorAll('[data-b]').forEach((btn) => btn.onclick = () => {
        const b = block(btn.dataset.b);
        if (b.songIds.includes(id)) { b.songIds = b.songIds.filter((x) => x !== id); b.played = b.played.filter((x) => x !== id); }
        else b.songIds.push(id);
        save(); sh.innerHTML = '<div class="grab"></div>' + draw(); bind(sh);
      });
      $('[data-new]', sh).onclick = async () => {
        const name = await promptSheet('Novo bloco', 'Nome do bloco', '', 'Criar');
        if (name) { state.blocks.push({ id: uid('b'), name, songIds: [id], played: [] }); save(); toast(`Adicionada a “${name}”`); }
        pickBlocks(id);
      };
      $('[data-done]', sh).onclick = () => { closeSheet(); render(); };
    };
    openSheet(draw(), bind);
    $('#sheet-backdrop').onclick = () => { closeSheet(); render(); };
  }

  function pickMove(id, from) {
    const others = state.blocks.filter((b) => b.id !== from.id);
    openSheet(`<h3>Mover para…</h3><p class="sub">Sai de “${esc(from.name)}” e vai para o fim do bloco escolhido</p>
      ${others.map((b) => `<button class="opt" data-b="${esc(b.id)}">${I.move} ${esc(b.name)}<span class="right">${b.songIds.includes(id) ? 'já está' : b.songIds.length}</span></button>`).join('')}`, (sh) => {
      sh.querySelectorAll('[data-b]').forEach((btn) => btn.onclick = () => {
        const to = block(btn.dataset.b);
        from.songIds = from.songIds.filter((x) => x !== id);
        from.played = from.played.filter((x) => x !== id);
        if (!to.songIds.includes(id)) to.songIds.push(id);
        save(); closeSheet(); render(); toast(`Movida para “${to.name}”`);
      });
    });
    $('#sheet-backdrop').onclick = closeSheet;
  }

  // Adicionar várias músicas da biblioteca ao bloco atual
  function addToBlock() {
    const b = block(state.current);
    let q = '';
    const draw = (sh) => {
      const nq = norm(q);
      const list = state.songs.filter((m) => !nq || haystack(m).some((f) => norm(f).includes(nq)));
      $('#pick-list', sh).innerHTML = list.map((m) => {
        const on = b.songIds.includes(m.id);
        return `<button class="opt ${on ? 'check' : ''}" data-s="${esc(m.id)}" style="min-height:60px">
          ${on ? I.check : I.add}<span style="min-width:0;flex:1"><span style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(m.title)}</span><span style="display:block;font-size:13px;color:var(--muted)">${esc(m.artist)}</span></span>
          <span class="right">${esc(has(m.key) ? m.key : '–')}</span></button>`;
      }).join('') || '<div class="empty">Nada encontrado</div>';
      $('#pick-list', sh).querySelectorAll('[data-s]').forEach((btn) => btn.onclick = () => {
        const sid = btn.dataset.s;
        if (b.songIds.includes(sid)) { b.songIds = b.songIds.filter((x) => x !== sid); b.played = b.played.filter((x) => x !== sid); }
        else b.songIds.push(sid);
        save(); draw(sh);
      });
    };
    openSheet(`<h3>Adicionar a “${esc(b.name)}”</h3><p class="sub">Toque para incluir ou tirar do bloco</p>
      <input class="search" id="pick-q" type="search" placeholder="Buscar" autocomplete="off" style="margin-bottom:8px">
      <div id="pick-list"></div>
      <div class="btn-row" style="position:sticky;bottom:0"><button class="btn primary" data-done="1">Pronto</button></div>`, (sh) => {
      draw(sh);
      $('#pick-q', sh).oninput = (e) => { q = e.target.value; draw(sh); };
      $('[data-done]', sh).onclick = () => { closeSheet(); render(); };
    });
    $('#sheet-backdrop').onclick = () => { closeSheet(); render(); };
  }

  // Formulário de música (nova / editar)
  function songForm(m) {
    const isNew = !m;
    m = m || { title: '', artist: '', key: '', lyrics: '', category: '' };
    const val = (v) => (has(v) ? v : '');
    const catOpts = state.categories.map((c) => `<option ${norm(c) === norm(m.category) ? 'selected' : ''}>${esc(c)}</option>`).join('');
    openSheet(`
      <h3>${isNew ? 'Nova música' : 'Editar música'}</h3><div style="height:12px"></div>
      <label class="field"><span>Nome</span><input id="f-title" value="${esc(val(m.title))}"></label>
      <label class="field"><span>Artista</span><input id="f-artist" value="${esc(val(m.artist))}"></label>
      <div class="field-row">
        <label class="field"><span>Tom</span><input id="f-key" value="${esc(val(m.key))}" placeholder="Ex.: G, Am, E / D" autocapitalize="characters"></label>
        <label class="field"><span>Categoria</span><select id="f-cat"><option value="">${NA}</option>${catOpts}<option value="__new">+ Nova categoria…</option></select></label>
      </div>
      <label class="field"><span>Outros nomes (separe por vírgula)</span><input id="f-aliases" value="${esc((m.aliases || []).join(', '))}"></label>
      <label class="field"><span>Início da letra</span><textarea id="f-lyrics">${esc(val(m.lyrics))}</textarea></label>
      ${isNew && state.current !== ALL ? `<p class="note">Também será adicionada ao bloco “${esc(block(state.current).name)}”.</p>` : ''}
      <div class="btn-row"><button class="btn" data-c="1">Cancelar</button><button class="btn primary" data-s="1">Salvar</button></div>
    `, (sh) => {
      const sel = $('#f-cat', sh);
      sel.onchange = async () => {
        if (sel.value !== '__new') return;
        const draft = { title: $('#f-title', sh).value, artist: $('#f-artist', sh).value, key: $('#f-key', sh).value, lyrics: $('#f-lyrics', sh).value, aliases: $('#f-aliases', sh).value.split(',').map(clean).filter(Boolean) };
        const name = await promptSheet('Nova categoria', 'Nome (ex.: Arrocha, Pagode)', '', 'Criar');
        if (name && !state.categories.some((c) => norm(c) === norm(name))) { state.categories.push(name); save(); }
        songForm({ ...m, ...draft, category: name || m.category, _keep: true });
      };
      $('[data-c]', sh).onclick = closeSheet;
      $('[data-s]', sh).onclick = () => {
        const data = {
          title: clean($('#f-title', sh).value) || NA,
          artist: clean($('#f-artist', sh).value) || NA,
          key: clean($('#f-key', sh).value) || NA,
          lyrics: clean($('#f-lyrics', sh).value) || NA,
          category: sel.value && sel.value !== '__new' ? sel.value : NA,
          aliases: $('#f-aliases', sh).value.split(',').map(clean).filter(Boolean),
        };
        if (data.title === NA) { toast('Informe o nome da música'); return; }
        if (m.id && song(m.id)) Object.assign(song(m.id), data);
        else {
          const n = { id: uid('s'), ...data };
          state.songs.push(n);
          if (state.current !== ALL) block(state.current).songIds.push(n.id);
        }
        save(); closeSheet(); render();
        toast(isNew ? 'Música adicionada' : 'Música atualizada');
      };
    });
    $('#sheet-backdrop').onclick = closeSheet;
  }

  // Menu do bloco
  function blockMenu() {
    const b = block(state.current);
    openSheet(`<h3>${esc(b.name)}</h3><p class="sub">${b.songIds.length} músicas</p>
      <button class="opt" data-o="add">${I.add} Adicionar músicas</button>
      <button class="opt" data-o="reset">${I.reset} Resetar marcações de tocadas</button>
      <button class="opt" data-o="rename">${I.edit} Renomear bloco</button>
      <button class="opt" data-o="order">${I.grip} Ordem dos blocos</button>
      <div class="sep"></div>
      <button class="opt danger" data-o="delete">${I.trash} Excluir bloco</button>`, (sh) => {
      sh.querySelectorAll('[data-o]').forEach((btn) => btn.onclick = async () => {
        const o = btn.dataset.o;
        if (o === 'add') addToBlock();
        if (o === 'reset') { b.played = []; ui.open = null; save(); closeSheet(); render(); toast('Bloco resetado'); }
        if (o === 'rename') { const n = await promptSheet('Renomear bloco', 'Nome', b.name); if (n) { b.name = n; save(); render(); } }
        if (o === 'order') settings();
        if (o === 'delete') deleteBlock(b);
      });
    });
    $('#sheet-backdrop').onclick = closeSheet;
  }

  async function deleteBlock(b) {
    const ok = await confirmSheet('Excluir bloco?', `“${b.name}” será apagado. As músicas continuam na biblioteca.`, 'Excluir bloco', true);
    if (!ok) return;
    const i = state.blocks.indexOf(b);
    state.blocks.splice(i, 1);
    if (state.current === b.id) state.current = (state.blocks[i] || state.blocks[i - 1] || { id: ALL }).id;
    save(); render(); toast('Bloco excluído');
  }

  async function newBlock() {
    const name = await promptSheet('Novo bloco', 'Nome do bloco (ex.: Arrocha, Bis)', '', 'Criar');
    if (!name) return;
    const b = { id: uid('b'), name, songIds: [], played: [] };
    state.blocks.push(b);
    state.current = b.id;
    save(); render();
    addToBlock();
  }

  // Filtros
  function filterSheet(kind) {
    const items = kind === 'cat' ? state.categories : allKeys();
    const cur = kind === 'cat' ? ui.cat : ui.key;
    openSheet(`<h3>${kind === 'cat' ? 'Categoria' : 'Tom'}</h3><div style="height:8px"></div>
      <button class="opt ${!cur ? 'check' : ''}" data-v="">Todas<span class="right">${!cur ? '✓' : ''}</span></button>
      ${items.map((v) => `<button class="opt ${norm(cur) === norm(v) ? 'check' : ''}" data-v="${esc(v)}">${esc(v)}<span class="right">${norm(cur) === norm(v) ? '✓' : state.songs.filter((m) => kind === 'cat' ? norm(m.category) === norm(v) : keysOf(m).some((k) => norm(k) === norm(v))).length}</span></button>`).join('')}`, (sh) => {
      sh.querySelectorAll('[data-v]').forEach((btn) => btn.onclick = () => {
        if (kind === 'cat') ui.cat = btn.dataset.v; else ui.key = btn.dataset.v;
        closeSheet(); renderAll();
      });
    });
    $('#sheet-backdrop').onclick = closeSheet;
  }

  // ---------- Ajustes ----------
  function settings() {
    openSheet(`<div class="settings">
      <h3>Ajustes</h3>
      <h4>Blocos · arraste para ordenar</h4>
      <ul class="mgr" id="mgr-blocks">${state.blocks.map((b) => `<li data-id="${esc(b.id)}"><span class="name">${esc(b.name)}</span><span class="cnt">${b.songIds.length}</span>
        <button class="act" data-rename="${esc(b.id)}" aria-label="Renomear">${I.edit}</button><button class="act" data-del="${esc(b.id)}" aria-label="Excluir">${I.trash}</button><span class="handle">${I.grip}</span></li>`).join('')}</ul>
      <button class="opt" data-o="new-block">${I.plus} Novo bloco</button>

      <h4>Categorias</h4>
      <ul class="mgr" id="mgr-cats">${state.categories.map((c, i) => `<li><span class="name">${esc(c)}</span><span class="cnt">${state.songs.filter((m) => norm(m.category) === norm(c)).length}</span>
        <button class="act" data-crename="${i}" aria-label="Renomear">${I.edit}</button><button class="act" data-cdel="${i}" aria-label="Excluir">${I.trash}</button></li>`).join('')}</ul>
      <button class="opt" data-o="new-cat">${I.plus} Nova categoria</button>
      <button class="opt" data-o="cat-block">${I.tag} Criar bloco a partir de uma categoria</button>

      <h4>Backup</h4>
      <button class="opt" data-o="export">${I.download} Exportar repertório (JSON)</button>
      <button class="opt" data-o="import">${I.upload} Importar JSON</button>
      <p class="note">Os dados ficam salvos neste aparelho. Faça um backup de vez em quando e guarde em Arquivos/iCloud.</p>
      <div class="sep"></div>
      <button class="opt danger" data-o="restore">${I.reset} Restaurar repertório inicial</button>
      <p class="note">Meu Repertório · versão 4 · ${state.songs.length} músicas · ${state.blocks.length} blocos</p>
    </div>`, (sh) => {
      enableDrag($('#mgr-blocks', sh), (order) => {
        state.blocks.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
        save(); render(); settings();
      });
      sh.querySelectorAll('[data-rename]').forEach((btn) => btn.onclick = async () => {
        const b = block(btn.dataset.rename);
        const n = await promptSheet('Renomear bloco', 'Nome', b.name);
        if (n) { b.name = n; save(); render(); }
        settings();
      });
      sh.querySelectorAll('[data-del]').forEach((btn) => btn.onclick = async () => { await deleteBlock(block(btn.dataset.del)); settings(); });
      sh.querySelectorAll('[data-crename]').forEach((btn) => btn.onclick = async () => {
        const old = state.categories[+btn.dataset.crename];
        const n = await promptSheet('Renomear categoria', 'Nome', old);
        if (n) {
          state.categories[+btn.dataset.crename] = n;
          state.songs.forEach((m) => { if (norm(m.category) === norm(old)) m.category = n; });
          if (norm(ui.cat) === norm(old)) ui.cat = n;
          save(); render();
        }
        settings();
      });
      sh.querySelectorAll('[data-cdel]').forEach((btn) => btn.onclick = async () => {
        const c = state.categories[+btn.dataset.cdel];
        const n = state.songs.filter((m) => norm(m.category) === norm(c)).length;
        const ok = await confirmSheet('Excluir categoria?', n ? `${n} música${n > 1 ? 's' : ''} ficará${n > 1 ? 'ão' : ''} sem categoria. Nenhuma música é apagada.` : 'Nenhuma música usa essa categoria.', 'Excluir', true);
        if (ok) {
          state.categories = state.categories.filter((x) => x !== c);
          state.songs.forEach((m) => { if (norm(m.category) === norm(c)) m.category = NA; });
          if (norm(ui.cat) === norm(c)) ui.cat = '';
          save(); render();
        }
        settings();
      });
      sh.querySelectorAll('[data-o]').forEach((btn) => btn.onclick = async () => {
        const o = btn.dataset.o;
        if (o === 'new-block') { closeSheet(); newBlock(); }
        if (o === 'new-cat') {
          const n = await promptSheet('Nova categoria', 'Nome (ex.: Arrocha, Pagode)', '', 'Criar');
          if (n && !state.categories.some((c) => norm(c) === norm(n))) { state.categories.push(n); save(); }
          settings();
        }
        if (o === 'cat-block') catToBlock();
        if (o === 'export') exportJSON();
        if (o === 'import') $('#file-import').click();
        if (o === 'restore') {
          const ok = await confirmSheet('Restaurar repertório inicial?', 'Apaga suas alterações (blocos, edições e músicas novas) e volta à lista original. Exporte um backup antes, se quiser guardar.', 'Restaurar', true);
          if (ok) { state = seedState(); save(); ui = { search: '', cat: '', key: '', open: null }; render(); toast('Repertório restaurado'); }
        }
      });
    });
    $('#sheet-backdrop').onclick = closeSheet;
  }

  function catToBlock() {
    openSheet(`<h3>Bloco a partir de categoria</h3><p class="sub">Cria um bloco com todas as músicas da categoria escolhida</p>
      ${state.categories.map((c, i) => `<button class="opt" data-i="${i}">${I.tag} ${esc(c)}<span class="right">${state.songs.filter((m) => norm(m.category) === norm(c)).length}</span></button>`).join('')}`, (sh) => {
      sh.querySelectorAll('[data-i]').forEach((btn) => btn.onclick = () => {
        const c = state.categories[+btn.dataset.i];
        const b = { id: uid('b'), name: c, songIds: state.songs.filter((m) => norm(m.category) === norm(c)).map((m) => m.id), played: [] };
        state.blocks.push(b); state.current = b.id;
        save(); closeSheet(); render(); toast(`Bloco “${c}” criado`);
      });
    });
    $('#sheet-backdrop').onclick = closeSheet;
  }

  // ---------- Exportar / importar ----------
  async function exportJSON() {
    const data = { app: 'repertorio', schema: 1, exportedAt: new Date().toISOString(), songs: state.songs, blocks: state.blocks, categories: state.categories };
    const text = JSON.stringify(data, null, 2);
    const d = new Date();
    const name = `repertorio-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`;
    const file = new File([text], name, { type: 'application/json' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Backup do repertório' });
        return;
      }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const url = URL.createObjectURL(file);
    const a = document.createElement('a');
    a.href = url; a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    toast('Backup exportado');
  }

  $('#file-import').addEventListener('change', async (e) => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    let data;
    try { data = JSON.parse(await f.text()); } catch (err) { toast('Arquivo inválido'); return; }
    if (!data || !Array.isArray(data.songs)) { toast('Esse JSON não parece um repertório'); return; }
    openSheet(`<h3>Importar repertório</h3><p class="sub">${data.songs.length} músicas · ${(data.blocks || []).length} blocos no arquivo</p>
      <button class="opt" data-m="merge">${I.upload} Atualizar e adicionar<span class="right"></span></button>
      <p class="note" style="margin-top:0">Atualiza músicas e blocos que já existem e adiciona os novos. Mantém o resto.</p>
      <button class="opt danger" data-m="replace">${I.reset} Substituir tudo</button>
      <p class="note" style="margin-top:0">Apaga o repertório atual e usa só o do arquivo.</p>
      <div class="btn-row"><button class="btn" data-m="cancel">Cancelar</button></div>`, (sh) => {
      sh.querySelectorAll('[data-m]').forEach((btn) => btn.onclick = () => {
        const mode = btn.dataset.m;
        closeSheet();
        if (mode === 'cancel') return;
        if (mode === 'replace') state = normalizeState({ ...data, current: state.current });
        else state = normalizeState(merge(state, data));
        save(); render(); toast('Repertório importado');
      });
    });
    $('#sheet-backdrop').onclick = closeSheet;
  });

  function merge(cur, inc) {
    const out = JSON.parse(JSON.stringify(cur));
    const idMap = {};
    (inc.songs || []).forEach((m) => {
      const ex = out.songs.find((x) => (m.id && x.id === m.id) || (norm(x.title) === norm(m.title) && norm(x.artist) === norm(m.artist)));
      if (ex) { Object.assign(ex, { ...m, id: ex.id }); idMap[m.id] = ex.id; }
      else { const id = m.id && !out.songs.some((x) => x.id === m.id) ? m.id : uid('s'); out.songs.push({ ...m, id }); idMap[m.id] = id; }
    });
    (inc.blocks || []).forEach((b) => {
      const songIds = (b.songIds || []).map((id) => idMap[id] || id);
      const ex = out.blocks.find((x) => (b.id && x.id === b.id) || norm(x.name) === norm(b.name));
      if (ex) { ex.name = b.name || ex.name; ex.songIds = songIds; ex.played = (b.played || []).map((id) => idMap[id] || id); }
      else out.blocks.push({ ...b, id: b.id && !out.blocks.some((x) => x.id === b.id) ? b.id : uid('b'), songIds, played: [] });
    });
    out.categories = [...out.categories, ...(inc.categories || [])];
    return out;
  }

  // ---------- Eventos gerais ----------
  document.addEventListener('click', (e) => {
    if (e.target.closest('#sheet')) return;
    const tab = e.target.closest('[data-tab]');
    if (tab) { state.current = tab.dataset.tab; ui.open = null; save(); render(); window.scrollTo(0, 0); return; }
    const more = e.target.closest('[data-more]');
    if (more) { songMenu(more.dataset.more); return; }
    const tog = e.target.closest('[data-toggle]');
    if (tog) { toggleOpen(tog.dataset.toggle); return; }
    const x = e.target.closest('[data-x]');
    if (x) {
      const id = x.dataset.id;
      const b = state.current !== ALL ? block(state.current) : null;
      if (x.dataset.x === 'played' && b) {
        if (!b.played.includes(id)) b.played.push(id);
        save();
        ui.open = nextUnplayed(b, id);
        render();
        if (ui.open) scrollToRow(ui.open, true); else toast('Bloco concluído 🎉');
      }
      if (x.dataset.x === 'unplayed' && b) { b.played = b.played.filter((y) => y !== id); save(); render(); }
      if (x.dataset.x === 'add') pickBlocks(id);
      if (x.dataset.x === 'edit') songForm(song(id));
      return;
    }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    const a = act.dataset.act;
    if (a === 'new-block') newBlock();
    if (a === 'block-menu') blockMenu();
    if (a === 'reset-block') { const b = block(state.current); b.played = []; ui.open = null; save(); render(); toast('Bloco resetado'); }
    if (a === 'add-to-block') addToBlock();
    if (a === 'start') { const b = block(state.current); ui.open = nextUnplayed(b, null); render(); if (ui.open) scrollToRow(ui.open, true); }
    if (a === 'new-song') songForm(null);
    if (a === 'filter-cat') filterSheet('cat');
    if (a === 'filter-key') filterSheet('key');
    if (a === 'clear-filters') { ui.search = ''; ui.cat = ''; ui.key = ''; renderAll(); }
  });
  $('#btn-settings').addEventListener('click', settings);

  // Mantém a tela acesa durante o uso (quando o aparelho permite)
  let wakeLock = null;
  async function keepAwake() {
    try { if ('wakeLock' in navigator && document.visibilityState === 'visible') wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') keepAwake(); });
  keepAwake();

  // ---------- Offline ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((r) => r.update()).catch(() => {});
    });
    // Quando uma versão nova é instalada, recarrega uma vez para usá-la.
    let reloaded = false;
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    // Ao voltar para o app, confere se há atualização.
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then((r) => r && r.update()).catch(() => {});
    });
  }

  render();
  window.__repertorio = { get state() { return state; } }; // ajuda nos testes
})();
