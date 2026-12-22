/* ====================================================================
   Переключатель версий нового вида структуры (концепт): «Текущая» (основной сайт), «Мульт», «Игра» и «Цифра».
   Подключён на index.html (основной сайт — «Текущая»), frost.html («Мульт» — матовое стекло),
   real.html («Игра» — гиперреализм) и digital.html («Цифра» — спокойный digital).
   Встаёт в шапку блока справа вместо описания блока; текущая версия выбрана.
   При переходе сохраняются открытый блок (#…) и параметры ссылки (?demo=3)
==================================================================== */
(function () {
  const VERSIONS = [
    { title: 'Текущая', file: 'index.html' },   // основной сайт в нынешнем стиле
    { title: 'Мульт', file: 'frost.html' },
    { title: 'Игра', file: 'real.html' },
    { title: 'Цифра', file: 'digital.html' },
  ];
  // деревья объектов (objects.js) — свои три вида; какой выбран, браузер помнит — по нему открываются деревья с главной.
  // «Цифры» в объектах нет (встреча 15.12); «Серый» — та же страница, что «Зелёная», с серым фоном и линиями:
  // между ними переключаемся на месте, без перезагрузки (удобно сравнивать на показе)
  const OBJ_VERSIONS = [
    { title: 'Зелёная', file: 'index.html', style: 'index.html' },   // основной сайт
    { title: 'Синий', file: 'frost.html', style: 'frost.html' },      // «Мульт» в трёх палитрах (objects.js, objects.css)
    { title: 'Фиолетовый', file: 'frost.html', style: 'frost-violet' },
    { title: 'Песочный', file: 'frost.html', style: 'frost-sand' },
  ];
  const OBJ_KEY = 'setl-objects-style';
  const here = location.pathname.split('/').pop() || 'index.html';   // корень сайта (/setl-structure/) — это index.html

  const css = document.createElement('style');
  css.textContent = `
    /* описание блока на этих страницах не показываем — на его месте переключатель */
    .vs-on #view-tree:not(.is-custom) #tv-desc, .vs-on #view-tree:not(.is-custom) #btn-block-more { display: none !important; }
    /* экран «Структура» (кнопка на главной) — без версий: переключатель там не показываем */
    #view-tree.is-custom .ver-switch { display: none; }
    /* кнопки небольшие — справа от названия при любой ширине (сайт на узком переносит описание под название) */
    .vs-on .tv-head { flex-direction: row !important; align-items: center !important; flex-wrap: wrap; }
    .vs-on .tv-head__desc { flex: 0 0 auto; padding-left: 0 !important; margin-left: auto; align-items: flex-end; justify-content: center; }
    .ver-switch { display: flex; gap: 8px; }
    /* в дереве объектов — кнопки видов объектов, в остальных деревьях — версии структуры */
    #view-tree.is-objects .ver-switch--people, #view-tree:not(.is-objects) .ver-switch--obj { display: none; }
    .ver-switch__btn {
      display: inline-flex; align-items: center; justify-content: center;
      height: 36px; padding: 0 20px; border: none; border-radius: 8px; cursor: pointer;
      background: #fdf0f0; color: #d33831;
      font-family: var(--f-exp); font-weight: 600; font-size: 16px; line-height: 1;
      transition: background .15s, color .15s;
    }
    .ver-switch__btn:hover { background: #fad8d8; color: #c0302a; }
    .ver-switch__btn[aria-pressed="true"] { background: #e2221c; color: #fff; cursor: default; }
  `;
  document.head.appendChild(css);

  // «Структура» (кнопка на главной, custom-structure.js) рисуется своим кодом — тему на ней не показываем:
  // пока на полотне «Структура», класс темы с <html> снимаем, в остальных деревьях — возвращаем
  const root = document.documentElement;
  const themes = [...root.classList].filter(c => /^theme-/.test(c));
  const tree = document.getElementById('view-tree');
  if (tree && themes.length) {
    const sync = () => themes.forEach(t => root.classList.toggle(t, !tree.classList.contains('is-custom')));
    new MutationObserver(sync).observe(tree, { attributes: true, attributeFilter: ['class'] });
    sync();
  }

  const slot = document.querySelector('.tv-head__desc');
  if (!slot) return;
  document.documentElement.classList.add('vs-on');
  function group(list, cls, label, onPick) {
    const box = document.createElement('div');
    box.className = 'ver-switch ' + cls;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', label);
    list.forEach(v => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ver-switch__btn';
      b.textContent = v.title;
      const current = v.file === here;
      b.setAttribute('aria-pressed', String(current));
      if (!current) b.addEventListener('click', () => { onPick(v); location.href = v.file + location.search + location.hash; });
      box.appendChild(b);
    });
    slot.appendChild(box);
  }
  group(VERSIONS, 'ver-switch--people', 'Версия вида структуры', () => {});
  if (OBJ_VERSIONS.some(v => v.file === here)) {
    let saved = null;
    try { saved = localStorage.getItem(OBJ_KEY); } catch (e) { /* без хранилища — по странице */ }
    // вид этой страницы: на frost.html — сохранённая палитра Мульта (по умолчанию «Синий»), на основном — «Зелёная»
    let cur = here === 'frost.html' && OBJ_VERSIONS.some(v => v.file === here && v.style === saved) ? saved : here;
    const box = document.createElement('div');
    box.className = 'ver-switch ver-switch--obj';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Вид структуры объектов');
    const btns = OBJ_VERSIONS.map(v => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'ver-switch__btn'; b.textContent = v.title;
      b.addEventListener('click', () => {
        if (v.style === cur) return;
        try { localStorage.setItem(OBJ_KEY, v.style); } catch (e) { /* не запомнилось — не страшно */ }
        if (v.file !== here) { location.href = v.file + location.search + location.hash; return; }
        cur = v.style;   // палитры Мульта — на месте
        if (window.OBJ_PALETTE) window.OBJ_PALETTE(cur);
        sync();
      });
      box.appendChild(b);
      return b;
    });
    const sync = () => btns.forEach((b, i) => b.setAttribute('aria-pressed', String(OBJ_VERSIONS[i].style === cur)));
    sync();
    slot.appendChild(box);
    // открыли дерево объектов на этой странице — значит, этот вид и выбран
    try { if (/^#tree\/[^/]+\/obj-/.test(location.hash)) localStorage.setItem(OBJ_KEY, cur); } catch (e) { /* */ }
  }

})();
