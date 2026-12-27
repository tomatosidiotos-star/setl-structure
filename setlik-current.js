/* ====================================================================
   Сетлик на «Текущей» (2026-12, примерка): время от времени при наведении на карточку
   выглядывает из-за её верхнего края — как в «Мульте» (theme-frost.js), те же три картинки и движения.
   Карточки «Текущей» — белые части в своём слое (у карточки есть filter → свой контекст наложения),
   поэтому картинка с z-index: -1 внутри карточки уходит под её белые части сама, без маски:
   видна только над краем. Подключается только на index.html. ?setlik=1 — при каждом наведении (для показа)
==================================================================== */
(function () {
  if (document.documentElement.classList.contains('theme-frost')) return;
  const SETLIK = [
    { src: 'Photos/setlik/fireworks.png', w: 84, vis: 74, at: .04, move: 'pop' },
    { src: 'Photos/setlik/book.png', w: 96, vis: 50, at: .03, move: 'peek' },
    { src: 'Photos/setlik/hero.png', w: 112, vis: 66, at: .03, move: 'fly' },
  ];
  const ALWAYS = new URLSearchParams(location.search).get('setlik') === '1';
  const CHANCE = .25, MAX_GAP = 6;   // в среднем каждое 4-е наведение, но не реже каждого 6-го
  const EDGE = 20;                  // не левее скругления верхнего угла — там карточка прозрачная
  const OUT = { duration: 380, easing: 'cubic-bezier(.5, 0, .75, .4)', fill: 'forwards' };
  const IN = {
    pop: d => [{ transform: `translateY(${d}px) scale(.8)` }, { transform: 'translateY(-14px) scale(1.06) rotate(-5deg)', offset: .55 },
      { transform: 'translateY(4px) scale(.98) rotate(3deg)', offset: .78 }, { transform: 'translateY(0) rotate(-1deg)' }],
    peek: d => [{ transform: `translateY(${d}px)` }, { transform: 'translateY(-6px) rotate(-3deg)', offset: .6 },
      { transform: 'translateY(0) rotate(2deg)', offset: .82 }, { transform: 'translateY(0) rotate(0)' }],
    fly: d => [{ transform: `translate(-40px, ${d}px) rotate(18deg)` }, { transform: 'translate(10px, -18px) rotate(-8deg)', offset: .6 },
      { transform: 'translate(-3px, 3px) rotate(2deg)', offset: .82 }, { transform: 'translate(0, 0) rotate(-3deg)' }],
  };
  let gap = 0, last = -1;
  SETLIK.forEach(s => { new Image().src = s.src; });   // заранее — чтобы первый показ не мигал

  // карточка целиком: обычная (.card-v2-multi) или широкая наборная (.card-v3) — у неё Сетлик над общей шапкой
  const cardOf = el => el && el.closest && el.closest('#canvas-inner .card-v3, #canvas-inner .card-v2-multi');

  function show(card) {
    gap++;
    if (!ALWAYS && Math.random() > CHANCE && gap < MAX_GAP) return;
    gap = 0;
    let k = Math.floor(Math.random() * SETLIK.length);
    if (k === last) k = (k + 1) % SETLIK.length;   // не одна и та же картинка подряд
    last = k;
    const s = SETLIK[k];
    let img = card.querySelector(':scope > .sl-setlik');
    if (!img) {
      img = document.createElement('img');
      img.className = 'sl-setlik'; img.alt = ''; img.decoding = 'async';
      // под белыми частями карточки (z-index: -1 в её слое), мимо мыши
      Object.assign(img.style, { position: 'absolute', zIndex: -1, height: 'auto', opacity: 0, pointerEvents: 'none', transformOrigin: '50% 100%' });
      card.style.position = 'relative';   // без сдвигов — раскладка та же, просто отсчёт для картинки
      card.prepend(img);
    }
    img.src = s.src; img.style.width = s.w + 'px';
    img.style.left = Math.max(EDGE, Math.round(card.offsetWidth * s.at)) + 'px';
    img.style.top = -s.vis + 'px';   // в покое над краем видно vis px
    img.dataset.vis = s.vis;
    img.getAnimations().forEach(a => a.cancel());
    img.style.opacity = 1; card._slShown = true;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    img.animate(IN[s.move](s.vis + 10), { duration: 760, easing: 'cubic-bezier(.25, .8, .35, 1)', fill: 'forwards' });
  }
  function hide(card) {
    if (!card._slShown) return;
    card._slShown = false;
    const img = card.querySelector(':scope > .sl-setlik');
    const a = img.animate([{ transform: getComputedStyle(img).transform }, { transform: `translateY(${+img.dataset.vis + 10}px)` }], OUT);
    a.onfinish = () => { if (!card._slShown) img.style.opacity = 0; };
  }
  // карточки перерисовываются при каждом открытии дерева — слушаем на документе
  document.addEventListener('mouseover', e => {
    const c = cardOf(e.target);
    if (c && !c.contains(e.relatedTarget)) show(c);
  });
  document.addEventListener('mouseout', e => {
    const c = cardOf(e.target);
    if (c && !c.contains(e.relatedTarget)) hide(c);
  });
})();
