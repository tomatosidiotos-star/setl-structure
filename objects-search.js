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
