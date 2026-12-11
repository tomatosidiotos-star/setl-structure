/* ====================================================================
   Помощники и ассистенты — пример на «Тестовом блоке» (РЫБА: имена, телефоны выдуманные).
   Два вида привязки, как будет в 1С:
   — к узлу (отдел, дирекция) — административный помощник: остаётся на месте при смене руководителя;
   — к сотруднику — персональный ассистент: уходит вместе с человеком.
   Где видно:
   — в шапке блока ссылка «Список ассистентов (N)» → панель со списком и тремя группировками
     (ассистенты / руководители / подразделения) и поиском по всем трём;
   — любая строка подразделения — его адм. помощники; любая строка сотрудника — его ассистенты
     (карточки сотрудника, подразделения и блока, «Место в структуре»);
   — карточка самого ассистента: «Руководитель» и/или «Подразделения», к которым он привязан;
   Подписи по правкам заказчика: «ассистент» — к человеку, «адм. помощник» — к подразделению.
   Дубли пока НЕ убираем (п. 5 правок ждёт уточнения).
   — главная: у совета директоров вместо их контактов — ассистенты с контактами.
   Логику сайта не трогает: оборачивает функции модалок и дописывает строки после отрисовки.
==================================================================== */
(function () {
  const BLOCK = 'constructionFull';
  const PERSONAL = 'Персональный ассистент', ADMIN = 'Административный помощник';

  /* ---------- База (рыба) ----------
     to: 'p:Фамилия И.О.' — сотрудник, 'd:Название узла' — узел.
     unit — подпись узла для группировки «по подразделениям», если руководитель не возглавляет отдел на доске */
  const DB = [
    ['ast-1',  'Снегирёва Алина Олеговна',   PERSONAL, ['p:Влащенко И.С.']],
    ['ast-2',  'Иволгина Полина Сергеевна',  PERSONAL, ['p:Еременко И.А.']],
    ['ast-3',  'Чайкина Дарья Ильинична',    PERSONAL, ['p:Ершов В.В.']],
    ['ast-4',  'Пеночкина Яна Викторовна',   PERSONAL, ['p:Ершов В.В.']],
    ['ast-5',  'Зябликова Ксения Андреевна', ADMIN,    ['d:Руководитель по административной работе и аудиту объектов строительства', 'd:Служба по режиму']],
    // у департамента персонала — трое помощников узла и двое ассистентов у руководителя
    ['ast-6',  'Малиновкина Ольга Игоревна', ADMIN,    ['d:Департамент персонала и организационного развития']],
    ['ast-7',  'Щеглова Анна Романовна',     ADMIN,    ['d:Департамент персонала и организационного развития', 'd:Отдел по подбору персонала']],
    ['ast-8',  'Корольков Денис Ильич',      ADMIN,    ['d:Департамент персонала и организационного развития']],
    ['ast-9',  'Овсянкина Мария Глебовна',   PERSONAL, ['p:Ермакова М.В.']],
    ['ast-10', 'Клестова Елена Тимуровна',   PERSONAL, ['p:Ермакова М.В.']],
    ['ast-11', 'Куликова Софья Павловна',    ADMIN,    ['d:Юридический департамент', 'd:Департамент внутреннего контроля']],
    ['ast-12', 'Дроздова Нина Аркадьевна',   ADMIN,    ['d:Дирекция по строительству №2']],
    // помощники дирекции №1 — те же люди, что на её объектах (objects-db.js, письмо 11.12)
    ['ast-14', 'Орлова Дарья Викторовна',    ADMIN,    ['d:Дирекция по строительству №1']],
    ['ast-15', 'Журавлёва Инна Сергеевна',   ADMIN,    ['d:Дирекция по строительству №1']],
    // одна и та же — ассистент руководителя и помощник узла (смешанная привязка)
    ['ast-13', 'Чижова Вероника Олеговна',   ADMIN,    ['p:Кремлёва Е.С.', 'd:Административный департамент']],
  ];
  const UNIT = { 'Влащенко И.С.': 'Управление строительного блока', 'Еременко И.А.': 'Управление строительного блока',
    'Ершов В.В.': 'Департамент строительства', 'Кремлёва Е.С.': 'Направление заместителя генерального директора' };
  // совет директоров на главной: ассистенты вместо контактов самих топов
  const BOARD = {
    d1: [['ast-b1', 'Ласточкина Вера Павловна'], ['ast-b2', 'Сорокина Ирина Денисовна']],
    d2: [['ast-b3', 'Стрижова Алёна Юрьевна']],
    d3: [['ast-b4', 'Кукушкина Лидия Сергеевна']],
  };

  let n = 0;
  const mk = (id, fullName, role) => {
    const [f, i, o] = fullName.split(' '); n++;
    return { id, fullName, name: `${f} ${i[0]}.${o[0]}.`, role, photo: null,
      phone: `+7 (812) 000-${String(40 + n).padStart(2, '0')}-${String(10 + n * 7 % 90).padStart(2, '0')}`,
      email: `assistant${n}@example.ru`, office: String(200 + n * 3), _ast: { targets: [] },
      ...objContacts(fullName) };
  };
  // человек есть и в базе объектов — те же телефон и почта, что в его карточке там
  function objContacts(fullName) {
    const p = window.OBJ_DB && Object.values(window.OBJ_DB.people).find(x => x.fullName === fullName);
    return p ? { phone: p.phone, email: p.email } : {};
  }

  /* ---------- Раскладка базы по дереву «Тестового блока» ---------- */
  const tree = ORG_DATA.trees && ORG_DATA.trees[BLOCK];
  const LIST = [];
  if (tree) {
    const byName = {}, byDept = {};
    (function walk(p) {
      if (!p || typeof p !== 'object') return;
      if (p.id && p.name && !byName[p.name]) byName[p.name] = p;
      if (p.dept && p.dept.id && p.dept.name && !byDept[p.dept.name]) byDept[p.dept.name] = { id: p.dept.id, dept: p.dept, head: p };
      (p.nested || []).forEach(walk); (p.children || []).forEach(walk);
    })({ nested: [...(tree.heads || []), ...(tree.persons || [])] });

    DB.forEach(([id, fullName, role, to]) => {
      const a = mk(id, fullName, role);
      to.forEach(t => {
        const key = t.slice(2);
        if (t[0] === 'p' && byName[key]) {
          const p = byName[key];
          (p.assistants = p.assistants || []).push(a);
          a._ast.targets.push({ type: 'person', id: p.id, ref: p, unit: UNIT[key] || '' });
        } else if (t[0] === 'd' && byDept[key]) {
          const { id: did, dept, head } = byDept[key];
          (dept.modal.assistants = dept.modal.assistants || []).push(a);
          a._ast.targets.push({ type: 'dept', id: did, name: key, head });
        }
      });
      if (a._ast.targets.length) LIST.push(a);
    });
    tree.assistantsList = LIST;
  }
  (ORG_DATA.directors || []).forEach(d => {
    d.assistants = (BOARD[d.id] || []).map(([id, fn]) => mk(id, fn, PERSONAL));
  });

  /* ---------- Стили ---------- */
  const css = document.createElement('style');
  css.textContent = `
    .ast-line { font-family: var(--f-exp); font-size: 13px; color: #aaa; line-height: 1.35; }
    .ast-line .ast-link { color: #3c83f6; cursor: pointer; }
    .ast-line .ast-link:hover { text-decoration: underline; }
    .ast-line .ast-more { color: #7c7c7c; cursor: pointer; border-bottom: 1px dashed #c0c0c0; }
    .ast-line .ast-more:hover { color: var(--black); }
    .vm-row-info > .ast-line { margin-top: 2px; }
    .vm-wz-text > .ast-line { margin-top: 2px; }
    .vm-row-name.ast-wrap, .vm-row-role.ast-wrap { white-space: normal; }
    /* перечень по строкам: «Помогает:» и ниже пункты с точками */
    .ast-ul { list-style: none; margin: 2px 0 0; padding: 0; display: flex; flex-direction: column; gap: 3px; font-family: var(--f-exp); font-size: 13px; line-height: 1.35; color: #aaa; }
    .ast-ul li { position: relative; padding-left: 14px; }
    .ast-ul li::before { content: ''; position: absolute; left: 3px; top: .6em; width: 4px; height: 4px; border-radius: 50%; background: #c0c0c0; }
    .ast-ul .ast-link { color: #3c83f6; cursor: pointer; }
    .ast-ul .ast-link:hover { text-decoration: underline; }
    /* аватарки и иконки отделов — к верху карточки, когда в ней несколько строк */
    #ast-out .vm-row, .vm-row:has(> .vm-row-info > .ast-line) { align-items: flex-start; }

    /* «Руководители» в списке: подразделение вместо должности, ниже — его адм. помощник */
    .ast-dept-link { cursor: pointer; }
    .ast-dept-link:hover { color: var(--black); text-decoration: underline; }
    .vm-row-role.ast-dept { white-space: normal; overflow: visible; text-overflow: clip; }   /* длинное название — переносом, не многоточием */
    .vm-row-role.ast-dept--gap { margin-top: 8px; }
    #btn-ast-open { margin-left: 16px; }
    /* Панель «Список ассистентов» */
    .ast-tools { display: flex; flex-direction: column; gap: 12px; margin-bottom: 20px; position: sticky; top: -24px; z-index: 2; background: #fff; padding: 24px 0 12px; margin-top: -24px; }
    .ast-seg { display: flex; padding: 3px; gap: 2px; background: #f2f2f2; border-radius: 10px; }
    .ast-seg button { flex: 1; min-width: 0; border: 0; background: none; padding: 8px 6px; border-radius: 8px; cursor: pointer;
      font-family: var(--f-exp); font-size: 13px; color: #7c7c7c; line-height: 1.2; transition: background .15s, color .15s; }
    .ast-seg button:hover { color: var(--black); }
    .ast-seg button.on { background: #fff; color: var(--black); font-weight: 600; box-shadow: 0 1px 3px rgba(0,0,0,.08); }
    .ast-seg button:focus-visible { outline: 3px solid rgba(60,131,246,0.3); }
    .ast-tools .search-wrap { flex: none; }
    .ast-group { display: flex; flex-direction: column; gap: 8px; }
    .ast-group + .ast-group { margin-top: 24px; }
    .ast-empty { font-family: var(--f-exp); font-size: 14px; color: #aaa; padding: 24px 0; text-align: center; }
    .ast-row-static { cursor: default; }
    .ast-row-static:hover { background: transparent; }

    /* Совет директоров: ассистент с контактами */
    .ast-card { border: 1px solid #ebebeb; border-radius: 10px; overflow: hidden; }
    .ast-card__head { display: flex; align-items: center; gap: 12px; padding: 12px 14px; }
    .ast-card .vm-contact-row { border-top: 1px solid #ebebeb; }
    .ast-card + .ast-card { margin-top: 4px; }
  `;
  document.head.appendChild(css);

  /* ---------- Помощники в данных сайта ---------- */
  const reg = id => (typeof V2_PERSON_REG !== 'undefined' && V2_PERSON_REG[id]) || null;
  const personalOf = pid => ((reg(pid) || {}).assistants || []);
  const nodeOf = did => (typeof V2_DEPT_REG !== 'undefined' && V2_DEPT_REG[did]) ? (V2_DEPT_REG[did].assistants || []) : [];
  const headOfDept = did => reg(V2_DEPT_HEAD_MAP[did]) || ((V2_DEPT_REG[did] || {}).managers || [])[0] || null;

  // реестр: персональные ассистенты тоже открываются карточкой, «место» — под своим руководителем
  const origRegs = buildV2Registries;
  buildV2Registries = function (data) {   // eslint-disable-line no-global-assign
    origRegs(data);
    (data.assistantsList || []).forEach(a => {
      V2_PERSON_REG[a.id] = a;
      if (V2_CRUMB_MAP[a.id]) return;
      const t = a._ast.targets[0];
      if (t.type === 'person') {
        const p = V2_PERSON_REG[t.id];
        V2_CRUMB_MAP[a.id] = [...(V2_CRUMB_MAP[t.id] || []), { label: p.fullName || p.name, type: 'person', id: p.id }];
      } else {
        V2_CRUMB_MAP[a.id] = [...(V2_DEPT_CRUMB_MAP[t.id] || []), { label: (t.name || '').replace(/\n/g, ' '), type: 'dept', id: t.id }];
      }
    });
  };

  /* ---------- Строка «Ассистенты: А, Б, ещё 2» ---------- */
  function line(label, list, max = 2) {
    if (!list || !list.length) return '';
    const link = a => `<span class="ast-link" data-ast-id="${a.id}">${escHtml(a.name)}</span>`;
    const cut = list.length > max + 1;
    const shown = (cut ? list.slice(0, max) : list).map(link).join(', ');
    const rest = cut ? `<span class="ast-rest" hidden>, ${list.slice(max).map(link).join(', ')}</span>, <span class="ast-more">ещё ${list.length - max}</span>` : '';
    return `<div class="ast-line">${label}: ${shown}${rest}</div>`;
  }
  // «Подпись:» и ниже пункты по одному на строке (items — готовый html)
  const ulist = (label, items) => items.length ? `<div class="ast-line">${label}:</div><ul class="ast-ul">${items.map(i => `<li>${i}</li>`).join('')}</ul>` : '';
  const astLinks = list => list.map(a => `<span class="ast-link" data-ast-id="${a.id}">${escHtml(a.name)}</span>`).join(', ');
  const plural = (list, one, many) => list.length > 1 ? many : one;
  const astLabel = list => plural(list, 'Ассистент', 'Ассистенты');
  const nodeLabel = list => plural(list, 'Адм. помощник', 'Адм. помощники');

  function wireLines(root) {
    root.querySelectorAll('.ast-link[data-ast-id]').forEach(el => {
      if (el.dataset.astWired) return; el.dataset.astWired = '1';
      el.addEventListener('click', e => { e.stopPropagation(); openV2PersonModal(el.dataset.astId, null); });
    });
    root.querySelectorAll('.ast-more').forEach(el => {
      if (el.dataset.astWired) return; el.dataset.astWired = '1';
      el.addEventListener('click', e => {
        e.stopPropagation();
        el.previousElementSibling.hidden = false;
        el.previousSibling.remove();   // запятая перед «ещё N»
        el.remove();
      });
    });
  }
  const html2el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  const addTo = (host, html) => { if (html && host) host.insertAdjacentHTML('beforeend', html); };

  // строки у отделов (Возглавляет / Отделы)
  function decorateDeptRows(inner) {
    inner.querySelectorAll('.vm-row--dept[data-dept-id]').forEach(row => {
      if (row.querySelector('.ast-line')) return;
      addTo(row.querySelector('.vm-row-info'), line(nodeLabel(nodeOf(row.dataset.deptId)), nodeOf(row.dataset.deptId)));
    });
  }
  // строки сотрудников (руководитель, заместители, команда, «Руководитель» у ассистента…) — его ассистенты
  function decoratePersonRows(inner) {
    inner.querySelectorAll('.vm-row[data-person-id]').forEach(row => {
      if (row.querySelector('.ast-line')) return;
      const list = personalOf(row.dataset.personId);
      addTo(row.querySelector('.vm-row-info'), line(astLabel(list), list));
    });
  }
  // «Место в структуре»: помощники узла и ассистенты руководителя на каждом шаге
  function decorateWizard(inner, crumbs) {
    inner.querySelectorAll('.vm-wz-label[data-crumb-idx]').forEach(lbl => {
      const c = (crumbs || [])[+lbl.dataset.crumbIdx], host = lbl.parentElement;
      if (!c || host.querySelector('.ast-line')) return;
      if (c.type === 'block' && c.data) {
        const list = (c.data.heads || []).flatMap(h => personalOf(h.id));
        addTo(host, line(plural(c.data.heads || [], astLabel(list), 'Ассистенты руководителей'), list, 3));
      } else if (c.type === 'person') {
        addTo(host, line(astLabel(personalOf(c.id)), personalOf(c.id)));
      } else if (c.type === 'dept') {
        addTo(host, line(nodeLabel(nodeOf(c.id)), nodeOf(c.id)));
        const h = headOfDept(c.id);
        if (h) addTo(host, line(plural(personalOf(h.id), 'Ассистент руководителя', 'Ассистенты руководителя'), personalOf(h.id)));
      }
    });
  }
  const section = (title, rows) => `<div class="vm-section ast-section"><div class="vm-section-title">${title}</div>${rows}</div>`;
  const deptRowHtml = (did, name, head) => {
    const h = head ? `<div class="vm-dept-mgr"><span class="vm-dept-mgr-name">${escHtml(head.fullName || head.name)}</span>${head.role ? `<span class="vm-dept-mgr-sep">•</span><span class="vm-dept-mgr-role">${escHtml(head.role.replace(/\n/g, ' '))}</span>` : ''}</div>` : '';
    return `<div class="vm-row vm-row--dept" data-dept-id="${did}"><div class="vm-ava-dept">${SVG_DEPT}</div><div class="vm-row-info"><div class="vm-row-name">${escHtml(name.replace(/\n/g, ' '))}</div>${h}</div></div>`;
  };

  /* ---------- Карточка сотрудника ---------- */
  const origBindPerson = bindV2PersonEvents;
  bindV2PersonEvents = function (p, crumbs) {   // eslint-disable-line no-global-assign
    origBindPerson(p, crumbs);
    const inner = document.getElementById('vm-inner');
    const contacts = inner.querySelector('.vm-hero + .vm-section');
    let extra = '';
    // свои персональные ассистенты
    const own = p.assistants || [];
    if (own.length) extra += section(plural(own, 'Персональный ассистент', 'Персональные ассистенты'), own.map(a => vmPersonRow(a)).join(''));
    // сам ассистент: к кому привязан — руководитель(и) и подразделения
    if (p._ast) {
      const ppl = p._ast.targets.filter(t => t.type === 'person'), dps = p._ast.targets.filter(t => t.type === 'dept');
      if (ppl.length) extra += section(plural(ppl, 'Руководитель', 'Руководители'), ppl.map(t => vmPersonRow(reg(t.id) || t.ref)).join(''));
      if (dps.length) extra += section(plural(dps, 'Подразделение', 'Подразделения'), dps.map(t => deptRowHtml(t.id, t.name, headOfDept(t.id))).join(''));
    }
    if (extra && contacts) contacts.insertAdjacentHTML('afterend', extra);
    inner.querySelectorAll('.ast-section .vm-row[data-person-id]').forEach(r =>
      r.addEventListener('click', () => openV2PersonModal(r.dataset.personId, null)));
    inner.querySelectorAll('.ast-section .vm-row[data-dept-id]').forEach(r =>
      r.addEventListener('click', () => openV2DeptModal(r.dataset.deptId, null)));
    decorateDeptRows(inner);
    decoratePersonRows(inner);
    decorateWizard(inner, crumbs);
    wireLines(inner);
  };

  /* ---------- Карточка подразделения ---------- */
  const origBindDept = bindV2DeptEvents;
  bindV2DeptEvents = function (dept, deptId, crumbs) {   // eslint-disable-line no-global-assign
    origBindDept(dept, deptId, crumbs);
    const inner = document.getElementById('vm-inner');
    decorateDeptRows(inner);
    decoratePersonRows(inner);
    decorateWizard(inner, crumbs);
    wireLines(inner);
  };

  /* ---------- Модалка блока ---------- */
  const origBindBlock = bindV2BlockEvents;
  bindV2BlockEvents = function (data) {   // eslint-disable-line no-global-assign
    origBindBlock(data);
    const inner = document.getElementById('vm-inner');
    decorateDeptRows(inner);
    decoratePersonRows(inner);
    wireLines(inner);
  };

  /* ---------- Совет директоров на главной: ассистенты вместо контактов ---------- */
  openDirectorModal = function (d) {   // eslint-disable-line no-global-assign
    closePanel();
    document.getElementById('vm-title').textContent = 'Совет директоров';
    document.getElementById('vm-breadcrumbs').innerHTML = '';
    const displayName = d.displayName || d.name.replace(/\n/g, ' ');
    const ini = displayName.split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
    const ava = d.photo ? `<img src="${d.photo}" alt="" style="width:100%;height:100%;object-fit:cover;border-radius:50%;">` : `<span class="vm-hero-ini">${ini}</span>`;
    let html = `<div class="vm-hero">
      <div class="vm-hero-ava" style="background:${avatarColor(displayName)}">${ava}</div>
      <div class="vm-hero-info"><div class="vm-hero-name">${escHtml(displayName)}</div><div class="vm-hero-role">${escHtml(d.role || '')}</div></div>
    </div>`;
    const list = d.assistants || [];
    const crow = (icon, label, val, copy = true) => val ? `<div class="vm-contact-row"><div class="vm-contact-label">${icon} ${label}</div><div class="vm-contact-val">${escHtml(val)}</div>${copy ? `<button class="vm-contact-copy" data-copy="${escHtml(val)}" title="Копировать">${SVG_COPY}</button>` : ''}</div>` : '';
    html += `<div class="vm-section"><div class="vm-section-title">${list.length > 1 ? 'Персональные ассистенты' : 'Персональный ассистент'}</div>`;
    html += list.length ? list.map(a => `<div class="ast-card">
        <div class="ast-card__head">${vmAvaHtml(a.fullName, a.photo)}<div class="vm-row-info"><div class="vm-row-name">${escHtml(a.fullName)}</div><div class="vm-row-role">${escHtml(a.role)}</div></div></div>
        ${crow(SVG_PHONE, 'Телефон', a.phone)}${crow(SVG_EMAIL, 'E-mail', a.email)}${crow(SVG_OFFICE, 'Кабинет', a.office)}
      </div>`).join('') : `<div class="vm-contact-empty">Ассистент не указан</div>`;
    html += `</div>`;
    document.getElementById('vm-inner').innerHTML = html;
    document.querySelectorAll('#vm-inner .vm-contact-copy').forEach(btn => btn.addEventListener('click', () => navigator.clipboard?.writeText(btn.dataset.copy)));
    document.getElementById('v2-modal').classList.add('open');
    document.getElementById('vm-inner').parentElement.scrollTop = 0;
  };

  /* ---------- Панель «Список ассистентов»: три группировки и поиск ---------- */
  const MODES = [['ast', 'Ассистенты'], ['head', 'Руководители'], ['dept', 'Подразделения']];
  let mode = 'ast', query = '';
  try { mode = localStorage.getItem('setl-ast-mode') || 'ast'; } catch (e) { /* без хранилища — по помощникам */ }
  const norm = s => normalizeYo((s || '').toLowerCase());
  const hit = hay => !query || norm(hay).includes(norm(query));
  const surname = p => (p.fullName || p.name || '');
  // порядок в разделах: ВИПы (руководители блока) → ТОПы (заместители генерального) → остальные по алфавиту.
  // Рыба: признак ВИП/ТОП в 1С пока не знаем — берём по месту в структуре и должности
  const rank = p => {
    if (!p) return 3;
    const t = ORG_DATA.trees[state.blockId] || {};
    if ((t.heads || []).some(h => h.id === p.id)) return 0;
    return /заместитель генерального директора/i.test(p.role || '') ? 1 : 2;
  };
  const byRank = (x, y) => rank(x) - rank(y) || surname(x).localeCompare(surname(y), 'ru');
  // ранг ассистента — по самому высокому из тех, кому он помогает (руководитель или глава подразделения)
  const astRank = a => Math.min(...a._ast.targets.map(t => rank(t.type === 'person' ? (reg(t.id) || t.ref) : headOfDept(t.id))));

  function groupsFor(list) {
    if (mode === 'ast') {
      const row = a => ({ hay: [a.fullName, ...a._ast.targets.map(t => t.type === 'person' ? (reg(t.id) || t.ref).fullName : t.name + ' ' + ((headOfDept(t.id) || {}).fullName || ''))].join(' '),
        html: vmPersonRow(a, { extra: (() => {
          const ppl = a._ast.targets.filter(t => t.type === 'person'), dps = a._ast.targets.filter(t => t.type === 'dept');
          return ulist(plural(ppl, 'Руководитель', 'Руководители'), ppl.map(t => `<span class="ast-link" data-person-id="${t.id}">${escHtml((reg(t.id) || t.ref).name)}</span>`))
            + ulist(plural(dps, 'Подразделение', 'Подразделения'), dps.map(t => `<span class="ast-link" data-dept-id="${t.id}">${escHtml(t.name)}</span>`));
        })() }) });
      const by = kind => list.filter(a => a.role === kind).sort((x, y) => astRank(x) - astRank(y) || surname(x).localeCompare(surname(y), 'ru')).map(row);
      return [['Персональные ассистенты', by(PERSONAL)], ['Административные помощники', by(ADMIN)]];
    }
    if (mode === 'head') {
      const H = new Map();
      const get = p => { if (!H.has(p.id)) H.set(p.id, { p, own: [], depts: new Map() }); return H.get(p.id); };
      list.forEach(a => a._ast.targets.forEach(t => {
        if (t.type === 'person') get(reg(t.id) || t.ref).own.push(a);
        else { const h = headOfDept(t.id); if (!h) return; const g = get(reg(h.id) || h); if (!g.depts.has(t.id)) g.depts.set(t.id, []); g.depts.get(t.id).push(a); }
      }));
      // строка руководителя: ФИО → должность → перс. ассистент (если есть);
      // затем по каждому подразделению, которое он возглавляет: подразделение → адм. помощник
      const rows = [...H.values()].sort((x, y) => byRank(x.p, y.p)).map(g => {
        let info = `<div class="vm-row-name">${escHtml(g.p.fullName || g.p.name)}</div>`;
        if (g.own.length) info += `<div class="vm-row-role">${escHtml((g.p.role || '').replace(/\n/g, ' '))}</div>`
          + line(plural(g.own, 'Перс. ассистент', 'Перс. ассистенты'), g.own, 9);
        [...g.depts].forEach(([did, l], i) => {
          info += `<div class="vm-row-role ast-dept${g.own.length || i ? ' ast-dept--gap' : ''}"><span class="ast-dept-link" data-dept-id="${did}">${escHtml(((V2_DEPT_REG[did] || {}).name || '').replace(/\n/g, ' '))}</span></div>`
            + line(nodeLabel(l), l, 9);
        });
        const all = [...g.own, ...[...g.depts.values()].flat()];
        return { hay: [g.p.fullName, g.p.role, ...all.map(a => a.fullName), ...[...g.depts.keys()].map(d => (V2_DEPT_REG[d] || {}).name)].join(' '),
          html: `<div class="vm-row" data-person-id="${g.p.id}">${vmAvaHtml(g.p.name, g.p.photo)}<div class="vm-row-info">${info}</div></div>` };
      });
      return [['', rows]];
    }
    // по подразделениям: узел → его помощники и ассистенты руководителя
    const N = new Map();
    const get = (key, make) => { if (!N.has(key)) N.set(key, make()); return N.get(key); };
    list.forEach(a => a._ast.targets.forEach(t => {
      if (t.type === 'dept') get(t.id, () => ({ did: t.id, name: t.name, heads: [headOfDept(t.id)].filter(Boolean), node: [], own: [] })).node.push(a);
      else {
        const p = reg(t.id) || t.ref;
        const did = Object.keys(V2_DEPT_HEAD_MAP).find(k => V2_DEPT_HEAD_MAP[k] === p.id && V2_DEPT_REG[k]);
        const g = did ? get(did, () => ({ did, name: V2_DEPT_REG[did].name, heads: [p], node: [], own: [] }))
          : get('u:' + (t.unit || p.name), () => ({ did: null, name: t.unit || p.name, heads: [], node: [], own: [] }));
        if (!g.heads.includes(p)) g.heads.push(p);
        g.own.push(a);
      }
    }));
    const nRank = g => Math.min(3, ...g.heads.map(rank));
    const rows = [...N.values()].sort((x, y) => nRank(x) - nRank(y) || x.name.localeCompare(y.name, 'ru')).map(g => {
      const headTxt = g.heads.map(h => h.fullName || h.name).join(' • ');
      const lines = line(nodeLabel(g.node), g.node, 9) + line(plural(g.heads, plural(g.own, 'Ассистент руководителя', 'Ассистенты руководителя'), 'Ассистенты руководителей'), g.own, 9);
      const head = `<div class="vm-dept-mgr"><span class="vm-dept-mgr-role">${escHtml(headTxt)}</span></div>`;
      return { hay: [g.name, headTxt, ...g.node.map(a => a.fullName), ...g.own.map(a => a.fullName)].join(' '),
        html: `<div class="vm-row vm-row--dept${g.did ? '' : ' ast-row-static'}" ${g.did ? `data-dept-id="${g.did}"` : ''}><div class="vm-ava-dept">${SVG_DEPT}</div><div class="vm-row-info"><div class="vm-row-name ast-wrap">${escHtml(g.name.replace(/\n/g, ' '))}</div>${head}${lines}</div></div>` };
    });
    return [['', rows]];
  }

  function renderList() {
    const tree = ORG_DATA.trees[state.blockId], list = (tree && tree.assistantsList) || [];
    const out = document.getElementById('ast-out');
    if (!out) return;
    const groups = groupsFor(list).map(([t, rows]) => [t, rows.filter(r => hit(r.hay))]).filter(([, rows]) => rows.length);
    out.innerHTML = groups.length ? groups.map(([t, rows]) => `<div class="ast-group">${t ? `<div class="vm-section-title">${t}</div>` : ''}${rows.map(r => r.html).join('')}</div>`).join('')
      : `<div class="ast-empty">Никого не нашли</div>`;
    out.querySelectorAll('.vm-row[data-person-id]').forEach(r => r.addEventListener('click', () => openV2PersonModal(r.dataset.personId, null)));
    out.querySelectorAll('.vm-row[data-dept-id]').forEach(r => r.addEventListener('click', () => openV2DeptModal(r.dataset.deptId, null)));
    out.querySelectorAll('.ast-link[data-person-id]').forEach(l => l.addEventListener('click', e => { e.stopPropagation(); openV2PersonModal(l.dataset.personId, null); }));
    out.querySelectorAll('.ast-link[data-dept-id], .ast-dept-link[data-dept-id]').forEach(l => l.addEventListener('click', e => { e.stopPropagation(); openV2DeptModal(l.dataset.deptId, null); }));
    wireLines(out);
  }

  function openList() {
    const tree = ORG_DATA.trees[state.blockId], list = (tree && tree.assistantsList) || [];
    document.getElementById('sp-title').textContent = `Список ассистентов (${list.length})`;
    const body = document.getElementById('sp-body');
    body.innerHTML = `<div class="ast-tools">
        <div class="ast-seg" role="tablist" aria-label="Группировать по">${MODES.map(([k, t]) => `<button type="button" role="tab" data-mode="${k}" class="${k === mode ? 'on' : ''}" aria-selected="${k === mode}">${t}</button>`).join('')}</div>
        <div class="search-wrap">
          <input type="text" class="search-input" id="ast-q" placeholder="ФИО или подразделение" value="${escHtml(query)}" autocomplete="off">
          <svg class="search-icon" width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M18.5 18.5L22 22M21 11.5C21 6.25329 16.7467 2 11.5 2C6.25329 2 2 6.25329 2 11.5C2 16.7467 6.25329 21 11.5 21C16.7467 21 21 16.7467 21 11.5Z" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <button type="button" class="search-clear" aria-label="Очистить поиск" title="Очистить"><svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M21 3L3 21M21 21L3 3" stroke="currentColor" vector-effect="non-scaling-stroke" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
      </div><div id="ast-out"></div>`;
    body.querySelectorAll('.ast-seg button').forEach(b => b.addEventListener('click', () => {
      mode = b.dataset.mode;
      try { localStorage.setItem('setl-ast-mode', mode); } catch (e) { /* не страшно */ }
      body.querySelectorAll('.ast-seg button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-selected', x === b); });
      renderList();
    }));
    const q = body.querySelector('#ast-q');
    q.addEventListener('input', () => { query = q.value.trim(); renderList(); });
    setupSearchClear(body.querySelector('.search-wrap'));   // крестик сброса — как у поиска сайта
    renderList();
    body.scrollTop = 0;
    openPanel();
  }

  // ссылка в шапке блока — рядом со «Списком юридических лиц»
  function syncButton() {
    const acts = document.querySelector('#view-tree .tv-head__actions');
    if (!acts) return;
    let btn = document.getElementById('btn-ast-open');
    if (!btn) {
      btn = document.createElement('button');
      btn.className = 'tv-link'; btn.id = 'btn-ast-open';
      btn.addEventListener('click', openList);
      acts.appendChild(btn);
    }
    const tree = state.blockId && ORG_DATA.trees[state.blockId], list = (tree && tree.assistantsList) || [];
    btn.textContent = `Список ассистентов (${list.length})`;
    btn.style.display = list.length ? '' : 'none';
  }
  const origOpenTree = openTree;
  openTree = function (...a) { const r = origOpenTree.apply(this, a); syncButton(); return r; };   // eslint-disable-line no-global-assign

  /* ---------- Глобальный поиск: помощники тоже находятся ---------- */
  if (tree && typeof GLOBAL_SEARCH_INDEX !== 'undefined') {
    const blk = (ORG_DATA.setlgroup.blocks || []).find(b => b.id === BLOCK);
    LIST.forEach(a => GLOBAL_SEARCH_INDEX.push({ type: 'tree', personId: a.id, fullName: a.fullName, name: a.name, role: a.role, photo: null,
      companyId: 'setlgroup', companyName: 'Setl Group', blockId: BLOCK, blockName: blk ? blk.name.replace(/\n/g, ' ') : '' }));
  }

  // дерево по ссылке уже открыто до этого файла — пересобираем реестр с помощниками и ставим ссылку
  if (state.view === 'tree' && state.blockId && ORG_DATA.trees[state.blockId] && ORG_DATA.trees[state.blockId].version === 2) {
    buildV2Registries(ORG_DATA.trees[state.blockId]);
  }
  syncButton();
})();
