/* ====================================================================
   Поиск по объектам строительства (встреча 09.12, п. 14).
   — Тип «Объект»: ЖК, очередь, соцобъект. Строка: название, серая подпись — дирекция и руководитель
     (у ЖК — ответственный за ЖК, если есть, иначе директор дирекции; у очереди — РП).
   — Очереди — только если в запросе есть номер: «Город звёзд 5 очередь», «звёзд 5», «Новосаратовка 5».
     Соцобъекты — по своим словам: «Город звёзд школа», «ДОО 220».
   — Человек — одной строкой, сколько бы объектов за ним ни было; кто уже есть в общем поиске (упр. структура) —
     там и остаётся, здесь не повторяется.
   Где: общий поиск на главной — группа «Объекты строительства»; поиск внутри дерева объектов — объекты
   этой дирекции и люди без повторов. Клик: дерево дирекции, объект в центре, рядом его модалка.
   Данные — рыба из objects.js / objects-db.js (плюс один настоящий ЖК из открытых источников).
==================================================================== */
(function () {
  if (!window.OBJ_UI || !window.OBJ_DB) return;
  const DB = window.OBJ_DB;
  const esc = s => (typeof escHtml === 'function' ? escHtml(s || '') : String(s || ''));
  const norm = s => (s || '').toLowerCase().replace(/ё/g, 'е').replace(/[«»"“”„'.,:;!?()]/g, ' ');
  const words = s => norm(s).split(/[\s\-–—/]+/).filter(Boolean);
  const STOP = new Set(['жк', 'оч', 'очередь', 'очереди', 'очередей', 'я', 'й']);   // «5-я очередь», «ЖК …» — не мешают
  // запрос → слова и номера
  function parse(q) {
    const text = [], nums = [];
    words(q.replace(/(\d+)\s*-?\s*(я|й|ая|ой)\b/gi, '$1')).forEach(w => {
      if (/^\d+$/.test(w)) nums.push(w); else if (!STOP.has(w)) text.push(w);
    });
    return { text, nums };
  }
  const hit = (list, w) => list.some(x => x.startsWith(w));
  const queueNum = s => { const m = /оч\.?\s*(\d+)|(\d+)\s*очеред|корпус\s*(\d+)/i.exec(s || ''); return m ? (m[1] || m[2] || m[3]) : null; };

  /* ---------- Что ищем: объекты и люди всех дирекций ---------- */
  let OBJS = null, PEOPLE = null;
  function build() {
    OBJS = []; PEOPLE = [];
    const seen = new Map();   // имя → человек (одной строкой)
    const person = (name, fullName, role, dirId, dirName, go, place = dirName) => {   // place — его подразделение (в подписи)
      const key = norm(fullName || name);
      if (!key.trim() || seen.has(key)) return;
      const e = { kind: 'person', name: fullName || name, short: name, role, place, dirId, dirName, go, w: words(fullName || name) };
      seen.set(key, e); PEOPLE.push(e);
    };
    window.OBJ_UI.DIRS.forEach(d => {
      const boss = d.head ? d.head.name : '';
      if (d.db) {   // дирекция из базы: ЖК → очереди и соцобъекты
        const D = DB.dirs[d.id];
        (D ? D.jks : []).forEach(jid => {
          const J = DB.jks[jid], head = J.head && DB.people[J.head];
          const jw = words(J.name + ' ' + (J.address || ''));
          OBJS.push({ kind: 'jk', title: J.name, sub: [d.name, head ? head.name : boss], dirId: d.id, dirName: d.name, go: 'jk:' + jid, w: jw });
          const dup = new Set(J.queues.map(id => DB.queues[id].short).filter((x, i, a) => a.indexOf(x) !== i));
          J.queues.forEach(qid => {
            const Q = DB.queues[qid], rp = Q.rp[0] && DB.people[Q.rp[0]], n = queueNum(Q.short);
            // одинаковые соцобъекты в одном ЖК (два «ДОО на 220 мест») различаем корпусом из полного названия
            const corp = dup.has(Q.short) && (/\((корп\.?\s*\d+)\)/.exec(Q.full || '') || [])[1];
            OBJS.push({ kind: n ? 'queue' : 'social', num: n, title: J.name + ', ' + (n ? n + ' очередь' : Q.short + (corp ? ', ' + corp : '')),
              sub: [d.name, rp ? 'РП ' + rp.name : 'РП не назначен'], dirId: d.id, dirName: d.name, go: 'q:' + qid, w: jw, own: words(Q.short) });
          });
        });
        Object.values(DB.people).forEach(p => person(p.name, p.fullName, p.role || p.position, d.id, d.name, 'p:' + p.id, p.unit || p.dept));
      } else {   // остальные дирекции: объект → вложенные (корпуса, очереди, соцобъекты)
        if (d.head) person(d.head.name, d.head.fullName, d.head.role, d.id, d.name, null);
        (d.objects || []).forEach(o => {
          const name = o.dept.name, jw = words(name + ' ' + (o.addr || ''));
          OBJS.push({ kind: 'jk', title: name, sub: [d.name, o.name || boss], dirId: d.id, dirName: d.name, go: name, w: jw });
          if (o.name) person(o.name, o.fullName, o.role, d.id, d.name, name);
          (o.children || []).forEach(c => {
            const cn = c.dept.name, n = queueNum(cn);
            OBJS.push({ kind: n ? 'queue' : 'social', num: n, title: name + ', ' + cn, sub: [d.name, c.name ? c.name : 'ответственный не назначен'],
              dirId: d.id, dirName: d.name, go: cn, w: jw, own: words(cn) });
            if (c.name) person(c.name, c.fullName, c.role, d.id, d.name, cn);
          });
        });
      }
    });
  }

  /* ---------- Совпадения ---------- */
  function find(q, dirId) {
    if (!OBJS) build();
    const { text, nums } = parse(q);
    if (!text.length) return [];   // одни цифры — слишком широко
    const inDir = e => !dirId || e.dirId === dirId;
    const queues = [], socials = [], jks = [];
    OBJS.filter(inDir).forEach(e => {
      if (e.kind === 'jk') { if (text.every(w => hit(e.w, w))) jks.push(e); return; }
      const all = e.w.concat(e.own);
      if (!text.every(w => hit(all, w))) return;
      if (e.kind === 'queue') { if (nums.includes(e.num)) queues.push(e); return; }   // очередь — только с номером
      // соцобъект — если хоть одно слово запроса про него самого («школа», «ДОО»), а номер (если есть) — из его названия
      if (text.some(w => hit(e.own, w) && !hit(e.w, w)) && nums.every(n => e.own.includes(n))) socials.push(e);
    });
    const people = PEOPLE.filter(inDir).filter(e => text.every(w => hit(e.w, w)));
    return [...queues, ...socials, ...jks, ...people];
  }

  /* ---------- Переход к найденному ---------- */
  function go(e) {
    if (e.kind === 'person' && !e.go) { window.OBJ_UI.openDirection(e.dirId); return; }
    const sameTree = typeof V2_BLOCK_DATA !== 'undefined' && V2_BLOCK_DATA && V2_BLOCK_DATA.blockName === e.dirName
      && document.getElementById('view-tree')?.classList.contains('is-objects');
    if (sameTree) window.OBJ_UI.focus(e.go); else window.OBJ_UI.openDirection(e.dirId, e.go);
  }

  const ICON_OBJ = '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" aria-hidden="true"><path d="M3 17.5h14M4.5 17.5V8l4-2.5v12M8.5 17.5V3.5l7 3v11"/><path d="M11 8.5h2M11 11h2M11 13.5h2M6 10.5h.5M6 13h.5"/></svg>';
  const avatar = e => {
    if (e.kind !== 'person') return `<div class="gs-ava gs-ava-dept obj-gs-ava">${ICON_OBJ}</div>`;
    const ini = (e.name || '').split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase();
    return `<div class="gs-ava" style="background:${typeof avatarColor === 'function' ? avatarColor(e.name) : '#eee'}">${ini}</div>`;
  };
  const subOf = e => e.kind === 'person' ? [e.role, e.place].filter(Boolean) : e.sub.filter(Boolean);
  const dot = '<span class="gs-dot">·</span>';

  /* ---------- Общий поиск на главной ---------- */
  let landingHits = [];
  if (typeof onLandingSearch === 'function') {
    const origLanding = onLandingSearch;
    onLandingSearch = function (val) {   // eslint-disable-line no-global-assign
      origLanding.apply(this, arguments);
      const dd = document.getElementById('search-dd-landing');
      if (!dd || !val.trim()) return;
      // кто уже нашёлся в упр. структуре — не повторяем
      const known = new Set((window._globalSearchHits || (typeof _globalSearchHits !== 'undefined' ? _globalSearchHits : []))
        .map(h => norm(h.fullName || h.name)));
      landingHits = find(val).filter(e => e.kind !== 'person' || !known.has(norm(e.name))).slice(0, 12);
      if (!landingHits.length) return;
      const html = `<div class="gs-group-head">Объекты строительства — ${landingHits.length}</div>` + landingHits.map((e, i) =>
        `<div class="gs-item" onmousedown="OBJ_SEARCH.pickLanding(${i})"><div class="gs-ava-wrap">${avatar(e)}</div>`
        + `<div class="gs-info"><div class="gs-name">${esc(e.kind === 'person' ? e.name : e.title)}</div>`
        + `<div class="gs-sub">${subOf(e).map(esc).join(dot)}</div></div></div>`).join('');
      let inner = dd.querySelector('.gs-dd-inner');
      if (!inner) { dd.innerHTML = '<div class="gs-dd-inner"></div>'; inner = dd.firstChild; }
      inner.insertAdjacentHTML('afterbegin', html);   // объекты — первой группой: запрос про объект ищут ради него
      dd.classList.add('open');
    };
  }

  /* ---------- Поиск внутри дерева объектов ---------- */
  let treeHits = [];
  if (typeof onSearch === 'function') {
    const origSearch = onSearch;
    onSearch = function (val) {   // eslint-disable-line no-global-assign
      const data = typeof V2_BLOCK_DATA !== 'undefined' && V2_BLOCK_DATA;
      const dir = data && data.objects && window.OBJ_UI.DIRS.find(d => d.name === data.blockName);
      if (!dir) return origSearch.apply(this, arguments);
      const dd = document.getElementById('search-dd');
      treeHits = val.trim() ? find(val, dir.id).slice(0, 14) : [];
      if (!treeHits.length) { dd.classList.remove('open'); return; }
      dd.innerHTML = treeHits.map((e, i) => `
        <div class="sd-item" onmousedown="OBJ_SEARCH.pickTree(${i})">
          <div class="sd-name">${esc(e.kind === 'person' ? e.name : e.title)}</div>
          <div class="sd-role">${esc(e.kind === 'person' ? e.role : e.sub[1])}</div>
        </div>`).join('');
      dd.classList.add('open');
    };
  }

  /* ---------- Поиск на странице «Объекты строительства» ----------
     Только объекты и люди, привязанные к объектам (без упр. структуры). Человек — одним блоком,
     под именем — ВСЕ его объекты: роль · ЖК: очереди; каждая строка кликается отдельно */
  let ASSIGN = null;
  function buildAssign() {
    ASSIGN = new Map();   // человек → { name, pid, dirId, rows: Map(роль|объект → строка) }
    const add = (key, name, pid, d, role, obj, label, go) => {
      if (!name) return;
      if (!ASSIGN.has(key)) ASSIGN.set(key, { name, pid, dirId: d.id, w: words(name), rows: new Map() });
      const P = ASSIGN.get(key), rk = role + '|' + obj;
      if (!P.rows.has(rk)) P.rows.set(rk, { role, obj, dirId: d.id, labels: [], gos: [], objGo: null, total: 0 });
      const r = P.rows.get(rk);
      if (label) { if (!r.labels.includes(label)) { r.labels.push(label); r.gos.push(go); } } else r.objGo = go;
    };
    const DIRS = window.OBJ_UI.DIRS;
    DIRS.forEach(d => {
      if (d.db) {
        const D = DB.dirs[d.id], person = id => DB.people[id];
        [[D && D.head, 'Директор по строительству'], [D && D.deputy, 'Заместитель директора по строительству']].forEach(([id, role]) => id && add(id, person(id).fullName, id, d, role, d.name, null, null));
        (D ? D.jks : []).forEach(jid => {
          const J = DB.jks[jid];
          const dup = new Set(J.queues.map(id => DB.queues[id].short).filter((x, i, a) => a.indexOf(x) !== i));
          if (J.head) add(J.head, person(J.head).fullName, J.head, d, 'Ответственный за ЖК', J.name, null, 'jk:' + jid);
          J.queues.forEach(qid => {
            const Q = DB.queues[qid], corp = dup.has(Q.short) && (/\((корп\.?\s*\d+)\)/.exec(Q.full || '') || [])[1];
            const label = Q.short + (corp ? ' (' + corp + ')' : ''), go = 'q:' + qid;
            const put = (id, role) => id && add(id, person(id).fullName, id, d, role, J.name, label, go);
            Q.rp.forEach(id => put(id, 'Руководитель проекта'));
            put(Q.rpp, 'Руководитель подготовки проекта');
            put(Q.dgp, 'Начальник строительства (ДГП)');
            Q.team.forEach(t => put(t.pid, t.position));
          });
          // строка на всех очередях ЖК — «все очереди»
          ASSIGN.forEach(P => P.rows.forEach(r => { if (r.obj === J.name) r.total = J.queues.length; }));
        });
        Object.entries(DB.elsewhere || {}).forEach(([id, list]) => list.forEach(e => {
          const od = DIRS.find(x => x.id === e.dir); if (od) add(id, person(id).fullName, id, od, e.role, e.object, null, e.object);
        }));
      } else {
        if (d.head) add('n:' + d.head.name, d.head.name, null, d, d.head.role, d.name, null, null);
        (d.objects || []).forEach(o => {
          const on = o.dept.name;
          if (o.name) add('n:' + o.name, o.name, null, d, o.role, on, null, on);
          (o.children || []).forEach(c => c.name && add('n:' + c.name, c.name, null, d, c.role, on, c.dept.name, c.dept.name));
        });
      }
    });
  }
  function findPage(q) {
    if (!ASSIGN) buildAssign();
    const { text } = parse(q);
    const objs = find(q).filter(e => e.kind !== 'person');
    const people = text.length ? [...ASSIGN.values()].filter(P => text.every(w => hit(P.w, w))) : [];
    return { objs, people };
  }
  let pageHits = { objs: [], people: [] };
  // строка закрепления: «роль · ЖК: оч. 1, оч. 2…» — ЖК и каждая очередь отдельными ссылками (как «Также ведёт» в модалке)
  const link = (l, txt) => `<span class="vm-row-also-link" data-l="${l}">${esc(txt)}</span>`;
  const rowText = r => {
    const n = r.labels.length;
    // очереди — по номерам, соцобъекты после (как в модалке ЖК)
    const num = l => { const m = queueNum(l); return m ? +m : Infinity; };
    const order = r.labels.map((l, i) => [l, i]).sort((a, b) => (num(a[0]) - num(b[0])) || (a[1] - b[1]));
    const what = !n ? '' : (r.total && n === r.total && n > 1 ? ': ' + link('obj', 'все очереди')
      : ': ' + order.map(([l, i]) => link(i, l)).join(', '));
    return `${esc(r.role)} · ${link('obj', r.obj)}${what}`;
  };
  function renderPage(val) {
    const dd = document.getElementById('search-dd-objects');
    if (!dd) return;
    pageHits = val.trim() ? findPage(val) : { objs: [], people: [] };
    pageHits.objs = pageHits.objs.slice(0, 12); pageHits.people = pageHits.people.slice(0, 12);
    if (!pageHits.objs.length && !pageHits.people.length) { dd.classList.remove('open'); dd.innerHTML = ''; return; }
    let html = '<div class="gs-dd-inner">';
    if (pageHits.objs.length) html += `<div class="gs-group-head">Объекты — ${pageHits.objs.length}</div>` + pageHits.objs.map((e, i) =>
      `<div class="gs-item" data-obj="${i}"><div class="gs-ava-wrap">${avatar(e)}</div><div class="gs-info"><div class="gs-name">${esc(e.title)}</div><div class="gs-sub">${e.sub.filter(Boolean).map(esc).join(dot)}</div></div></div>`).join('');
    if (pageHits.people.length) html += `<div class="gs-group-head">Люди на объектах — ${pageHits.people.length}</div>` + pageHits.people.map((P, i) =>
      `<div class="gs-item obj-ps-person" data-person="${i}"><div class="gs-ava-wrap">${avatar({ kind: 'person', name: P.name })}</div><div class="gs-info"><div class="gs-name">${esc(P.name)}</div>`
      + `<div class="obj-ps-lines">${[...P.rows.values()].map((r, k) => `<div class="obj-ps-line" data-row="${k}">${rowText(r)}</div>`).join('')}</div></div></div>`).join('');
    dd.innerHTML = html + '</div>';
    dd.classList.add('open');
  }
  function pickPage(t) {
    const input = document.getElementById('search-objects'), dd = document.getElementById('search-dd-objects');
    if (input) input.value = '';
    if (dd) { dd.classList.remove('open'); dd.innerHTML = ''; }
    const item = t.closest('[data-obj], [data-person]'); if (!item) return;
    if (item.dataset.obj) { go(pageHits.objs[+item.dataset.obj]); return; }
    const P = pageHits.people[+item.dataset.person], rows = [...P.rows.values()];
    const line = t.closest('[data-row]'), lk = t.closest('[data-l]'), r = line && lk ? rows[+line.dataset.row] : null;
    if (!r) {   // по имени (и мимо ссылок): из базы — карточка сотрудника с «Закреплением за объектами», иначе — первый его объект
      if (P.pid) window.OBJ_UI.openDirection(P.dirId, 'p:' + P.pid);
      else window.OBJ_UI.openDirection(rows[0].dirId, rows[0].gos[0] || rows[0].objGo || undefined);
      return;
    }
    if (lk.dataset.l !== 'obj') { window.OBJ_UI.openDirection(r.dirId, r.gos[+lk.dataset.l]); return; }   // очередь
    // ЖК (объект): из базы — с модалкой ЖК; строка дирекции — само дерево дирекции
    window.OBJ_UI.openDirection(r.dirId, r.objGo || (r.gos[0] && /^q:/.test(r.gos[0]) ? 'jk:' + DB.queues[r.gos[0].slice(2)].jk : (r.gos.length ? r.obj : undefined)));
  }
  document.addEventListener('input', e => { if (e.target.id === 'search-objects') renderPage(e.target.value); });
  document.addEventListener('mousedown', e => {
    if (!e.target.closest('#search-dd-objects')) return;
    e.preventDefault(); pickPage(e.target);
  });
  document.addEventListener('focusout', e => { if (e.target.id === 'search-objects') setTimeout(() => document.getElementById('search-dd-objects')?.classList.remove('open'), 150); });
  document.addEventListener('focusin', e => { if (e.target.id === 'search-objects' && e.target.value.trim()) renderPage(e.target.value); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && e.target.id === 'search-objects') document.getElementById('search-dd-objects')?.classList.remove('open'); });

  window.OBJ_SEARCH = {
    find,
    pickLanding(i) {
      const e = landingHits[i]; if (!e) return;
      const input = document.getElementById('search-landing');
      if (typeof resetSearchInput === 'function') resetSearchInput(input); else if (input) input.value = '';
      if (typeof closeLandingSearch === 'function') closeLandingSearch();
      go(e);
    },
    pickTree(i) {
      const e = treeHits[i]; if (!e) return;
      if (typeof resetSearchInput === 'function') resetSearchInput(document.getElementById('search-input'));
      if (typeof closeSearch === 'function') closeSearch();
      if (e.kind === 'person' && !/^p:/.test(e.go || '')) {   // человек без карточки в базе — подсвечиваем его карточку в дереве
        const reg = typeof V2_PERSON_REG !== 'undefined' ? Object.values(V2_PERSON_REG) : [];
        const p = reg.find(x => norm(x.fullName || x.name) === norm(e.name));
        if (p) { highlightV2Person(p.id); openV2PersonModal(p.id, (typeof V2_CRUMB_MAP !== 'undefined' && V2_CRUMB_MAP[p.id]) || []); return; }
      }
      go(e);
    },
  };
})();
