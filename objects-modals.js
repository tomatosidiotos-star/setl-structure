/* ====================================================================
   «Объекты строительства» — модалки очереди, ЖК и сотрудника (дирекция №1, рыбная база objects-db.js).
   Открываются в окне модалок сайта (#v2-modal) и собраны из его же деталей: строка человека, разделы,
   «Место в структуре», шапка сотрудника и контакты. Порядок блоков — как у карточек оргструктуры:
   Сверху — главные (встреча 15.12), ниже команда, служебное — в конце:
   — очередь: наименование и штаб → руководитель(и) проекта → руководитель подготовки проекта →
     начальник строительства (ДГП) → команда (без главных) → адм. помощники дирекции → место в структуре;
   — ЖК: наименование, застройщик и штаб → ответственный за ЖК (нет — «Не назначен») → очереди и соцобъекты
     плитками → команда всех очередей без повторов и без ответственного (разные должности на разных очередях —
     несколько строк в одной карточке) → адм. помощники дирекции → место в структуре.
     Руководителя дирекции в карточке ЖК нет отдельным разделом — он в «Месте в структуре».
     Списка всех РП/РПП/ДГП очередей в ЖК нет (встреча 09.12): это ответственные очередей, а не ЖК;
   — штаб строительства: тихой строкой под наименованием, без заголовка и рамки (встреча 15.12); координаты ЖК (из 1С), у очереди — те же. Кнопка «Открыть в Яндекс Картах» + стрелка
     с выбором карт (Яндекс, 2ГИС, Google, Apple — только на устройствах Apple), «Открыть на телефоне» (QR-код
     с той же ссылкой, что на основной кнопке: geo: камера Android не открывает — ищет в Google) и «Копировать координаты».
     Выбранные карты запоминаются и становятся основной кнопкой;
   — команда (письмо 11.12, список заказчика 15.12): направления на языке строителей («Служба заказчика»,
     «Строительный контроль и технадзор», «Генеральный подряд»…), каждое раскрывается по клику;
     в строке человека — должность и его подразделение.
     В команде и офисные (финансы, юристы). Незанятая должность штатки — «Не назначен» в своей группе.
   — адм. помощники на объектах = адм. помощники дирекции (письмо 11.12): одни и те же на всех её объектах;
   — сотрудник: сначала обычная карточка (шапка → руководитель → контакты → персональный ассистент →
     подразделения → управленческая структура), в самом низу — «Закрепление за объектами»: все объекты
     человека в любых дирекциях, внутри ЖК — по очередям (очередь — роли на ней). Очереди везде по номерам.
   Клики в дереве: плашка очереди → очередь, плашка ЖК → ЖК, человек → сотрудник.
==================================================================== */
(function () {
  const DB = window.OBJ_DB;
  if (!DB) return;
  const P = id => DB.people[id], Q = id => DB.queues[id], J = id => DB.jks[id];
  const DIR = { id: 'obj-d1', name: 'Дирекция по строительству №1', ...DB.dirs['obj-d1'] };
  const esc = s => escHtml(String(s ?? ''));
  const H1 = DB.dirs['obj-d1'];
  const ROLE = { rp: 'Руководитель проекта', rpp: 'Руководитель подготовки проекта', dgp: 'Начальник строительства (ДГП)' };

  /* ---------- детали ---------- */
  const section = (title, body) => body ? `<div class="vm-section"><div class="vm-section-title">${esc(title)}</div>${body}</div>` : '';
  // строка человека: ФИО, должность (· подразделение, если не из этой дирекции), доп. строки
  function personRow(pid, { lines = [], also = '' } = {}) {
    const p = P(pid);
    if (!p) return '';
    const dept = p.dept && p.dept !== DIR.name ? ` • ${esc(p.dept)}` : '';
    const roleLines = lines.length ? lines.map(l => `<div class="vm-row-role">${l}</div>`).join('') : `<div class="vm-row-role">${esc(p.position)}${dept}</div>`;
    return `<div class="vm-row" data-obj-pid="${p.id}">
      ${vmAvaHtml(p.name, p.photo)}
      <div class="vm-row-info"><div class="vm-row-name">${esc(p.fullName)}</div>${roleLines}${also}</div></div>`;
  }
  // незанятая должность: серый кружок, «Не назначен», ниже — должность
  const vacantRow = (lines) => `<div class="vm-row obj-m-vacant"><div class="vm-ava obj-m-vacant__ava"></div>
    <div class="vm-row-info"><div class="vm-row-name">Не назначен</div>${lines.map(l => `<div class="vm-row-role obj-m-line">${l}</div>`).join('')}</div></div>`;
  // порядок в списках: очереди по номеру, соцобъекты — после
  const qOrder = (a, b) => { const x = Q(a), y = Q(b), n = s => parseInt((s.match(/\d+/) || [0])[0], 10);
    return (x.social - y.social) || (x.social ? 0 : n(x.short) - n(y.short)); };
  // список очередей ссылками; длинный — первые 4 и «ещё N» (раскрывается по клику)
  function qLinks(qids, max = 4) {
    // одинаковые короткие имена (два «ДОО на 220 мест») — с уточнением из скобок полного наименования
    const nm = id => { const q = Q(id), m = q.full.match(/\(([^)]+)\)$/);
      return qids.filter(x => Q(x).short === q.short).length > 1 && m ? `${q.short}, ${m[1]}` : q.short; };
    const a = [...qids].sort(qOrder).map(id => `<span class="vm-row-also-link" data-q="${id}">${esc(nm(id))}</span>`);
    if (a.length <= max + 1) return a.join(', ');
    return a.slice(0, max).join(', ') + `<span class="obj-m-more" hidden>, ${a.slice(max).join(', ')}</span> <span class="obj-m-more-btn">и ещё ${a.length - max}</span>`;
  }
  // строка объекта (ЖК, очередь, подразделение): иконка подразделения, название, подпись
  const objRow = (attrs, name, lines = []) => `<div class="vm-row vm-row--dept" ${attrs}><div class="vm-ava-dept">${SVG_DEPT}</div>
    <div class="vm-row-info"><div class="vm-row-name">${esc(name)}</div>${[].concat(lines).filter(Boolean).map(l => `<div class="vm-row-role obj-m-line">${l}</div>`).join('')}</div></div>`;
  // «Место в структуре» — как у сайта: шаги сверху вниз, текущий — красная точка
  function wizard(steps) {
    return `<div class="vm-wizard">${steps.map((st, i) => {
      const last = i === steps.length - 1;
      return `<div class="vm-wz-step"><div class="vm-wz-track"><div class="vm-wz-dot${last ? ' active' : ''}"></div>${last ? '' : '<div class="vm-wz-line"></div>'}</div>
        <div class="vm-wz-text"><div class="vm-wz-label${last ? ' wz-current' : st.attrs ? '' : ' obj-m-plain'}"${st.attrs ? ' ' + st.attrs : ''}>${esc(st.label)}</div>
        ${st.sub ? `<div class="${last ? 'vm-wz-role' : 'vm-wz-sub'}">${esc(st.sub)}</div>` : ''}</div></div>`;
    }).join('')}</div>`;
  }
  // команда рабочими группами — тем же аккордеоном, что «Список юридических лиц» (классы сайта le-acc):
  // строка «Группа  N» с шевроном раскрывает людей группы. items: [{ unit, order, html }]
  const unitOf = pid => P(pid).unit || P(pid).dept;
  const groupOf = unit => (DB.GROUPS.find(g => g.units.includes(unit)) || { name: 'Другие' }).name;
  const ICON_CHEV_S = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M3 5L7 9.5L11 5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';   // шеврон списка юрлиц
  function teamGroups(items) {
    const by = new Map(DB.GROUPS.map(g => [g.name, []]));
    items.forEach(it => { const g = groupOf(it.unit); if (!by.has(g)) by.set(g, []); by.get(g).push(it); });
    const groups = [...by].filter(([, a]) => a.length).map(([name, a]) => `<div class="le-acc obj-grp">
      <button class="le-acc__row" type="button" aria-expanded="false">
        <span class="le-acc__name">${esc(name)} <span class="obj-grp__n">${a.length}</span></span>
        <span class="le-acc__chev">${ICON_CHEV_S}</span></button>
      <div class="le-acc__body"><div class="le-acc__inner"><div class="obj-grp__body">${a.sort((x, y) => x.order - y.order).map(x => x.html).join('')}</div></div></div></div>`).join('');
    return groups ? `<div class="le-acc-list">${groups}</div>` : '';
  }
  const staffOrder = pos => { const i = DB.STAFF.indexOf(pos); return i < 0 ? DB.STAFF.length : i; };
  const vacantUnit = pos => DB.STAFF_UNIT[pos] || DIR.name;
  // адм. помощники дирекции — в модалках очереди и ЖК одни и те же
  const helpersSection = () => section(H1.assistants.length > 1 ? 'Адм. помощники' : 'Адм. помощник', H1.assistants.map(pid => personRow(pid)).join(''));
  const title = (t, sub, extra = '') => `<div class="obj-m-head"><div class="obj-m-title">${esc(t)}</div>${sub ? `<div class="obj-m-sub">${esc(sub)}</div>` : ''}${extra}</div>`;
  // штаб строительства: координаты, основная кнопка — последние выбранные карты, в меню — остальные и копирование
  const MAPS = [
    { id: 'yandex', menu: 'Яндекс Карты', btn: 'Открыть в Яндекс Картах', url: (la, lo) => `https://yandex.ru/maps/?pt=${lo},${la}&z=17&l=map` },
    { id: '2gis', menu: '2ГИС', btn: 'Открыть в 2ГИС', url: (la, lo) => `https://2gis.ru/geo/${lo},${la}?m=${lo},${la}/17` },
    { id: 'google', menu: 'Google Карты', btn: 'Открыть в Google Картах', url: (la, lo) => `https://www.google.com/maps/search/?api=1&query=${la},${lo}` },
    { id: 'apple', menu: 'Apple Карты', btn: 'Открыть в Apple Картах', url: (la, lo) => `https://maps.apple.com/?ll=${la},${lo}&q=${encodeURIComponent('Штаб строительства')}`, apple: true },
  ].filter(m => !m.apple || /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent));
  const MAP_KEY = 'setl-map-app';
  const mapApp = () => { let id; try { id = localStorage.getItem(MAP_KEY); } catch (e) { /* без хранилища — Яндекс */ }
    return MAPS.find(m => m.id === id) || MAPS[0]; };
  const ICON_PIN = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="#7c7c7c" stroke-width="1.2"><path d="M7 13s4.5-4.1 4.5-7.5a4.5 4.5 0 0 0-9 0C2.5 8.9 7 13 7 13z"/><circle cx="7" cy="5.5" r="1.6"/></svg>';
  // QR-код как SVG (генератор qrcodegen.js, глобальный QRGEN); поле — 2 модуля
  function qrSvg(text) {
    const q = QRGEN.QrCode.encodeText(text, QRGEN.Ecc.MEDIUM), n = q.size, pad = 2;
    let d = '';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.getModule(x, y)) d += `M${x + pad} ${y + pad}h1v1h-1z`;
    return `<svg viewBox="0 0 ${n + pad * 2} ${n + pad * 2}" shape-rendering="crispEdges" role="img" aria-label="QR-код с координатами штаба"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#141414"/></svg>`;
  }
  const ICON_BACK_S = '<svg width="14" height="14" viewBox="0 0 14 14" fill="none"><path d="M9 3L4.5 7L9 11" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  // QR — обычная https-ссылка выбранных карт: ссылку geo: камера Android (Google Lens) не открывает,
  // а ищет как текст в Google. Есть приложение карт — откроется оно, нет — браузер
  const qrCap = m => `Наведите камеру телефона — откроется ${m.btn.replace(/^Открыть /, '')}`;
  // штаб — тихой строкой в шапке объекта: значок, координаты, кнопка карт
  function hqLine(j) {
    if (!j.hq) return '';
    const [la, lo] = j.hq, txt = `${la.toFixed(5)}, ${lo.toFixed(5)}`, cur = mapApp();
    const item = m => `<a class="obj-hq__item" role="menuitem" tabindex="-1" href="${m.url(la, lo)}" target="_blank" rel="noopener" data-map="${m.id}">${esc(m.menu)}</a>`;
    return `<div class="obj-m-hq"><div class="vm-contact-row obj-hq">
      <div class="vm-contact-label obj-hq__pin" title="Штаб строительства">${ICON_PIN}</div><div class="vm-contact-val">${txt}</div>
      <div class="obj-hq__split" data-la="${la}" data-lo="${lo}">
        <a class="obj-hq__main" href="${cur.url(la, lo)}" target="_blank" rel="noopener" data-map="${cur.id}">${esc(cur.btn)}</a>
        <button type="button" class="obj-hq__more" aria-haspopup="menu" aria-expanded="false" aria-label="Выбрать карты"><span class="obj-hq__chev">${ICON_CHEV_S}</span></button>
        <div class="obj-hq__menu" role="menu" hidden>${MAPS.map(item).join('')}<div class="obj-hq__sep"></div>
          ${window.QRGEN ? `<button type="button" class="obj-hq__item" role="menuitem" tabindex="-1" data-hq-qr>Открыть на телефоне</button>` : ''}
          <button type="button" class="obj-hq__item" role="menuitem" tabindex="-1" data-hq-copy="${txt}">Копировать координаты</button></div>
        ${window.QRGEN ? `<div class="obj-hq__menu obj-hq__qr" hidden>
          <button type="button" class="obj-hq__back">${ICON_BACK_S}Открыть на телефоне</button>
          <div class="obj-hq__qr-img">${qrSvg(cur.url(la, lo))}</div>
          <div class="obj-hq__qr-cap">${qrCap(cur)}</div></div>` : ''}
      </div></div></div>`;
  }
  const rpNames = q => q.rp.length ? q.rp.map(id => P(id).name).join(', ') : 'РП не назначен';
  const allQ = () => Object.values(DB.queues);

  // крошки: «Департамент строительства › Дирекция №1 › ЖК …»; свои типы — переходы ниже (bindCrumbs)
  const crumbDept = { label: H1.dept, type: 'obj-none' }, crumbDir = { label: DIR.name, type: 'obj-dir' };
  const crumbJk = id => ({ label: J(id).name, type: 'obj-jk', id });
  const crumbQ = id => ({ label: Q(id).short, type: 'obj-q', id });

  function show(heading, crumbs, current, html) {
    closePanel();
    document.getElementById('vm-title').textContent = heading;
    renderV2Breadcrumbs(crumbs, { label: current });
    const inner = document.getElementById('vm-inner');
    inner.innerHTML = html;
    bindCrumbs(crumbs);
    bind(inner, [...crumbs, current && { label: current.label || current, type: current.type, id: current.id }].filter(Boolean));
    document.getElementById('v2-modal').classList.add('open');
    inner.parentElement.scrollTop = 0;
  }

  /* ---------- Очередь (объект строительства) ---------- */
  function openQueue(qid) {
    const q = Q(qid), j = J(q.jk);
    // «Также ведёт»: другие очереди этого же РП в дирекции
    const others = pid => allQ().filter(x => x.id !== qid && x.rp.includes(pid)).map(x => x.id);
    const rpBody = q.rp.length ? q.rp.map(pid => {
      const o = others(pid);
      return personRow(pid, { also: o.length ? `<div class="vm-row-also">Также ведёт: ${qLinks(o)}</div>` : '' });
    }).join('') : vacantRow(['Руководитель проекта строительства']);
    let html = title(q.full, '', hqLine(j));
    html += section(q.rp.length > 1 ? 'Руководители проекта' : 'Руководитель проекта', rpBody);
    html += section('Руководитель подготовки проекта', q.rpp ? personRow(q.rpp) : vacantRow(['Руководитель подготовки проекта']));
    html += section(ROLE.dgp, q.dgp ? personRow(q.dgp) : vacantRow([ROLE.dgp]));
    // главные наверху не повторяются в команде
    const main = new Set([...q.rp, q.rpp, q.dgp].filter(Boolean));
    html += section('Команда', teamGroups(q.team.filter(t => !t.pid || !main.has(t.pid)).map(t => t.pid
      ? { unit: unitOf(t.pid), order: staffOrder(t.position), html: personRow(t.pid, { lines: [esc(t.position), esc(unitOf(t.pid))] }) }
      : { unit: vacantUnit(t.position), order: staffOrder(t.position) + .5, html: vacantRow([esc(t.position), esc(vacantUnit(t.position))]) })));
    html += helpersSection();
    html += section('Место в структуре', wizard([
      { label: DIR.name, sub: P(H1.head).fullName, attrs: 'data-dir' },
      { label: j.name, sub: j.dev, attrs: `data-jk="${j.id}"` },
      { label: q.short, sub: q.rp.length ? 'РП: ' + rpNames(q) : 'РП не назначен' },
    ]));
    show('Объект строительства', [crumbDept, crumbDir, crumbJk(j.id)], { label: q.short, type: 'obj-q', id: qid }, html);
  }

  /* ---------- ЖК ---------- */
  function openJk(jid) {
    const j = J(jid), qs = [...j.queues].sort(qOrder).map(Q);   // очереди по номерам, соцобъекты после
    let html = title(j.name, [j.dev, j.address].filter(Boolean).join(' · '), hqLine(j));
    // главный — сверху; нет — серый кружок «Не назначен», как в оргструктуре (карточка не прыгает)
    html += section('Ответственный за ЖК', j.head ? personRow(j.head) : vacantRow(['Ответственный за ЖК']));
    // очереди и соцобъекты — плитками в несколько рядов, как кнопки; под номером — РП (подробности внутри очереди)
    // одинаковые короткие имена (два «ДОО на 220 мест») различаем по уточнению в скобках из полного наименования
    const label = q => qs.filter(x => x.short === q.short).length > 1 && /\(([^)]+)\)$/.test(q.full) ? `${q.short}, ${q.full.match(/\(([^)]+)\)$/)[1]}` : q.short;
    const surname = id => P(id).name.split(' ')[0];
    const tile = q => `<button type="button" class="obj-qtile" data-q="${q.id}"><span class="obj-qtile__name">${esc(label(q))}</span>
      <span class="obj-qtile__sub">${q.rp.length ? esc(q.rp.map(surname).join(', ')) : 'без РП'}</span></button>`;
    const tiles = (cap, list, mod = '') => list.length ? `${cap ? `<div class="obj-qtiles__cap">${cap}</div>` : ''}<div class="obj-qtiles${mod}">${list.map(tile).join('')}</div>` : '';
    const ord = qs.filter(q => !q.social), soc = qs.filter(q => q.social);
    html += section(soc.length ? 'Очереди и соцобъекты' : 'Очереди', qs.length
      ? tiles(soc.length ? 'Очереди' : '', ord) + tiles('Соцобъекты', soc, ' obj-qtiles--wide')
      : '<div class="vm-no-manager">Очередей пока нет</div>');
    // команда всех очередей без повторов: человек — одна карточка; должность → на каких очередях
    const team = new Map(), vac = new Map();
    qs.forEach(q => q.team.forEach(t => {
      if (t.pid && t.pid === j.head) return;   // главный — наверху
      if (!t.pid) { if (!vac.has(t.position)) vac.set(t.position, []); vac.get(t.position).push(q.id); return; }
      if (!team.has(t.pid)) team.set(t.pid, new Map());
      const m = team.get(t.pid); if (!m.has(t.position)) m.set(t.position, []); m.get(t.position).push(q.id);
    }));
    const posLine = (pos, ids) => `${esc(pos)} — ${ids.length === qs.length ? 'все очереди' : qLinks(ids, 3)}`;
    // подразделение — последней строкой: у человека бывает несколько должностей по очередям
    const unitLine = u => esc(u);
    html += section('Команда', teamGroups([
      ...[...team].map(([pid, m]) => ({ unit: unitOf(pid), order: Math.min(...[...m.keys()].map(staffOrder)),
        html: personRow(pid, { lines: [...[...m].map(([pos, ids]) => posLine(pos, ids)), unitLine(unitOf(pid))] }) })),
      ...[...vac].map(([pos, ids]) => ({ unit: vacantUnit(pos), order: staffOrder(pos) + .5,
        html: vacantRow([posLine(pos, [...new Set(ids)]), unitLine(vacantUnit(pos))]) })),
    ]));
    html += helpersSection();
    html += section('Место в структуре', wizard([
      { label: DIR.name, sub: P(H1.head).fullName, attrs: 'data-dir' },
      { label: j.name, sub: j.dev },
    ]));
    show('Жилой комплекс', [crumbDept, crumbDir], { label: j.name, type: 'obj-jk', id: jid }, html);
  }

  /* ---------- Сотрудник ---------- */
  // закрепление за объектами (встреча 15.12): у руководителя дирекции и зама — сначала строка дирекции;
  // ЖК дирекции №1 — строка ЖК, под ней по строке на роль:
  // «Руководитель проекта — оч. 4, 5, 6…» (очереди по номерам, ссылками; длинный список — первые 6 и «ещё N»);
  // на всех очередях ЖК — «все очереди»; ответственный за ЖК — своей строкой. Объекты других дирекций —
  // той же строкой с подписью дирекции.
  function roleQueues(qids, all) {
    if (all) return 'все очереди';
    const list = [...qids].sort(qOrder).map(Q);
    let first = true;   // «оч. 4, 5, 6» — «оч.» только у первой очереди подряд
    const a = list.map(q => {
      const dup = list.filter(x => x.short === q.short).length > 1 && q.full.match(/\(([^)]+)\)$/);
      const t = q.social ? (dup ? `${q.short}, ${dup[1]}` : q.short) : first ? q.short : q.short.replace(/^оч\.\s*/, '');
      first = q.social ? true : false;
      return `<span class="vm-row-also-link" data-q="${q.id}">${esc(t)}</span>`;
    });
    const MAX = 6;
    if (a.length <= MAX + 1) return a.join(', ');
    return a.slice(0, MAX).join(', ') + `<span class="obj-m-more" hidden>, ${a.slice(MAX).join(', ')}</span> <span class="obj-m-more-btn">и ещё ${a.length - MAX}</span>`;
  }
  function assignRows(pid) {
    const rows = [];
    // руководитель дирекции и его зам отвечают за все её объекты — первой строкой дирекция, ЖК ссылками
    const dirRole = pid === H1.head ? 'Руководитель дирекции' : pid === H1.deputy ? 'Заместитель руководителя дирекции' : '';
    if (dirRole) rows.push(objRow(`data-else-dir="${DIR.id}"`, DIR.name, [esc(H1.dept),
      `<span class="obj-m-role">${dirRole}</span> — все объекты: ${H1.jks.map(id => `<span class="vm-row-also-link" data-jk="${id}">${esc(J(id).name)}</span>`).join(', ')}`]));
    H1.jks.forEach(jid => {
      const j = J(jid), qs = [...j.queues].sort(qOrder).map(Q), byRole = new Map();
      const add = (role, qid) => { if (!byRole.has(role)) byRole.set(role, []); if (!byRole.get(role).includes(qid)) byRole.get(role).push(qid); };
      qs.forEach(q => {
        if (q.rp.includes(pid)) add(ROLE.rp, q.id);
        if (q.rpp === pid) add(ROLE.rpp, q.id);
        if (q.dgp === pid) add(ROLE.dgp, q.id);
        q.team.filter(t => t.pid === pid).forEach(t => add(t.position, q.id));
      });
      const lines = [];
      if (j.head === pid) lines.push(`<span class="obj-m-role">Ответственный за ЖК</span>`);
      byRole.forEach((ids, role) => lines.push(`<span class="obj-m-role">${esc(role)}</span> — ${roleQueues(ids, qs.length > 1 && ids.length === qs.length)}`));
      if (!lines.length) return;
      rows.push(objRow(`data-jk="${jid}"`, j.name, [esc(DIR.name), ...lines]));
    });
    (DB.elsewhere[pid] || []).forEach(e => {
      const d = (window.OBJ_UI && window.OBJ_UI.DIRS || []).find(x => x.id === e.dir);
      rows.push(objRow(`data-else-dir="${e.dir}" data-else-obj="${esc(e.object)}"`, e.object, [d ? esc(d.name) : '', `<span class="obj-m-role">${esc(e.role)}</span>`]));
    });
    return rows.join('');
  }
  function openPerson(pid, crumbs) {
    const p = P(pid);
    if (!p) return;
    let html = `<div class="vm-hero">${vmHeroAvaHtml(p.fullName, p.photo)}<div class="vm-hero-info">
      <div class="vm-hero-name">${esc(p.fullName)}</div><div class="vm-hero-role">${esc(p.position)}</div></div></div>`;
    html += section('Руководитель', p.boss && P(p.boss) ? personRow(p.boss) : '');
    html += section('Контакты', `<div class="vm-contacts">
      ${p.phone ? `<div class="vm-contact-row"><div class="vm-contact-label">${SVG_PHONE} Телефон</div><div class="vm-contact-val">${esc(p.phone)}</div><button class="vm-contact-copy" data-copy="${esc(p.phone)}" title="Копировать">${SVG_COPY}</button></div>` : ''}
      ${p.email ? `<div class="vm-contact-row"><div class="vm-contact-label">${SVG_EMAIL} E-mail</div><div class="vm-contact-val">${esc(p.email)}</div><button class="vm-contact-copy" data-copy="${esc(p.email)}" title="Копировать">${SVG_COPY}</button></div>` : ''}</div>`);
    html += section('Персональный ассистент', p.assistant ? personRow(p.assistant) : '');

    // где работает (оргструктура): подразделение и то, что возглавляет — переход в структуру людей
    const depts = [...new Set([p.dept, ...(p.leads || [])])].filter(Boolean);
    const block = p.block || 'Строительный блок';
    html += section('Подразделения', depts.map(d => objRow(`data-org="${esc(d)}"`, d, `${(p.leads || []).includes(d) ? 'Руководитель' : esc(p.position)} · ${esc(block)}`)).join(''));
    // управленческая структура — его место в оргструктуре (рыба: блок → департамент → подразделение)
    const path = [{ label: 'Группа строительных компаний' }, { label: block }];
    if (!p.block && p.dept !== H1.dept) path.push({ label: H1.dept });
    path.push({ label: p.dept, sub: (p.leads || []).includes(p.dept) ? 'Руководитель' : '' });
    if (p.unit) path.push({ label: p.unit });
    path.push({ label: p.fullName, sub: p.position });
    html += section('Управленческая структура', wizard(path));
    html += section('Закрепление за объектами', assignRows(pid));
    show('Сотрудник', crumbs || [crumbDept, crumbDir], { label: p.fullName }, html);
  }

  /* ---------- переходы внутри модалок ---------- */
  function bind(inner, ctx) {
    inner.querySelectorAll('[data-obj-pid]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); openPerson(el.dataset.objPid, ctx); }));
    inner.querySelectorAll('[data-q]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); openQueue(el.dataset.q); }));
    inner.querySelectorAll('[data-jk]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); openJk(el.dataset.jk); }));
    inner.querySelectorAll('[data-dir]').forEach(el => el.addEventListener('click', e => { e.stopPropagation(); openPerson(H1.head, [crumbDept]); }));
    inner.querySelectorAll('[data-org]').forEach(el => el.addEventListener('click', () => {   // в упр. структуру: тестовый блок, где это подразделение
      closeV2Modal(); openTree('setlgroup', 'constructionFull', 'Тестовый блок');   // там живут люди базы объектов
    }));
    inner.querySelectorAll('[data-else-dir]').forEach(el => el.addEventListener('click', () => {
      closeV2Modal(); window.OBJ_UI && window.OBJ_UI.openDirection(el.dataset.elseDir, el.dataset.elseObj);
    }));
    inner.querySelectorAll('.obj-grp > .le-acc__row').forEach(b => b.addEventListener('click', e => {   // как у юрлиц
      e.stopPropagation(); b.setAttribute('aria-expanded', b.closest('.le-acc').classList.toggle('open'));
    }));
    inner.querySelectorAll('.obj-m-more-btn').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); b.previousElementSibling.hidden = false; b.remove();
    }));
    inner.querySelectorAll('.vm-contact-copy').forEach(b => b.addEventListener('click', e => {
      e.stopPropagation(); navigator.clipboard && navigator.clipboard.writeText(b.dataset.copy);
    }));
    inner.querySelectorAll('.obj-hq__split').forEach(bindHq);
  }
  // кнопка карт: стрелка открывает меню (Esc, клик мимо — закрыть; стрелки — по пунктам); выбор карт запоминается
  function bindHq(split) {
    const main = split.querySelector('.obj-hq__main'), more = split.querySelector('.obj-hq__more'), menu = split.querySelector('.obj-hq__menu');
    const items = [...menu.querySelectorAll('.obj-hq__item')], la = split.dataset.la, lo = split.dataset.lo;
    const qr = split.querySelector('.obj-hq__qr'), back = qr && qr.querySelector('.obj-hq__back');
    const outside = e => { if (!split.contains(e.target)) close(); };
    const isOpen = () => !menu.hidden || (qr && !qr.hidden);
    function open() { menu.hidden = false; more.setAttribute('aria-expanded', 'true'); items[0].focus(); document.addEventListener('click', outside, true); }
    function close(focus) { menu.hidden = true; if (qr) qr.hidden = true; more.setAttribute('aria-expanded', 'false'); document.removeEventListener('click', outside, true); if (focus) more.focus(); }
    more.addEventListener('click', e => { e.stopPropagation(); isOpen() ? close() : open(); });
    // QR: на месте меню, «‹ Открыть на телефоне» возвращает к списку; Esc — закрыть
    if (qr) {
      back.addEventListener('click', e => { e.stopPropagation(); qr.hidden = true; menu.hidden = false; menu.querySelector('[data-hq-qr]').focus(); });
      qr.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); } else if (e.key === 'Tab') close(); });
    }
    menu.addEventListener('keydown', e => {
      const i = items.indexOf(document.activeElement);
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(true); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); items[(i + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus(); }
      else if (e.key === 'Tab') close();
    });
    items.forEach(it => it.addEventListener('click', e => {
      e.stopPropagation();
      if ('hqQr' in it.dataset) {   // QR — с теми картами, что на основной кнопке
        const m = MAPS.find(x => x.id === main.dataset.map) || MAPS[0];
        qr.querySelector('.obj-hq__qr-img').innerHTML = qrSvg(m.url(la, lo));
        qr.querySelector('.obj-hq__qr-cap').textContent = qrCap(m);
        menu.hidden = true; qr.hidden = false; back.focus(); return;
      }
      if (it.dataset.hqCopy) {   // копирование: подтверждение в самом пункте, меню закрывается чуть позже
        e.preventDefault(); navigator.clipboard && navigator.clipboard.writeText(it.dataset.hqCopy);
        it.textContent = 'Скопировано'; it.classList.add('is-done');
        setTimeout(() => { close(true); it.textContent = 'Копировать координаты'; it.classList.remove('is-done'); }, 900);
        return;
      }
      const m = MAPS.find(x => x.id === it.dataset.map);   // ссылка открывается сама; основной кнопкой становятся эти карты
      try { localStorage.setItem(MAP_KEY, m.id); } catch (err) { /* без хранилища — не запоминаем */ }
      main.href = m.url(la, lo); main.dataset.map = m.id; main.textContent = m.btn;
      close();
    }));
    main.addEventListener('click', e => e.stopPropagation());
  }
  // крошки: сайт навешивает свои переходы (для своих типов ничего не делает) — добавляем наши
  function bindCrumbs(crumbs) {
    const go = i => { const c = crumbs[i]; if (!c) return;
      if (c.type === 'obj-dir') openPerson(H1.head, [crumbDept]);
      else if (c.type === 'obj-jk') openJk(c.id);
      else if (c.type === 'obj-q') openQueue(c.id); };
    document.querySelectorAll('#vm-breadcrumbs [data-crumb-idx]').forEach(n => {
      const c = crumbs[+n.dataset.crumbIdx];
      if (c && c.type === 'obj-none') n.classList.remove('clickable');
      n.addEventListener('click', () => go(+n.dataset.crumbIdx));
    });
  }

  /* ---------- клики в дереве дирекции №1 (раньше обработчиков сайта) ---------- */
  document.addEventListener('click', e => {
    const tree = e.target.closest('#view-tree.is-objects');
    if (!tree || state.blockId !== 'obj-d1' || e.target.closest('.v2-fold-btn, [class*="fold"]')) return;
    const plate = e.target.closest('.obj-plate[data-q]');
    const jkCard = e.target.closest('.card-v2-multi.obj-jk[data-jk]');
    const card = e.target.closest('.card-v2[data-obj-pid], .card-v2[data-v2-pid]');
    let act = null;
    const pid = card && (card.dataset.objPid || card.dataset.v2Pid);
    if (plate) act = () => openQueue(plate.dataset.q);
    else if (pid && P(pid)) act = () => openPerson(pid, [crumbDept, crumbDir]);   // человек — и в карточке ЖК (ответственный)
    else if (jkCard) act = () => openJk(jkCard.dataset.jk);   // плашка ЖК и «Не назначен»
    if (!act) return;
    e.stopPropagation(); e.preventDefault(); act();
  }, true);

  /* ---------- Одна рыба на обе структуры: люди базы объектов — и в «Тестовом блоке» упр. структуры ----------
     Дирекция №1 там возглавляется Мироновым, её команда — люди дирекции из базы; ДГП — Широков с замом;
     Корнилов — в команде дирекции по качеству. Так у них в карточке упр. структуры видно закрепление (п. 4). */
  const toTeam = pid => { const p = P(pid); return { id: p.id, name: p.name, fullName: p.fullName, role: p.position, photo: null, phone: p.phone, email: p.email, office: '' }; };
  const ORG_LINK = {
    [DIR.name]: { head: H1.head, team: Object.values(DB.people).filter(p => p.dept === DIR.name && p.id !== H1.head).map(p => p.id) },
    'Дирекция генерального подряда': { head: 'ob-shirokov', team: ['ob-osipov'] },
    'Дирекция по качеству': { addTeam: ['ob-kornilov'] },
  };
  (function linkOrg(tree) {
    if (!tree) return;
    const seen = new Set();
    (function walk(list) {
      (list || []).forEach(n => {
        const link = n.dept && ORG_LINK[n.dept.name], m = n.dept && n.dept.modal;
        if (link && m) {
          if (link.head) {
            const h = P(link.head);
            Object.assign(n, { name: h.name, fullName: h.fullName, role: h.position, phone: h.phone, email: h.email });
            if (m.managers[0]) Object.assign(m.managers[0], { name: h.name, fullName: h.fullName, role: h.position });
          }
          if (!seen.has(m)) {   // модалка у вложенной копии карточки — та же, команду меняем один раз
            seen.add(m);
            if (link.team) m.team = link.team.map(toTeam);
            if (link.addTeam) m.team = [...link.addTeam.map(toTeam), ...m.team];
          }
        }
        walk(n.nested); walk(n.children);
      });
    })(tree.persons);
  })(ORG_DATA.trees && ORG_DATA.trees.constructionFull);
  if (typeof buildGlobalSearchIndex === 'function') buildGlobalSearchIndex();   // поиск — уже с новыми людьми

  // человек базы объектов по карточке упр. структуры: по id или по ФИО
  const objPersonOf = p => p && (P(p.id) || Object.values(DB.people).find(x => x.fullName === p.fullName));

  // карточка сотрудника в упр. структуре: внизу «Закрепление за объектами», если оно есть (п. 4)
  const origBindPerson = bindV2PersonEvents;
  bindV2PersonEvents = function (p) {   // eslint-disable-line no-global-assign
    origBindPerson.apply(this, arguments);
    const op = objPersonOf(p), rows = op && assignRows(op.id);
    if (!rows) return;
    const box = document.createElement('div');
    box.innerHTML = section('Закрепление за объектами', rows);
    const sec = box.firstElementChild;
    document.getElementById('vm-inner').appendChild(sec);
    bind(sec, [crumbDept, crumbDir]);
  };

  /* ---------- Шапка дерева дирекции: «Список юридических лиц» и «Адм. помощники» ----------
     Юр. лица дирекции — застройщики её ЖК (РЫБА: директора, бухгалтеры, ИНН, телефоны выдуманные).
     Адм. помощники — помощники дирекции (письмо 11.12: на объектах те же, своих у ЖК нет); в упр. структуре
     у дирекции те же люди (assistants.js). */
  const LE_FISH = [['Сомов А.В.', 'Мартынова О.С.'], ['Лисицына Е.Н.', 'Кротова И.А.'], ['Грачёв П.Р.', 'Воробьёв Д.Е.']];
  const LEGAL = { [DIR.id]: [...new Set(DIR.jks.map(id => J(id).dev))].map((name, i) => ({
    name, director: (LE_FISH[i] || LE_FISH[0])[0], accountant: (LE_FISH[i] || LE_FISH[0])[1],
    inn: '78140001' + (20 + i), phone: `+7 (812) 000-30-${10 + i}` })) };
  // список юр. лиц сайта, но со списком дирекции: подменяем перечень на время отрисовки
  const origLegal = openLegalModal;
  openLegalModal = function (companyId, blockId) {   // eslint-disable-line no-global-assign
    const list = LEGAL[blockId], co = ORG_DATA[companyId];
    if (!list || !co) return origLegal.apply(this, arguments);
    const keep = co.legalEntities;
    co.legalEntities = list;
    try { return origLegal.apply(this, arguments); } finally { co.legalEntities = keep; }
  };

  function openHelpers() {
    const list = H1.assistants;
    document.getElementById('sp-title').textContent = `Адм. помощники (${list.length})`;
    const body = document.getElementById('sp-body');
    body.innerHTML = `<div class="obj-helpers">${section(DIR.name, list.map(pid => personRow(pid, { lines: [esc(P(pid).position), 'Все объекты дирекции'] })).join(''))}</div>`;
    bind(body, [crumbDept, crumbDir]);
    body.scrollTop = 0;
    openPanel();
  }

  // ссылки в шапке дерева — рядом со «Списком ассистентов» сайта
  const origOpenTree = openTree;
  openTree = function (companyId, blockId) {   // eslint-disable-line no-global-assign
    const r = origOpenTree.apply(this, arguments);
    const isObj = !!(ORG_DATA.trees?.[blockId] || {}).objects;
    const legal = document.getElementById('btn-legal-open');
    if (legal && isObj) {
      const le = LEGAL[blockId] || [];
      legal.textContent = `Список юридических лиц (${le.length})`;
      legal.style.display = le.length ? '' : 'none';
    }
    const acts = document.querySelector('#view-tree .tv-head__actions');
    let btn = document.getElementById('btn-objhelp-open');
    if (!btn && acts) {
      btn = document.createElement('button');
      btn.className = 'tv-link'; btn.id = 'btn-objhelp-open';
      btn.addEventListener('click', openHelpers);
      acts.appendChild(btn);
    }
    if (btn) {
      const n = blockId === DIR.id ? H1.assistants.length : 0;
      btn.textContent = `Адм. помощники (${n})`;
      btn.style.display = n ? '' : 'none';
    }
    return r;
  };
  // дерево дирекции по ссылке уже открыто до этого файла — ставим ссылки сразу
  if (state.view === 'tree' && state.blockId === DIR.id) openTree('setlgroup', state.blockId, state.blockName);

  window.OBJ_MODALS = { openQueue, openJk, openPerson };
})();
