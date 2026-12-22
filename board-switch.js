/* ====================================================================
   Быстрый переход между досками (2026-12): название доски в шапке — кнопка со стрелкой,
   по клику — список досок, чтобы не возвращаться каждый раз на главную.
   Две группы: «Управленческая структура» (блоки компаний с деревом) и «Объекты строительства»
   (дирекции); в объектах группа объектов — первой. Текущая доска отмечена галочкой.
   Вид сохраняется: блоки открываются на этой же странице (Текущая/Мульт/…), дирекции — в
   выбранном виде объектов (OBJ_UI.openDirection). Подключается после objects.js на всех страницах.
==================================================================== */
(function () {
  const title = document.getElementById('tv-title');
  if (!title) return;
  const one = s => String(s || '').replace(/\n/g, ' ').replace(/\s+—\s*$/, '');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const CHEVRON = '<svg class="tv-board__chev" width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">'
    + '<path d="M6 9l6 6 6-6" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHECK = '<svg class="tv-board__check" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">'
    + '<path d="M3 8.5l3.2 3L13 4.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function groups() {
    const org = [];
    (ORG_DATA.companies || []).forEach(c => {
      if (c.type !== 'tree') return;
      (ORG_DATA[c.id]?.blocks || []).forEach(b => {
        if (ORG_DATA.trees?.[b.id]) org.push({ kind: 'org', co: c.id, id: b.id, name: one(b.name) });
      });
    });
    const obj = (window.OBJ_UI?.DIRS || []).map(d => ({ kind: 'obj', id: d.id, name: d.name }));
    const g = [{ title: 'Управленческая структура', items: org }, { title: 'Объекты строительства', items: obj }];
    const inObjects = obj.some(d => d.id === state.blockId);
    return (inObjects ? g.reverse() : g).filter(x => x.items.length);
  }

  let menu = null;
  function close() {
    if (!menu) return;
    menu.remove(); menu = null;
    title.querySelector('.tv-board')?.setAttribute('aria-expanded', 'false');
  }
  function open(btn) {
    const cur = state.blockId;
    menu = document.createElement('div');
    menu.className = 'tv-board-menu';
    menu.setAttribute('role', 'menu');
    menu.innerHTML = groups().map(g => `<div class="tv-board-menu__group">${esc(g.title)}</div>`
      + g.items.map(it => `<button type="button" role="menuitem" class="tv-board-menu__item${it.id === cur ? ' is-current' : ''}"`
        + ` data-kind="${it.kind}" data-co="${esc(it.co || '')}" data-id="${esc(it.id)}" data-name="${esc(it.name)}">`
        + `<span>${esc(it.name)}</span>${it.id === cur ? CHECK : ''}</button>`).join('')).join('');
    title.after(menu);
    btn.setAttribute('aria-expanded', 'true');
    menu.addEventListener('click', e => {
      const it = e.target.closest('.tv-board-menu__item');
      if (!it) return;
      close();
      if (it.dataset.id === state.blockId) return;
      if (it.dataset.kind === 'obj') window.OBJ_UI.openDirection(it.dataset.id);
      else openTree(it.dataset.co, it.dataset.id, it.dataset.name);
    });
    menu.querySelector('.is-current, .tv-board-menu__item')?.focus({ preventScroll: true });
  }

  // название — кнопкой; openTree пишет его через textContent, после него «одеваем»
  function dress() {
    const name = title.textContent;
    if (!name || title.querySelector('.tv-board')) return;
    title.innerHTML = `<button type="button" class="tv-board" aria-haspopup="menu" aria-expanded="false" title="Другие структуры">`
      + `<span class="tv-board__name">${esc(name)}</span>${CHEVRON}</button>`;
    title.querySelector('.tv-board').addEventListener('click', e => { e.stopPropagation(); menu ? close() : open(e.currentTarget); });
  }
  const origOpen = openTree;
  openTree = function (companyId, blockId) {   // eslint-disable-line no-global-assign
    close();
    const r = origOpen.apply(this, arguments);
    if (blockId !== 'custom') dress();
    return r;
  };
  document.addEventListener('click', e => { if (menu && !menu.contains(e.target)) close(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && menu) { close(); title.querySelector('.tv-board')?.focus(); } });
  // дерево уже открыто по ссылке до подключения файла
  if (state.view === 'tree' && state.blockId && state.blockId !== 'custom') dress();
})();
