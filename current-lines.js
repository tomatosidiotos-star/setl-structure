/* ====================================================================
   «Текущая» версия (основной сайт, index.html): линии структуры — как в концептах.
   — на концах линий — непрозрачные точки цвета линий;
   — при наведении на карточку путь до верха подсвечивается, как в «Мульте»: толстая линия со свечением
     и бегущим импульсом, точки на концах «щёлкают»; остальные линии притухают.
     Цвет — раздела: упр. структура голубая, структура объектов зелёная.
   Работает и в обычных блоках, и в деревьях объектов (у них свой цвет линий — переменная --canvas-line).
   Логику сайта не трогает: оборачивает buildTreeV2 и после отрисовки ставит точки и наведение.
==================================================================== */
(function () {
  const SVGNS = 'http://www.w3.org/2000/svg';
  const css = document.createElement('style');
  css.textContent = `
    /* подсветка пути — как в «Мульте»: толстая линия со свечением, бегущий импульс, точки «щёлкают» на концах;
       цвет — раздела: упр. структура голубая, структура объектов зелёная */
    #view-tree { --cl-hot: #3C83F6; --cl-glow: rgba(60, 131, 246, .55); }
    #view-tree.is-objects { --cl-hot: var(--obj-green, #27A85F); --cl-glow: rgba(39, 168, 95, .55); }
    #tree-svg path { transition: opacity .35s ease; }
    #tree-svg.cl-dim path:not(.cl-hot):not(.cl-flow) { opacity: .4; }
    #tree-svg .cl-hot {
      stroke: var(--cl-hot) !important; stroke-width: 3px !important; opacity: 0;
      filter: drop-shadow(0 0 4px var(--cl-glow)); transition: opacity .4s ease;
    }
    #tree-svg .cl-flow {
      stroke: #fff !important; stroke-width: 1.6px !important; stroke-dasharray: 2 16; opacity: 0;
      animation: cl-flow 1.2s linear infinite; transition: opacity .4s ease;
    }
    #tree-svg .cl-hot.on { opacity: 1; }
    #tree-svg .cl-flow.on { opacity: .9; }
    @keyframes cl-flow { to { stroke-dashoffset: -18; } }
    .cl-dots { position: absolute; left: 0; top: 0; width: 1px; height: 1px; overflow: visible; pointer-events: none; z-index: 1; transition: opacity .25s ease; }
    .cl-dots--wait { opacity: 0; transition: none; }
    .cl-dots circle { fill: var(--canvas-line); }
    .cl-dots .cl-dot-hot {
      fill: var(--cl-hot); stroke: #fff; stroke-width: 1.5; opacity: 0;
      transform-box: fill-box; transform-origin: center; transform: scale(.4);
      transition: opacity .3s ease, transform .45s cubic-bezier(.34, 1.56, .64, 1);
    }
    .cl-dots .cl-dot-hot.on { opacity: 1; transform: scale(1); }
    @media (prefers-reduced-motion: reduce) { #tree-svg .cl-flow { display: none; } }
  `;
  document.head.appendChild(css);

  /* ---------- Точки на концах линий ---------- */
  let rebuilding = false;
  function dots() {
    const inner = document.getElementById('canvas-inner'), svg = document.getElementById('tree-svg');
    if (!inner || !svg) return;
    inner.querySelectorAll(':scope > .cl-dots').forEach(n => n.remove());
    const seen = new Set(), out = [];
    const put = (x, y) => { const k = Math.round(x) + ',' + Math.round(y); if (!seen.has(k)) { seen.add(k); out.push(`<circle cx="${x}" cy="${y}" r="3"/>`); } };
    svg.querySelectorAll('path[data-geom]').forEach(p => { const g = JSON.parse(p.dataset.geom); put(g.px, g.py); put(g.cx, g.cy); });
    const layer = document.createElementNS(SVGNS, 'svg');
    layer.setAttribute('class', 'cl-dots' + (rebuilding ? ' cl-dots--wait' : ''));
    layer.innerHTML = out.join('');
    inner.appendChild(layer);
    if (rebuilding) setTimeout(() => layer.classList.remove('cl-dots--wait'), 460);   // линии перетекают ~420 мс — потом точки проявляются
  }

  /* ---------- Подсветка пути до верха ---------- */
  function chainFor(node) {
    const inner = document.getElementById('canvas-inner'), svg = document.getElementById('tree-svg');
    const nodes = [...inner.querySelectorAll(':scope > .tree-node')], out = [];
    let cur = node;
    for (let guard = 0; cur && guard < 30; guard++) {
      const key = v2NodeKey(cur), line = key && svg.querySelector(`path[data-key="${CSS.escape(key)}"]`);
      if (!line) break;
      out.push(line);
      const g = JSON.parse(line.dataset.geom || '{}');
      cur = nodes.find(n => n !== cur && g.px >= n.offsetLeft - 1 && g.px <= n.offsetLeft + n.offsetWidth + 1
        && g.py >= n.offsetTop - 1 && g.py <= n.offsetTop + n.offsetHeight + 4);
    }
    return out;
  }
  let hot = [];
  function highlight(node) {
    const svg = document.getElementById('tree-svg'), dl = document.querySelector('#canvas-inner > .cl-dots');
    const old = hot; hot = [];
    old.forEach(el => el.classList.remove('on'));
    setTimeout(() => old.forEach(el => el.remove()), 450);   // гаснут плавно, потом убираем
    const chain = node ? chainFor(node) : [];
    svg.classList.toggle('cl-dim', chain.length > 0);
    chain.forEach(p => {
      const lit = p.cloneNode(), flow = p.cloneNode();
      [lit, flow].forEach(c => { c.removeAttribute('data-key'); c.removeAttribute('data-geom'); });
      lit.setAttribute('class', 'cl-hot'); flow.setAttribute('class', 'cl-flow');
      svg.append(lit, flow); hot.push(lit, flow);
      if (dl) {
        const g = JSON.parse(p.dataset.geom);
        [[g.px, g.py], [g.cx, g.cy]].forEach(([x, y]) => {
          const d = document.createElementNS(SVGNS, 'circle');
          d.setAttribute('cx', x); d.setAttribute('cy', y); d.setAttribute('r', 4.5); d.setAttribute('class', 'cl-dot-hot');
          dl.appendChild(d); hot.push(d);
        });
      }
    });
    requestAnimationFrame(() => requestAnimationFrame(() => hot.forEach(el => el.classList.add('on'))));
  }

  function decorate() {
    const inner = document.getElementById('canvas-inner');
    if (!inner || document.getElementById('view-tree')?.classList.contains('is-custom')) return;   // «Структура» — свой экран, без этого
    inner.querySelectorAll(':scope > .tree-node').forEach(node => {
      if (node.dataset.cl) return;
      node.dataset.cl = '1';
      node.addEventListener('pointerenter', () => highlight(node));
      node.addEventListener('pointerleave', () => highlight(null));
    });
    hot = [];
    dots();
  }

  /* ---------- Подключение ---------- */
  const origBuild = buildTreeV2;
  buildTreeV2 = function (data) {   // eslint-disable-line no-global-assign
    origBuild(data);
    requestAnimationFrame(() => { decorate(); rebuilding = false; });
  };
  if (typeof v2Rebuild === 'function') {
    const origRebuild = v2Rebuild;
    v2Rebuild = function (...a) { rebuilding = true; return origRebuild.apply(this, a); };   // eslint-disable-line no-global-assign
  }
  // дерево по ссылке уже нарисовано до этого файла — одеваем его сразу
  requestAnimationFrame(decorate);
})();
