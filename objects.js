/* ====================================================================
   «Объекты» — вторая структура (концепт).
   — На главной внизу, под компаниями, — раздел «Объекты строительства»: дирекции департамента строительства,
     в карточке — объекты 2-го уровня (вложенные — только в дереве). Поиск — общий, отдельного нет.
   — Клик по дирекции — её дерево объектов; клик по объекту — то же дерево, объект в центре и подсвечен.
   — Две версии раздела на выбор (список в боковой заглушке, выбор помнит браузер):
     1 — карточки дирекций прямо на главной; 2 — белый силуэт города, клик — страница «Объекты строительства»
     (#objects) с теми же карточками; из дерева дирекции «назад» и крошка ведут обратно на эту страницу.
   — Дерево объектов рисует обычная отрисовка сайта (buildTreeV2) по рыбным данным; карточки в нём
     перевёрнуты: объект сверху, ответственный снизу (класс .is-objects у #view-tree).
   Деревья объектов — в трёх видах на выбор: «Зелёная» и «Серый» (index.html), «Мульт» (frost.html).
   Данные — РЫБА: настоящая база объектов придёт из отдельного источника. Где сидят дирекции —
   как в реальной структуре: Группа строительных компаний → Департамент строительства → Дирекции №1–4.
==================================================================== */
(function () {
  const CO = 'setlgroup';

  /* ---------- Рыбные данные: дирекции и их объекты ---------- */
  let pid = 0;
  const P = (name, role) => ({ id: 'obj-p' + (++pid), name, fullName: name, role, photo: null, phone: '', email: '', office: '' });
  // объект = карточка: сверху название объекта (dept), снизу ответственный; kids — вложенные объекты
  function obj(name, resp, role, kids = [], desc = '') {
    const p = P(resp, role);
    const id = 'obj-' + (++pid);
    return {
      ...p,
      dept: { name, link: false, id, modal: { description: desc || `Объект «${name}». Рыбные данные для прототипа.`,
        managers: [{ id: p.id, name: p.name, fullName: p.fullName, role: p.role, photo: null, leadsAlso: [] }],
        deputies: [], assistants: [], subdepts: [], team: [] } },
      children: kids,
    };
  }
  // ЖК — сверху плашка (название, застройщик, счёт очередей), снизу ответственный за ЖК (встреча 15.12);
  //   нет ответственного — серый кружок «Не назначен», как у РП
  // РП — широкая карточка: сверху плашки его очередей и соцобъектов, снизу он сам (нет РП — «РП не назначен»)
  const META = new Map();   // id человека в карточке → как её перерисовать (см. makeMultiHeadV2El ниже)
  const isQueue = s => /^оч\./.test(s);
  const PLATE_Q = 76, PLATE_S = 150, PLATE_GAP = 4;   // ширина плашки очереди / соцобъекта, зазор
  function jk(name, dev, kids, dbId, head = null) {
    const q = kids.reduce((n, k) => n + k.plates.filter(isQueue).length, 0), soc = kids.reduce((n, k) => n + k.plates.filter(x => !isQueue(x)).length, 0);
    const count = [q && `${q} ${plural(q, 'очередь', 'очереди', 'очередей')}`, soc && `${soc} ${plural(soc, 'соцобъект', 'соцобъекта', 'соцобъектов')}`].filter(Boolean).join(' · ');
    const node = obj(name, head ? head.name : '', head ? 'Ответственный за ЖК' : '', kids, `${name}. Застройщик — ${dev}. Рыбные данные для прототипа.`);
    Object.assign(node, { jk: { dev, count, id: dbId } });
    if (!head) Object.assign(node, { vacant: 'text', fullName: '' });
    META.set(node.id, { kind: 'jk', dev, count, jk: dbId, head: head && head.id, none: !head });
    return node;
  }
  // rps — РП из базы (0, 1 или 2 человека), qs — очереди и соцобъекты карточки (их плашки)
  function rp(rps, qs) {
    const plates = qs.map(x => x.short), lead = rps[0];
    const node = obj(plates.join(', '), lead ? lead.name : '', lead ? 'Руководитель проекта' : '');
    if (!lead) Object.assign(node, { vacant: 'text', fullName: '' });
    node.plates = plates;
    // ширина карточки — по плашкам (и не уже строки людей); её же берёт раскладка сайта (_w)
    const ws = plates.map(t => isQueue(t) ? PLATE_Q : PLATE_S);
    node._w = Math.max(170 * Math.max(1, rps.length), ws.reduce((a, b) => a + b, 0) + PLATE_GAP * (ws.length - 1));
    META.set(node.id, { kind: 'rp', plates, qids: qs.map(x => x.id), rps: rps.map(r => r.id), none: !lead, w: node._w });
    return node;
  }
  // ветки дирекции из базы (objects-db.js): ЖК → карточки РП; очереди с одинаковыми РП — одна карточка
  function fromDb(dirId) {
    const db = window.OBJ_DB, D = db && db.dirs[dirId];
    if (!D) return null;
    return D.jks.map(jid => {
      const J = db.jks[jid], groups = new Map();
      J.queues.forEach(qid => {
        const Q = db.queues[qid], key = Q.rp.join('+') || '—';
        if (!groups.has(key)) groups.set(key, { rps: Q.rp.map(id => db.people[id]), qs: [] });
        groups.get(key).qs.push(Q);
      });
      // порядок: сначала очереди, потом соцобъекты; без РП — после назначенных очередей
      const kids = [...groups.values()].sort((x, y) => (x.qs[0].social - y.qs[0].social) || (!x.rps.length - !y.rps.length)).map(g => rp(g.rps, g.qs));
      return jk(J.name, J.dev, kids, jid, J.head && db.people[J.head]);
    });
  }
  function plural(n, one, few, many) { const m = n % 10, h = n % 100; return m === 1 && h !== 11 ? one : m >= 2 && m <= 4 && (h < 12 || h > 14) ? few : many; }
  const DIRS = [
    // Дирекция №1 — по схеме настоящего распределения объектов: руководитель и зам → ЖК (без человека:
    // название, застройщик) → РП с его очередями и соцобъектами. Очереди в базе — по одной, не диапазоном.
    // Имена, коды, застройщики — выдуманные
    // Дирекция №1 — по схеме настоящего распределения объектов, из рыбной базы (objects-db.js):
    // руководитель и зам → ЖК (без человека: название, застройщик) → РП с его очередями и соцобъектами
    { id: 'obj-d1', name: 'Дирекция по строительству №1', db: true,
      head: window.OBJ_DB.people['ob-mironov'], deputy: window.OBJ_DB.people['ob-kuzmin'], objects: fromDb('obj-d1') },
    { id: 'obj-d2', name: 'Дирекция по строительству №2', head: P('Соболев В.Г.', 'Директор по строительству'), objects: [
      obj('ЖК «Северная гавань»', 'Кудрявцев И.О.', 'Руководитель проекта', [
        obj('Корпус 1', 'Миронова А.П.', 'Начальник участка'),
        obj('Корпус 2', 'Фомин Д.Д.', 'Начальник участка'),
      ]),
      // настоящий объект Setl Group из открытых источников (п. 14 встречи 09.12 — потестить поиск); люди — рыба.
      // Стрельна: 2-я очередь сдана в 2025, 4-я (3 корпуса, 1040 квартир) завершена в июле 2026 — fontanka.ru
      Object.assign(obj('ЖК «Дворцовый фасад»', 'Данилова Е.С.', 'Руководитель проекта', [
        obj('1 очередь', 'Котов А.Р.', 'Начальник участка'),
        obj('2 очередь', 'Котов А.Р.', 'Начальник участка'),
        obj('3 очередь', 'Белова Н.Г.', 'Начальник участка'),
        obj('4 очередь', 'Белова Н.Г.', 'Начальник участка'),
      ], 'ЖК «Дворцовый фасад», Стрельна — настоящий объект Setl Group из открытых источников (люди — рыба). 4-я очередь — 3 корпуса на 1040 квартир, завершена в июле 2026.'), { addr: 'Стрельна' }),
      obj('Паркинг на Комендантском', 'Тарасов Н.М.', 'Руководитель проекта'),
    ] },
    { id: 'obj-d3', name: 'Дирекция по строительству №3', head: P('Шилов К.Р.', 'Директор по строительству'), objects: [
      obj('ЖК «Солнечный квартал»', 'Воронина О.А.', 'Руководитель проекта', [
        obj('ДОО на 220 мест', 'Блинов С.С.', 'Начальник участка'),
      ]),
      obj('Бизнес-центр «Пулково»', 'Комаров А.Ф.', 'Руководитель проекта'),
    ] },
    { id: 'obj-d4', name: 'Дирекция по строительству №4', head: P('Ершова Л.П.', 'Директор по строительству'), objects: [
      obj('ЖК «Морская миля»', 'Галкин В.И.', 'Руководитель проекта'),
      obj('ЖК «Лесной ручей»', 'Ильина Н.Ю.', 'Руководитель проекта', [
        obj('Школа 600 мест', 'Абрамов Т.К.', 'Начальник участка'),
        obj('ДОО 180 мест', 'Чернова Я.В.', 'Начальник участка'),
      ]),
      obj('Склад «Шушары»', 'Медведев Л.А.', 'Руководитель проекта'),
    ] },
    // спецпроекты — отдельная дирекция (созвон 09.12: «Спецпроекты точно»); ДГП отдельной карточкой не рисуем —
    // она сквозная, на объектах всех дирекций (роль «Начальник строительства (ДГП)» в очереди)
    { id: 'obj-d5', name: 'Дирекция спецпроектов', head: P('Белоусов М.А.', 'Директор по спецпроектам'), objects: [
      obj('Спорткомплекс «Полярный»', 'Лукин Р.А.', 'Руководитель проекта', [
        obj('Бассейн', 'Гордеева Т.С.', 'Начальник участка'),
      ]),
      obj('Реконструкция здания на Заводской ул.', 'Филатов Е.Н.', 'Руководитель проекта'),
      obj('Набережная в Новосаратовке', 'Носова К.И.', 'Руководитель проекта'),
      obj('Транспортно-пересадочный узел', 'Рыбаков П.Д.', 'Руководитель проекта'),
    ] },
  ];
  ORG_DATA.trees = ORG_DATA.trees || {};
  DIRS.forEach(d => {
    ORG_DATA.trees[d.id] = {
      version: 2, objects: true,
      blockName: d.name,
      description: '',
      heads: d.deputy ? [d.head, d.deputy] : [d.head], headsLabel: d.name,
      blockDeputies: [],
      persons: d.objects,
    };
  });

  /* ---------- Карточки ЖК и РП: построитель карточки сайта (makeMultiHeadV2El) + наша доводка ----------
     Ширина карточки РП задаётся тут же, до раскладки — сайт расставляет карточки по их настоящей ширине */
  const origMake = makeMultiHeadV2El;
  makeMultiHeadV2El = function (heads) {   // eslint-disable-line no-global-assign
    const el = origMake.apply(this, arguments);
    const m = heads && heads.length === 1 && META.get(heads[0].id);
    if (!m) return el;
    // двое РП — строку людей берём у карточки сайта на двоих (как верхняя карточка с руководителем и замом)
    if (m.rps && m.rps.length > 1) {
      const two = origMake(m.rps.map(id => window.OBJ_DB.people[id]), 'x').querySelector('.card-v2-multi__heads');
      const first = two.querySelector('.card-v2');
      first.dataset.v2Pid = heads[0].id;   // ключ карточки для сайта (линии, сворачивание) — прежний
      el.querySelector('.card-v2-multi__heads').replaceWith(two);
    }
    // кто в карточке по базе — по нему открывается карточка сотрудника (objects-modals.js)
    if (m.rps) el.querySelectorAll('.card-v2').forEach((c, i) => { if (m.rps[i]) c.dataset.objPid = m.rps[i]; });
    if (m.jk) el.dataset.jk = m.jk;
    if (m.head) { const c = el.querySelector('.card-v2'); if (c) c.dataset.objPid = m.head; }
    const wrap = el.querySelector('.card-v2-multi__dept-wrap'), dept = wrap && wrap.querySelector('.card-v2-multi__dept');
    if (m.kind === 'jk') {
      el.classList.add('obj-jk');
      if (dept) dept.insertAdjacentHTML('beforeend', `<span class="obj-jk__sub">${m.dev}${m.count ? '<br>' + m.count : ''}</span>`);
      if (m.none) { const n = el.querySelector('.card-v2__name--vacant'); if (n) n.textContent = 'Не назначен'; }
    } else if (dept) {
      el.classList.add('obj-wide');
      const ws = m.plates.map(t => isQueue(t) ? PLATE_Q : PLATE_S);
      const W = m.w || Math.max(170, ws.reduce((a, b) => a + b, 0) + PLATE_GAP * (ws.length - 1));
      wrap.style.width = W + 'px';
      wrap.classList.add('obj-plates');
      // плашки растут пропорционально своей ширине и заполняют карточку целиком — отступы слева и справа равные
      // (у узкой карточки, где плашки вместе уже 170, раньше справа оставался лишний зазор)
      wrap.innerHTML = m.plates.map((t, i) => `<div class="card-v2-multi__dept obj-plate"${m.qids ? ` data-q="${m.qids[i]}"` : ''} style="flex:${ws[i]} 1 ${ws[i]}px"><span class="card-v2-multi__dept-text">${t}</span></div>`).join('');
      wrap.querySelectorAll('.obj-plate').forEach(p => p.addEventListener('click', () => dept.click()));   // плашка — как плашка сайта (модалка объекта)
      el.style.width = W + 'px';
      if (m.none) { const n = el.querySelector('.card-v2__name--vacant'); if (n) n.textContent = 'РП не назначен'; }
    }
    return el;
  };
  // ветки дирекции — раскрыты сразу (по умолчанию сайт сворачивает ветку, где больше 3 карточек)
  const origBuildObj = buildTreeV2;
  buildTreeV2 = function (data) {   // eslint-disable-line no-global-assign
    if (data && data.objects) (data.persons || []).forEach(p => { if (p.jk && !V2_FOLD.has(p.id)) V2_FOLD.set(p.id, false); });
    return origBuildObj.apply(this, arguments);
  };

  /* ---------- Дерево объектов: перевёрнутые карточки, найденный объект — в центре и подсвечен ---------- */
  const origOpen = openTree;
  openTree = function (companyId, blockId, blockName) {   // eslint-disable-line no-global-assign
    const isObj = !!(ORG_DATA.trees?.[blockId] || {}).objects;
    document.getElementById('view-tree').classList.toggle('is-objects', isObj);
    return origOpen.apply(this, arguments);
  };
  // виды деревьев объектов: «Зелёная» (основной сайт) и «Мульт» (frost.html) в трёх палитрах — «Синий»,
  // «Фиолетовый», «Песочный» (2026-12: зелёный Мульт и «Серый» заказчику не понравились; «Цифра» — только в
  // оргструктуре). Вид выбирают кнопками в шапке дерева (version-switch.js), браузер его помнит; по умолчанию — «Зелёная».
  // Палитра — класс obj-pal-* на <html> (цвета — переменные в objects.css)
  const HERE = location.pathname.split('/').pop() || 'index.html';
  const STYLE_PAGES = ['index.html', 'frost.html', 'frost-violet', 'frost-sand'];
  const PALETTE = { 'frost.html': 'blue', 'frost-violet': 'violet', 'frost-sand': 'sand' };
  const pageOf = st => st.startsWith('frost') ? 'frost.html' : st;
  let stylePage = 'index.html';
  try { stylePage = localStorage.getItem('setl-objects-style') || stylePage; } catch (e) { /* приватное окно — «Зелёная» */ }
  if (!STYLE_PAGES.includes(stylePage)) stylePage = 'index.html';   // старые «Серый», «Цифра» — «Зелёная»
  window.OBJ_PALETTE = st => {   // version-switch.js переключает палитру на месте
    stylePage = st;
    Object.values(PALETTE).forEach(p => document.documentElement.classList.toggle('obj-pal-' + p, p === (PALETTE[st] || 'blue')));
  };
  if (HERE === 'frost.html') window.OBJ_PALETTE(stylePage);   // на frost.html без выбора палитры (пришли из оргструктуры) — «Синий»
  if (HERE === 'index.html') document.documentElement.classList.add('obj-grey');   // «Текущая» — стили в objects.css
  // высота карточки объекта (objects.css): «Текущая» — 129 (как в макете), «Мульт» и «Цифра» — 128; по ней сайт ставит ряды
  window.OBJ_CARD_H = HERE === 'index.html' ? 129 : 128;
  document.documentElement.style.setProperty('--obj-card-h', window.OBJ_CARD_H + 'px');
  function openDirection(d, objectName) {
    if (HERE !== pageOf(stylePage)) {   // дерево открываем на странице выбранного вида
      location.href = pageOf(stylePage) + (objectName ? '?obj=' + encodeURIComponent(objectName) : '')
        + '#tree/' + CO + '/' + d.id + '/' + encodeURIComponent(d.name);
      return;
    }
    openTree(CO, d.id, d.name);
    if (!objectName) return;
    setTimeout(() => focusObject(objectName), 250);   // после отрисовки и «одевания» карточек
  }
  // цель — название плашки, или из поиска (п. 14): 'q:<очередь>', 'jk:<ЖК>', 'p:<человек>' — тогда ещё и модалка
  function focusObject(target) {
    const plates = () => [...document.querySelectorAll('#canvas-inner .card-v2-multi__dept')];
    const byName = n => plates().find(p => (p.querySelector('.card-v2-multi__dept-text') || p).textContent.trim() === n);
    const unfold = id => { if (id && typeof v2UnfoldTo === 'function' && v2UnfoldTo(id)) buildTreeV2(V2_BLOCK_DATA); };   // спрятана в свёрнутой ветке
    const m = /^(q|jk|p):(.+)$/.exec(target || ''), M = window.OBJ_MODALS;
    let plate = null, modal = null;
    if (m && m[1] === 'q') {
      const find = () => document.querySelector(`#canvas-inner .obj-plate[data-q="${CSS.escape(m[2])}"]`);
      if (!find()) unfold(([...META].find(([, v]) => v.qids && v.qids.includes(m[2])) || [])[0]);
      plate = find(); modal = M && (() => M.openQueue(m[2]));
    } else if (m && m[1] === 'jk') {
      const J = window.OBJ_DB.jks[m[2]];
      plate = J && byName(J.name); modal = M && (() => M.openJk(m[2]));
    } else if (m && m[1] === 'p') {
      modal = M && (() => M.openPerson(m[2]));
    } else {
      if (!byName(target)) {   // объект в свёрнутой ветке — раскрываем до него
        const walk = list => { for (const n of list || []) { if (n.dept && n.dept.name === target) return n.id; const r = walk(n.children) || walk(n.nested); if (r) return r; } };
        unfold(V2_BLOCK_DATA && walk(V2_BLOCK_DATA.persons));
      }
      plate = byName(target);
    }
    if (plate) {
      const node = plate.closest('.tree-node'), wrap = document.getElementById('canvas-wrapper').getBoundingClientRect();
      const side = modal ? Math.min(500, wrap.width / 2) : 0;   // справа откроется модалка — объект в центре оставшегося места
      canvas.scale = 1;
      if (typeof syncZoomSlider === 'function') syncZoomSlider();
      canvas.x = (wrap.width - side) / 2 - (node.offsetLeft + node.offsetWidth / 2);
      canvas.y = wrap.height / 2 - (node.offsetTop + node.offsetHeight / 2);
      applyTransform();
      plate.classList.remove('obj-found'); void plate.offsetWidth; plate.classList.add('obj-found');
    }
    if (modal) modal();
  }

  /* ---------- Версии раздела на выбор: список в боковой заглушке ---------- */
  // версии отличаются только разделом «Объекты строительства»; выбор помним в браузере (на всех страницах сайта)
  const VARIANTS = [
    { id: '1', name: 'Версия 1', hint: 'Карточки дирекций' },
    { id: '2', name: 'Версия 2', hint: 'Город' },
    { id: '3', name: 'Версия 3', hint: 'Город-баннер' },
  ];
  const KEY = 'setl-objects-variant';
  let variant = '1';
  try { variant = localStorage.getItem(KEY) || '1'; } catch (e) { /* приватное окно — просто версия 1 */ }
  if (!VARIANTS.some(v => v.id === variant)) variant = '1';

  function mountVariants() {
    const side = document.querySelector('.sidebar-stub');
    if (!side || side.querySelector('.obj-vers')) return;
    const box = document.createElement('div');
    box.className = 'obj-vers';
    box.innerHTML = `<div class="obj-vers__label">Объекты строительства</div>` + VARIANTS.map(v =>
      `<button class="obj-vers__item" type="button" data-v="${v.id}"><span class="obj-vers__name">${v.name}</span><span class="obj-vers__hint">${v.hint}</span></button>`).join('');
    side.querySelector('.stub-logo').after(box);
    box.querySelectorAll('.obj-vers__item').forEach(b => b.addEventListener('click', () => setVariant(b.dataset.v)));
    markVariant();
  }
  function markVariant() {
    document.querySelectorAll('.obj-vers__item').forEach(b => b.classList.toggle('is-active', b.dataset.v === variant));
  }
  function setVariant(v) {
    variant = v;
    try { localStorage.setItem(KEY, v); } catch (e) { /* не запомнилось — не страшно */ }
    markVariant();
    document.querySelector('#view-landing .obj-panel')?.remove();
    // выбрали версию, находясь в дереве, — показываем главную, где эта версия видна
    if (!document.getElementById('view-landing').classList.contains('active')) { goTo('landing'); renderLanding(); }
    else mountLanding();
  }

  /* ---------- Главная: раздел «Объекты строительства» под компаниями ---------- */
  function mountLanding() {
    const view = document.getElementById('view-landing'), companies = document.getElementById('companies-row');
    if (!view || !companies || view.querySelector('.obj-panel')) return;
    const panel = document.createElement('section');
    companies.after(panel);
    if (variant === '2') mountCity(panel); else if (variant === '3') mountBanner(panel); else mountCards(panel);
  }

  // версия 1: дирекции департамента строительства; в карточке — только объекты 2-го уровня (вложенные — в дереве)
  function mountCards(panel) {
    panel.className = 'obj-panel';
    panel.innerHTML = `<h2 class="obj-section">Объекты строительства</h2><div class="obj-grid"></div>`;
    fillCards(panel.querySelector('.obj-grid'));
  }
  // карточки дирекций — те же в версии 1 на главной и на странице «Объекты строительства» (версия 2)
  function fillCards(grid) {
    grid.innerHTML = '';
    DIRS.forEach(d => {
      const card = document.createElement('div');
      card.className = 'obj-card';
      card.innerHTML = `
        <button class="obj-card__head" type="button">
          <span class="obj-card__title">${d.name}</span>
          <span class="obj-card__lead"><span class="obj-ava">${initials(d.head.name)}</span>${d.head.name}</span>
        </button>
        <div class="obj-chips">${d.objects.map(o => `<button class="obj-chip" type="button" data-name="${o.dept.name.replace(/"/g, '&quot;')}">${o.dept.name}</button>`).join('')}</div>`;
      card.querySelector('.obj-card__head').addEventListener('click', () => openDirection(d));
      card.querySelectorAll('.obj-chip').forEach(c => c.addEventListener('click', () => openDirection(d, c.dataset.name)));
      grid.appendChild(card);
    });
  }

  // версия 2: нейтральный белый силуэт города одной плашкой, посередине надпись; клик — все дирекции одним деревом
  function mountCity(panel) {
    panel.className = 'obj-panel obj-panel--city';
    panel.innerHTML = `
      <button class="obj-city" type="button">
        <svg class="obj-city__sky" viewBox="0 0 ${SKY_W} ${SKY_H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${skyline()}</svg>
        <span class="obj-city__title">Объекты строительства
          <svg class="obj-city__arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5 15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
      </button>`;
    panel.querySelector('.obj-city').addEventListener('click', openObjectsPage);
  }
  // силуэт: дома разной высоты вплотную, без окон и деталей. Ширина с запасом под широкие экраны —
  // на узких края просто обрезаются (slice), пропорции домов не плывут. Нижняя полоса сплошная — под надпись.
  const SKY_W = 2400, SKY_H = 230, BAND = 96;
  function skyline() {
    let seed = 11;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // одинаковый город при каждой отрисовке
    let x = 0, prev = 0, out = '', win = '', i = 0;
    const R = (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3"/>`;
    while (x < SKY_W) {
      const tower = i % 4 === 1 || rnd() < .12;   // ритм: высотка примерно через три дома, чтобы читался город, а не забор
      const w = tower ? 30 + Math.round(rnd() * 26) : 40 + Math.round(rnd() * 60);
      let h = tower ? BAND + 78 + Math.round(rnd() * 34) : BAND + 10 + Math.round(rnd() * 56);
      if (Math.abs(h - prev) < 18) h += h > BAND + 70 ? -26 : 26;           // соседи заметно разной высоты
      out += R(x, SKY_H - h, w + 1, h + 4);
      const t = rnd();
      if (t < .3 && w > 44) {                                               // ступенчатая крыша
        const sw = Math.round(w * (.4 + rnd() * .25)), sx = x + Math.round((w - sw) * rnd());
        out += R(sx, SKY_H - h - 16, sw, 20);
      } else if (tower && t < .75) {                                         // шпиль у высотки
        out += R(x + Math.round(w / 2) - 2, SKY_H - h - 22, 4, 26);
      }
      win += windows(x, w, h, rnd);
      prev = h; x += w; i++;
    }
    return out + `<g class="obj-city__win">${win}</g>`;
  }

  // окна дома: сетка над нижней полосой с надписью. Видны только при наведении — горит примерно половина,
  // каждое со своей задержкой, поэтому свет зажигается по городу вразнобой, а не разом.
  function windows(x, w, h, rnd) {
    const WW = 5, WH = 6, GX = 10, GY = 11;
    const cols = Math.floor((w - 8) / GX), top = SKY_H - h + 9, bottom = SKY_H - BAND - 6;
    if (cols < 1) return '';
    const x0 = x + Math.round((w - (cols - 1) * GX - WW) / 2);
    let out = '';
    for (let y = top; y + WH <= bottom; y += GY)
      for (let c = 0; c < cols; c++)
        if (rnd() < .55) out += `<rect x="${x0 + c * GX}" y="${y}" width="${WW}" height="${WH}" rx="1" style="--d:${Math.round(rnd() * 700)}ms"/>`;
    return out;
  }

  /* ---------- Версия 3: «Город-баннер» ----------
     Карточка-баннер: слева крупно «Объекты Setl», справа белый город (рендер, уходит за край карточки).
     Клик — страница «Объекты строительства». 2026-12-23: четыре варианта наведения друг под другом, для показа:
     1 — как было: вечер, фон темнеет, проявляется ночной кадр;
     2 — без затемнения: на дневном городе зажигаются окна (слой city-lights.webp — огни из ночного кадра), надпись темнеет;
     3 — то же + стрелка, как на плашках-ссылках структуры (у надписи, на белом), при наведении сдвигается вверх-вправо;
     4 — огни бегут волной слева направо, город чуть приближается, под надписью появляется «Смотреть объекты»;
     5 — без огней: при наведении быстро проявляется цветной кадр того же города (city-color.webp — тот же город в цвете,
         раскрашенный по белому рендеру и выровненный с ним), надпись темнеет;
     6 — одна цветная картинка: в покое обесцвечена до светлого ч/б (фильтр), при наведении плавно набирает цвет
         и чуть приближается — без второго кадра, поэтому без двоения. */
  const BANNER_VARS = [
    [6, 'Плавно: из ч/б в цвет с лёгким приближением'],   // первым — основной кандидат (23.12)
    [1, 'Сейчас: вечер — фон темнеет, окна зажигаются'],
    [2, 'Без затемнения: зажигаются окна, надпись темнеет'],
    [3, 'Стрелка, как на плашках структуры: при наведении сдвигается'],
    [4, 'Огни волной: свет бежит по городу, город чуть приближается'],
    [5, 'Цвет: при наведении белый макет становится цветным'],
  ];
  const BANNER_ARROW = '<svg class="obj-banner__arrow" width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">'
    + '<path d="M10.4 1.6a1 1 0 0 1 1 1v6.5a1 1 0 1 1-2 0V5.01L3.31 11.11a1 1 0 0 1-1.42-1.42L7.99 3.6H3.9a1 1 0 1 1 0-2h6.5Z" fill="currentColor"/></svg>';
  function mountBanner(panel) {
    panel.className = 'obj-panel obj-panel--banner';
    panel.innerHTML = BANNER_VARS.map(([n, cap]) => `
      <div class="obj-bvar">
        <div class="obj-bvar__cap">Вариант ${n} · ${cap}</div>
        <button class="obj-banner obj-banner--v${n}" type="button" aria-label="Объекты строительства">
          <span class="obj-banner__zoom">
            ${n === 6
              ? '<img class="obj-banner__city obj-banner__city--tone" src="Photos/objects/city-color.webp?v=2" alt="" width="1521" height="856" decoding="async">'
              : '<img class="obj-banner__city" src="Photos/objects/city-day.webp" alt="" width="1521" height="856" decoding="async">'}
            ${n === 6 ? '' : n === 1
              ? '<img class="obj-banner__city obj-banner__city--night" src="Photos/objects/city-night.webp" alt="" width="1521" height="856" decoding="async" loading="lazy">'
              : n === 5
                ? '<img class="obj-banner__city obj-banner__city--color" src="Photos/objects/city-color.webp?v=2" alt="" width="1521" height="856" decoding="async" loading="lazy">'
                : '<img class="obj-banner__city obj-banner__city--lights" src="Photos/objects/city-lights.webp" alt="" width="1521" height="856" decoding="async" loading="lazy">'}
          </span>
          <span class="obj-banner__title">Объекты${n === 3 ? BANNER_ARROW : ''}<br>Setl</span>
          ${n === 4 ? '<span class="obj-banner__more">Смотреть объекты<svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 8h10M8 3l5 5-5 5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>' : ''}
        </button>
      </div>`).join('');
    panel.querySelectorAll('.obj-banner').forEach(b => b.addEventListener('click', openObjectsPage));
  }

  /* ---------- Страница «Объекты строительства» (версия 2): карточки дирекций, клик — дерево отдельным экраном ---------- */
  const PAGE = 'Объекты строительства';
  function mountPage() {
    if (document.getElementById('view-objects')) return;
    const v = document.createElement('div');
    v.className = 'view'; v.id = 'view-objects';
    v.innerHTML = `
      <div class="tv-head"><div class="tv-head__main">
        <button class="btn-icon tv-back" type="button" title="На главную" aria-label="На главную"><img src="Icons/header/arrow-left.svg" width="14" height="14" alt=""></button>
        <div class="tv-head__titles"><div class="tv-title">${PAGE}</div></div>
      </div></div>
      <div class="lnd-search-block obj-psearch">
        <div class="lnd-search-label">Поиск по объектам: ЖК, очереди и люди на них</div>
        <div class="lnd-search-wrap">
          <input type="text" class="lnd-search-input" id="search-objects" placeholder="Начните вводить ЖК, очередь или ФИО" autocomplete="off">
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" class="lnd-search-icon"><circle cx="6.5" cy="6.5" r="4" stroke="#7c7c7c" stroke-width="1.5"/><line x1="9.5" y1="9.5" x2="13.5" y2="13.5" stroke="#7c7c7c" stroke-width="1.5" stroke-linecap="round"/></svg>
          <div class="search-dropdown" id="search-dd-objects"></div>
        </div>
      </div>
      <div class="obj-page"></div>`;   // поиск — objects-search.js (без людей упр. структуры)
    document.getElementById('view-landing').after(v);
    v.querySelector('.tv-back').addEventListener('click', () => { goTo('landing'); renderLanding(); });
  }
  // содержимое страницы — карточки дирекций во всех версиях главной (фото-страница версии 3 убрана 11.12:
  // заказчику больше понравились карточки)
  function fillPage() {
    const body = document.querySelector('#view-objects .obj-page');
    body.className = 'obj-page'; body.innerHTML = '<div class="obj-grid"></div>'; fillCards(body.querySelector('.obj-grid'));
  }
  function openObjectsPage() {
    mountPage();
    fillPage();
    goTo('objects', null, null, PAGE);   // крошки: «Главная › Объекты строительства»
    // goTo сам адрес для этой страницы не ставит — ставим #objects (флаг пропуска hashchange он уже поднял)
    if (location.hash === '#objects') _skipHashChange = false; else location.hash = 'objects';
  }
  // из дерева дирекции «назад» и средняя крошка ведут на страницу объектов, а не на главную
  const isDirTree = () => state.view === 'tree' && /^obj-d/.test(state.blockId || '');
  const origCrumbs = renderBreadcrumb;
  renderBreadcrumb = function () {   // eslint-disable-line no-global-assign
    origCrumbs.apply(this, arguments);
    if (!isDirTree()) return;
    const el = document.getElementById('breadcrumb'), first = el.querySelector('.bc-item');
    const sep = document.createElement('span'); sep.className = 'bc-sep'; sep.textContent = '›';
    const item = document.createElement('span'); item.className = 'bc-item'; item.textContent = PAGE; item.onclick = openObjectsPage;
    first.after(sep, item);
  };
  document.addEventListener('click', e => {   // перехват раньше встроенного onclick="goTo('landing')" у кнопки дерева
    if (!e.target.closest('#view-tree .tv-back') || !isDirTree()) return;
    e.stopPropagation(); e.preventDefault(); openObjectsPage();
  }, true);
  const origRestore = restoreFromHash;
  restoreFromHash = function () {   // eslint-disable-line no-global-assign
    if (location.hash === '#objects') { renderLanding(); openObjectsPage(); return; }
    // адрес главной (в том числе «назад» браузера из дерева): сайт перерисовывал главную, но не показывал её
    if ((!location.hash || location.hash === '#landing') && state.view !== 'landing') goTo('landing');
    origRestore.apply(this, arguments);
    // адрес уже тот, что ставит goTo, — события не будет; иначе поднятый флаг съел бы следующий переход («назад» браузера)
    _skipHashChange = false;
  };

  // главная перерисовывается при каждом возврате — раздел живёт рядом с её рядами, их перерисовка его не трогает
  const origRender = renderLanding;
  renderLanding = function () { origRender.apply(this, arguments); mountLanding(); };   // eslint-disable-line no-global-assign
  const boot = () => {
    mountVariants(); mountLanding();
    if (location.hash === '#objects') openObjectsPage();
    // основной сайт: дерево объектов по ссылке открываем здесь — основной скрипт его пропустил (данных тогда ещё не было).
    // На frost.html и digital.html это делает скрипт темы, он подключён после этого файла
    else if (HERE === 'index.html' && /^#tree\/[^/]+\/obj-/.test(location.hash)) restoreFromHash();
    // «Тестовый блок» по ссылке сайт рисует до наших доработок (люди базы объектов, плашки-переходы) — перерисовываем
    else if (/^#tree\/[^/]+\/constructionFull\//.test(location.hash)) restoreFromHash();
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  // пришли с основного сайта по клику на объект (?obj=…) — когда дерево откроется, ставим объект в центр
  const want = new URLSearchParams(location.search).get('obj');
  // для модалок объектов (objects-modals.js): переход к объекту другой дирекции и к странице объектов
  window.OBJ_UI = { openDirection: (dirId, name) => { const d = DIRS.find(x => x.id === dirId); if (d) openDirection(d, name); }, openObjectsPage, DIRS, focus: focusObject };
  /* ---------- Переход между упр. структурой и структурой объектов (встреча 09.12, п. 12) ----------
     Плашка дирекции в упр. структуре — обычная серая; в правом верхнем углу — зелёная стрелка, отдельная кнопка
     «Структура объектов» (2026-12: город над названием убран — заказчику не нравился, стрелка тише). Клик по стрелке —
     дерево объектов дирекции, по остальной плашке — модалка подразделения, как раньше. Обратно — такая же голубая
     стрелка на плашке дирекции вверху дерева объектов: ведёт в «Тестовый блок», дирекция — в центре
     и подсвечена. Пример — дирекции №1 и №2 в «Тестовом блоке» (карточка Ершова). */
  const norm = t => (t || '').replace(/\s+/g, ' ').trim();
  const dirByName = name => DIRS.find(d => d.name === norm(name));
  const ORG_BLOCK = { id: 'constructionFull', name: 'Тестовый блок' };
  // цвета разделов: упр. структура (офис) — голубая, структура объектов (город) — зелёная.
  // Силуэт и стрелка окрашены в цвет того раздела, куда ведут; при наведении не меняются
  // стрелка — та же, что Icons/link-card/arrow-right-up.svg, но цветом кнопки (currentColor): у объектов цвет палитры
  const ARROW = () => '<svg class="dept-link__arrow" width="13" height="13" viewBox="0 0 13 13" fill="none" aria-hidden="true">'
    + '<path d="M10.4 1.6a1 1 0 0 1 1 1v6.5a1 1 0 1 1-2 0V5.01L3.31 11.11a1 1 0 0 1-1.42-1.42L7.99 3.6H3.9a1 1 0 1 1 0-2h6.5Z" fill="currentColor"/></svg>';
  // в упр. структуре: сайт рисует плашку-ссылку (decorateLinkDept) — у дирекций с деревом объектов меняем её
  const origDecorate = decorateLinkDept;
  decorateLinkDept = function (deptEl) {   // eslint-disable-line no-global-assign
    const d = dirByName(deptEl.textContent);
    origDecorate.apply(this, arguments);
    if (!d) return;
    deptEl.classList.add('obj-dlink');
    const head = deptEl.querySelector('.dept-link__head');
    const go = document.createElement('button');
    go.type = 'button'; go.className = 'obj-dlink__go';
    go.title = 'Структура объектов'; go.setAttribute('aria-label', 'Структура объектов: ' + d.name);
    go.innerHTML = ARROW();
    go.addEventListener('click', e => { e.stopPropagation(); openDirection(d); });
    head.replaceWith(go);
  };
  // на дереве объектов: кнопка «Упр. структура» на плашке дирекции (если дирекция есть в «Тестовом блоке»)
  const inOrgBlock = name => {   // есть ли подразделение с таким названием в «Тестовом блоке» (обход карточек и вложенных)
    const walk = list => (list || []).some(n => (n.dept && norm(n.dept.name) === name) || walk(n.nested) || walk(n.children));
    return walk((ORG_DATA.trees[ORG_BLOCK.id] || {}).persons);
  };
  const addBack = (root, name) => {
    const plate = [...root.querySelectorAll('.card-v2-multi__dept:not(.obj-plate)')].find(p => norm(p.textContent) === name);
    if (!plate || plate.querySelector('.obj-dlink__back')) return;
    plate.classList.add('obj-dlink-top');
    // голубая стрелка в углу — пара к зелёной на плашке упр. структуры
    plate.insertAdjacentHTML('afterbegin', `<button type="button" class="obj-dlink__back" title="Управленческая структура" aria-label="Управленческая структура: ${name}">${ARROW()}</button>`);
    plate.querySelector('.obj-dlink__back').addEventListener('click', e => { e.stopPropagation(); openInOrg(name); });
  };
  const origBuildBack = buildTreeV2;
  buildTreeV2 = function (data) {   // eslint-disable-line no-global-assign
    if (!(data && data.objects && inOrgBlock(data.blockName))) return origBuildBack.apply(this, arguments);
    // кнопку ставим, пока сайт собирает карточку: он меряет её высоту и от неё ведёт линии вниз
    // (плашка с офисом выше обычной — иначе линии начинались бы внутри карточки)
    const origMake = makeMultiHeadV2El;
    makeMultiHeadV2El = function () {   // eslint-disable-line no-global-assign
      const el = origMake.apply(this, arguments);
      addBack(el, data.blockName);
      return el;
    };
    try { return origBuildBack.apply(this, arguments); } finally { makeMultiHeadV2El = origMake; }   // eslint-disable-line no-global-assign
  };
  function openInOrg(name) {
    if (HERE !== 'index.html') {   // упр. структура — на основном сайте
      location.href = 'index.html?dept=' + encodeURIComponent(name) + '#tree/' + CO + '/' + ORG_BLOCK.id + '/' + encodeURIComponent(ORG_BLOCK.name);
      return;
    }
    openTree(CO, ORG_BLOCK.id, ORG_BLOCK.name);
    setTimeout(() => focusDept(name), 250);
  }
  // дирекция в упр. структуре: плашка и карточка руководителя подсвечены, карточка — в центре холста
  function focusDept(name) {
    const find = () => [...document.querySelectorAll('#canvas-inner .card-v2-multi__dept')].find(p => norm((p.querySelector('.card-v2-multi__dept-text') || p).textContent) === name);
    let plate = find();
    if (!plate) {   // дирекция в свёрнутой ветке («+7» у Ершова) — разворачиваем до её карточки, как поиск сайта
      let pid = null;
      (function walk(list) { (list || []).forEach(n => { if (!pid && n.dept && norm(n.dept.name) === name) pid = n.id; walk(n.nested); walk(n.children); }); })((ORG_DATA.trees[ORG_BLOCK.id] || {}).persons);
      if (pid && v2UnfoldTo(pid)) { buildTreeV2(V2_BLOCK_DATA); plate = find(); }
    }
    if (!plate) return;
    clearHighlight();
    const box = plate.closest('.card-v3__sub') || plate.closest('.card-v2-multi') || plate;
    plate.classList.add('hl'); box.querySelectorAll('.card-v2').forEach(c => c.classList.add('hl'));
    if (canvas.scale < 1) { canvas.scale = 1; applyTransform(); if (typeof syncZoomSlider === 'function') syncZoomSlider(); }   // крупно, чтобы читалось
    const w = document.getElementById('canvas-wrapper').getBoundingClientRect(), r = box.getBoundingClientRect();
    canvas.x += Math.round(w.left + w.width / 2 - (r.left + r.width / 2));
    canvas.y += Math.round(w.top + w.height / 2 - (r.top + r.height / 2));
    applyTransform();
  }
  const wantDept = new URLSearchParams(location.search).get('dept');
  if (wantDept) window.addEventListener('load', () => setTimeout(() => { focusDept(wantDept); history.replaceState(null, '', location.pathname + location.hash); }, 400));

  // после фокуса ?obj= из адреса убираем — иначе он «прилипал» к следующим деревьям и к перезагрузке
  if (want) window.addEventListener('load', () => setTimeout(() => { focusObject(want); history.replaceState(null, '', location.pathname + location.hash); }, 400));
})();
