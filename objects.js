/* ====================================================================
   «Объекты» — вторая структура (концепт, на странице «Цифра» — digital.html).
   — На главной внизу, под компаниями, — раздел «Объекты строительства»: дирекции департамента строительства,
     в карточке — объекты 2-го уровня (вложенные — только в дереве). Поиск — общий, отдельного нет.
   — Клик по дирекции — её дерево объектов; клик по объекту — то же дерево, объект в центре и подсвечен.
   — Две версии раздела на выбор (список в боковой заглушке, выбор помнит браузер):
     1 — карточки дирекций прямо на главной; 2 — белый силуэт города, клик — страница «Объекты строительства»
     (#objects) с теми же карточками; из дерева дирекции «назад» и крошка ведут обратно на эту страницу.
   — Дерево объектов рисует обычная отрисовка сайта (buildTreeV2) по рыбным данным; карточки в нём
     перевёрнуты: объект сверху, ответственный снизу (класс .is-objects у #view-tree).
   Деревья объектов — в трёх видах на выбор: «Текущая» (index.html), «Мульт» (frost.html), «Цифра» (digital.html).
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
  // ЖК — узел без человека: в дереве урезанная карточка (одна плашка: название, застройщик, счёт очередей)
  // РП — широкая карточка: сверху плашки его очередей и соцобъектов, снизу он сам (нет РП — «РП не назначен»)
  const META = new Map();   // id человека в карточке → как её перерисовать (см. makeMultiHeadV2El ниже)
  const isQueue = s => /^оч\./.test(s);
  const PLATE_Q = 76, PLATE_S = 150, PLATE_GAP = 4;   // ширина плашки очереди / соцобъекта, зазор
  function jk(name, dev, kids, dbId) {
    const q = kids.reduce((n, k) => n + k.plates.filter(isQueue).length, 0), soc = kids.reduce((n, k) => n + k.plates.filter(x => !isQueue(x)).length, 0);
    const count = [q && `${q} ${plural(q, 'очередь', 'очереди', 'очередей')}`, soc && `${soc} ${plural(soc, 'соцобъект', 'соцобъекта', 'соцобъектов')}`].filter(Boolean).join(' · ');
    const node = obj(name, '', '', kids, `${name}. Застройщик — ${dev}. Рыбные данные для прототипа.`);
    Object.assign(node, { vacant: 'empty', name: '', fullName: '', jk: { dev, count, id: dbId } });
    META.set(node.id, { kind: 'jk', dev, count, jk: dbId });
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
      return jk(J.name, J.dev, kids, jid);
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
      obj('ЖК «Невский берег»', 'Данилова Е.С.', 'Руководитель проекта'),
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
    const wrap = el.querySelector('.card-v2-multi__dept-wrap'), dept = wrap && wrap.querySelector('.card-v2-multi__dept');
    if (m.kind === 'jk') {
      el.classList.add('obj-jk');
      if (dept) dept.insertAdjacentHTML('beforeend', `<span class="obj-jk__sub">${m.dev}${m.count ? '<br>' + m.count : ''}</span>`);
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
  // три вида деревьев объектов — три страницы: «Текущая» (основной сайт), «Мульт» (frost.html), «Цифра» (digital.html).
  // Вид выбирают кнопками в шапке дерева (version-switch.js) и браузер его помнит; по умолчанию — «Цифра».
  const HERE = location.pathname.split('/').pop() || 'index.html';
  const STYLE_PAGES = ['index.html', 'frost.html', 'digital.html'];
  let stylePage = 'digital.html';
  try { stylePage = localStorage.getItem('setl-objects-style') || stylePage; } catch (e) { /* приватное окно — «Цифра» */ }
  if (!STYLE_PAGES.includes(stylePage)) stylePage = 'digital.html';
  if (HERE === 'index.html') document.documentElement.classList.add('obj-grey');   // «Текущая» — стили в objects.css
  // высота карточки объекта (objects.css): «Текущая» — 129 (как в макете), «Мульт» и «Цифра» — 128; по ней сайт ставит ряды
  window.OBJ_CARD_H = HERE === 'index.html' ? 129 : 128;
  document.documentElement.style.setProperty('--obj-card-h', window.OBJ_CARD_H + 'px');
  function openDirection(d, objectName) {
    if (HERE !== stylePage) {   // дерево открываем на странице выбранного вида
      location.href = stylePage + (objectName ? '?obj=' + encodeURIComponent(objectName) : '')
        + '#tree/' + CO + '/' + d.id + '/' + encodeURIComponent(d.name);
      return;
    }
    openTree(CO, d.id, d.name);
    if (!objectName) return;
    setTimeout(() => focusObject(objectName), 250);   // после отрисовки и «одевания» карточек
  }
  function focusObject(name) {
    const plate = [...document.querySelectorAll('#canvas-inner .card-v2-multi__dept')].find(p => (p.querySelector('.card-v2-multi__dept-text') || p).textContent.trim() === name);
    if (!plate) return;
    const node = plate.closest('.tree-node'), wrap = document.getElementById('canvas-wrapper').getBoundingClientRect();
    canvas.scale = 1;
    canvas.x = wrap.width / 2 - (node.offsetLeft + node.offsetWidth / 2);
    canvas.y = wrap.height / 2 - (node.offsetTop + node.offsetHeight / 2);
    applyTransform();
    plate.classList.remove('obj-found'); void plate.offsetWidth; plate.classList.add('obj-found');
  }

  /* ---------- Версии раздела на выбор: список в боковой заглушке ---------- */
  // версии отличаются только разделом «Объекты строительства»; выбор помним в браузере (на всех страницах сайта)
  const VARIANTS = [
    { id: '1', name: 'Версия 1', hint: 'Карточки дирекций' },
    { id: '2', name: 'Версия 2', hint: 'Город' },
    { id: '3', name: 'Версия 3', hint: 'Город с вывеской' },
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
    if (variant === '2') mountCity(panel); else if (variant === '3') mountTown(panel); else mountCards(panel);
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
    let x = 0, prev = 0, out = '', i = 0;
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
      prev = h; x += w; i++;
    }
    return out;
  }

  /* ---------- Версия 3: подробный город, «Объекты строительства» — вывеской на крыше, как у ЖК ----------
     Слои: дальние дома (серый силуэт) → ближние белые дома с окнами, стройка с краном, деревья →
     в центре главный дом с буквами на крыше. Наведение: зажигаются окна, вывеска светится, груз на кране качается.
     Ширина с запасом (slice) — на узких экранах край города обрезается, центр с вывеской всегда на месте. */
  const TW = 2400, TH = 300, GROUND = 292, HERO_W = 320, HERO_H = 176;
  function mountTown(panel) {
    panel.className = 'obj-panel obj-panel--town';
    panel.innerHTML = `
      <button class="obj-town" type="button" aria-label="Объекты строительства">
        <svg class="obj-town__svg" viewBox="0 0 ${TW} ${TH}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${town()}</svg>
        <span class="obj-sign" style="bottom:${TH - (GROUND - HERO_H)}px">
          <span class="obj-sign__text">Объекты строительства</span><span class="obj-sign__frame"></span>
        </span>
      </button>`;
    panel.querySelector('.obj-town').addEventListener('click', openObjectsPage);
  }
  function town() {
    let seed = 23;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const R = (x, y, w, h, cls, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}"${cls ? ` class="${cls}"` : ''}${extra}/>`;
    let win = 0;
    // окна сеткой; каждое — со своей задержкой, чтобы при наведении загорались вразнобой
    const windows = (x, y, w, h, cols, rows, ww = 7, wh = 9) => {
      let o = '';
      const gx = (w - cols * ww) / (cols + 1), gy = (h - rows * wh) / (rows + 1);
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const lit = rnd() < .45 ? ' obj-town__win--lit' : '';
        o += `<rect class="obj-town__win${lit}" style="--d:${(rnd() * .6).toFixed(2)}s" x="${(x + gx + c * (ww + gx)).toFixed(1)}" y="${(y + gy + r * (wh + gy)).toFixed(1)}" width="${ww}" height="${wh}" rx="1.5"/>`;
        win++;
      }
      return o;
    };
    // дом: белый фасад, боковая грань чуть темнее (объём), окна, у части — ступенчатая крыша или балконы
    const building = (x, w, h, kind) => {
      const y = GROUND - h;
      let o = R(x, y, w, h + 4, 'obj-town__wall', ' rx="2"') + R(x + w - 8, y, 8, h + 4, 'obj-town__side');
      if (kind === 'tower') {
        const cw = Math.round(w * .55);
        o += R(x + (w - cw) / 2, y - 18, cw, 20, 'obj-town__wall', ' rx="2"') + R(x + w / 2 - 1.5, y - 40, 3, 24, 'obj-town__mast');
        o += windows(x + 4, y + 8, w - 16, h - 20, Math.max(2, Math.round((w - 16) / 16)), Math.round((h - 20) / 17));
      } else if (kind === 'block') {
        o += windows(x + 4, y + 10, w - 16, h - 24, Math.max(3, Math.round((w - 16) / 17)), Math.round((h - 24) / 18));
        for (let yy = y + 26; yy < GROUND - 16; yy += 36) o += R(x + 6, yy, w - 20, 2, 'obj-town__line');   // балконы
      } else if (kind === 'house') {
        o = `<path class="obj-town__wall" d="M${x} ${GROUND + 4}V${y + 14}L${x + w / 2} ${y - 8}L${x + w} ${y + 14}V${GROUND + 4}Z"/>`
          + `<path class="obj-town__roof" d="M${x - 4} ${y + 16}L${x + w / 2} ${y - 10}L${x + w + 4} ${y + 16}" fill="none"/>`
          + windows(x + 2, y + 18, w - 4, h - 26, 2, Math.max(1, Math.round((h - 26) / 20)));
      }
      return o;
    };
    // стройка: каркас перекрытий и колонн, верхние этажи без стен, рядом башенный кран
    const site = (x, w, h) => {
      const y = GROUND - h, floors = Math.round(h / 22);
      let o = '';
      const done = Math.round(floors * .55);
      o += R(x, GROUND - done * 22, w, done * 22 + 4, 'obj-town__wall');
      o += windows(x + 2, GROUND - done * 22 + 4, w - 4, done * 22 - 8, Math.round(w / 18), done);
      for (let f = done; f <= floors; f++) o += R(x - 2, GROUND - f * 22, w + 4, 3, 'obj-town__slab');
      for (let c = 0; c <= 4; c++) o += R(x + c * (w - 3) / 4, y, 3, GROUND - done * 22 - y, 'obj-town__slab');
      // кран: мачта, стрела, противовес, трос с грузом
      const mx = x + w + 26, top = y - 70;
      o += `<g class="obj-town__crane">` + R(mx, top, 6, GROUND - top, 'obj-town__mast')
        + `<path class="obj-town__lattice" d="${Array.from({ length: Math.floor((GROUND - top) / 12) }, (_, i) => `M${mx} ${top + i * 12}L${mx + 6} ${top + i * 12 + 12}`).join('')}"/>`
        // стрела — влево, над строящимся домом; противовес — справа
        + R(mx - 140, top - 4, 206, 5, 'obj-town__mast') + R(mx + 42, top + 1, 22, 12, 'obj-town__weight')
        + `<path class="obj-town__lattice" d="M${mx + 3} ${top - 22}L${mx - 136} ${top - 3}M${mx + 3} ${top - 22}L${mx + 62} ${top - 3}"/>`
        + R(mx, top - 24, 6, 22, 'obj-town__mast')
        + `<g class="obj-town__hook"><path class="obj-town__cable" d="M${mx - 96} ${top + 1}V${top + 50}"/>` + R(mx - 106, top + 50, 20, 12, 'obj-town__load') + `</g></g>`;
      return o;
    };
    const tree = (x) => {
      const r = 9 + rnd() * 7;
      return `<g class="obj-town__tree">${R(x - 1.5, GROUND - r, 3, r + 4, 'obj-town__trunk')}<circle cx="${x}" cy="${GROUND - r - r * .7}" r="${r}"/><circle cx="${x - r * .6}" cy="${GROUND - r * .9}" r="${r * .7}"/><circle cx="${x + r * .6}" cy="${GROUND - r * .85}" r="${r * .75}"/></g>`;
    };

    // дальний план — серый силуэт без деталей
    let far = '', x = 0;
    while (x < TW) { const w = 26 + rnd() * 54, h = 80 + rnd() * 140; far += R(x.toFixed(0), (GROUND - h).toFixed(0), (w + 1).toFixed(0), (h + 4).toFixed(0), 'obj-town__far', ' rx="2"'); x += w; }

    // ближний план — по обе стороны от главного дома
    const cx = TW / 2, heroL = cx - HERO_W / 2, heroR = cx + HERO_W / 2;
    let near = '', trees = '';
    const fill = (from, to, dir) => {
      let pos = from, i = 0;
      while (dir > 0 ? pos < to : pos > to) {
        const pick = rnd(), siteHere = dir > 0 && i === 1;   // одна стройка — вторым домом справа от центра, чтобы кран целиком был в кадре
        const kind = siteHere ? 'site' : pick < .32 ? 'tower' : pick < .72 ? 'block' : 'house';
        const w = kind === 'tower' ? 60 + rnd() * 30 : kind === 'block' ? 110 + rnd() * 60 : kind === 'house' ? 46 + rnd() * 18 : 100;
        const h = kind === 'tower' ? 160 + rnd() * 60 : kind === 'block' ? 100 + rnd() * 60 : kind === 'house' ? 56 + rnd() * 18 : 160;
        const gap = 10 + rnd() * 28, span = w + (kind === 'site' ? 170 : 0);
        const bx = dir > 0 ? pos + gap : pos - gap - span;
        near += kind === 'site' ? site(bx, w, h) : building(bx, w, h, kind);
        if (rnd() < .7) trees += tree(dir > 0 ? bx + span + gap / 2 + 4 : bx - gap / 2 - 4);
        pos = dir > 0 ? bx + span : bx; i++;
      }
    };
    fill(heroR + 10, TW + 40, 1);
    fill(heroL - 10, -40, -1);

    // главный дом — под вывеской: шире, с козырьком входа
    const hy = GROUND - HERO_H;
    let hero = R(heroL, hy, HERO_W, HERO_H + 4, 'obj-town__wall obj-town__hero', ' rx="3"') + R(heroR - 10, hy, 10, HERO_H + 4, 'obj-town__side')
      + windows(heroL + 6, hy + 12, HERO_W - 22, HERO_H - 52, 12, 6, 8, 10)
      + R(cx - 34, GROUND - 30, 68, 34, 'obj-town__door', ' rx="3"') + R(cx - 48, GROUND - 36, 96, 6, 'obj-town__canopy', ' rx="3"');

    return `<g>${far}</g><g>${near}</g>${hero}<g>${trees}</g>${tree(heroL - 22)}${tree(heroR + 24)}`
      + R(0, GROUND, TW, TH - GROUND, 'obj-town__ground');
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
      <div class="obj-page"></div>`;
    document.getElementById('view-landing').after(v);
    v.querySelector('.tv-back').addEventListener('click', () => { goTo('landing'); renderLanding(); });
  }
  // содержимое страницы — по выбранной версии: 1–2 — карточки дирекций, 3 — дирекции заголовками, объекты — фото
  function fillPage() {
    const body = document.querySelector('#view-objects .obj-page');
    if (variant === '3') { body.className = 'obj-page obj-page--photos'; fillPhotos(body); }
    else { body.className = 'obj-page'; body.innerHTML = '<div class="obj-grid"></div>'; fillCards(body.querySelector('.obj-grid')); }
  }
  /* Версия 3: по дирекции — заголовок (ведёт в её дерево) и ряд карточек объектов с рендером.
     Карточка — верх карточки объекта из кита Практис: фото 220 со скруглением 12, затемнение, внизу
     название (до 2 строк) и ответственный; наведение — фото чуть увеличивается. Рендер — пример
     (один на всех, разный кадр); у части объектов рендера «нет» — заглушка кита со стройкой */
  const NO_RENDER = /паркинг|склад|бизнес-центр/i;
  function fillPhotos(body) {
    let k = 0;
    body.innerHTML = DIRS.map(d => `
      <section class="obj-dir">
        <button class="obj-dir__head" type="button" data-dir="${d.id}">
          <span class="obj-dir__title">${d.name}</span>
          <svg class="obj-dir__arrow" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5.5 15.5 10 11 14.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span class="obj-dir__lead"><span class="obj-ava">${initials(d.head.name)}</span>${d.head.name}</span>
        </button>
        <div class="obj-photos">${d.objects.map(o => {
          const name = o.dept.name, none = NO_RENDER.test(name), i = k++;
          // один рендер на всех — разный кадр: сдвиг по ширине и зеркало через одну карточку
          const style = none ? '' : ` style="object-position:${[50, 15, 85, 30, 70][i % 5]}% 60%;${i % 2 ? 'transform-origin:center;--flip:-1' : ''}"`;
          return `<button class="obj-photo${none ? ' obj-photo--none' : ''}" type="button" data-dir="${d.id}" data-name="${name.replace(/"/g, '&quot;')}">
            <img class="obj-photo__img" src="Photos/objects/${none ? 'placeholder.webp' : 'render-01.jpg'}" alt="" loading="lazy"${style}>
            <span class="obj-photo__shade"></span>
            <span class="obj-photo__titles"><span class="obj-photo__name">${name}</span><span class="obj-photo__sub">${o.jk ? o.jk.dev : `${o.name} · ${o.role.toLowerCase()}`}</span></span>
          </button>`;
        }).join('')}</div>
      </section>`).join('');
    const byId = id => DIRS.find(d => d.id === id);
    body.querySelectorAll('.obj-dir__head').forEach(b => b.addEventListener('click', () => openDirection(byId(b.dataset.dir))));
    body.querySelectorAll('.obj-photo').forEach(b => b.addEventListener('click', () => openDirection(byId(b.dataset.dir), b.dataset.name)));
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
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  // пришли с основного сайта по клику на объект (?obj=…) — когда дерево откроется, ставим объект в центр
  const want = new URLSearchParams(location.search).get('obj');
  // для модалок объектов (objects-modals.js): переход к объекту другой дирекции и к странице объектов
  window.OBJ_UI = { openDirection: (dirId, name) => { const d = DIRS.find(x => x.id === dirId); if (d) openDirection(d, name); }, openObjectsPage, DIRS };
  // после фокуса ?obj= из адреса убираем — иначе он «прилипал» к следующим деревьям и к перезагрузке
  if (want) window.addEventListener('load', () => setTimeout(() => { focusObject(want); history.replaceState(null, '', location.pathname + location.hash); }, 400));
})();
