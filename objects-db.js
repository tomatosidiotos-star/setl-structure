/* ====================================================================
   «Объекты строительства» — база дирекции №1 (РЫБА: имена, телефоны, коды выдуманные).
   Устроена как настоящее распределение объектов: дирекция (руководитель, зам) → ЖК (застройщик) →
   очереди и соцобъекты ПО ОДНОЙ (в базе нет «оч. 4–10»), у каждой — свои ответственные и команда.
   Из неё строится дерево (objects.js: очереди с одинаковыми РП — одна карточка) и модалки
   (objects-modals.js: очередь, ЖК, сотрудник).
   Роли на объекте: rp — руководитель(и) проекта (бывает двое), rpp — руководитель подготовки проекта,
   dgp — начальник строительства от дирекции генерального подряда (ДГП). Команда — по штатке (STAFF): незанятая
   должность — «Не назначен». Штатка пока одна для всех объектов (вопрос к заказчику).
   Кроме строителей на объекте работают офисные (технадзор, контроль качества, финансы, юристы) — OFFICE.
   В модалках команда раскладывается по рабочим группам на языке строителей (GROUPS: группа → подразделения),
   у каждого человека видно его подразделение (unit, если есть, иначе dept). Список «группа — подразделение» — РЫБА,
   настоящий пришлёт заказчик.
   Адм. помощники на объектах = адм. помощники дирекции (письмо 11.12): своих у ЖК и очередей нет.
==================================================================== */
(function () {
  // люди: должность — из оргструктуры; dept — подразделение, где работает; boss — руководитель;
  // unit — отдел внутри подразделения (для рабочей группы и подписи); block — блок оргструктуры (по умолчанию строительный)
  const people = {};
  const man = (id, fullName, position, dept, boss, extra = {}) => {
    const [f, n, o] = fullName.split(' ');
    people[id] = { id, fullName, name: `${f} ${n[0]}.${o ? o[0] + '.' : ''}`, role: position, position, dept, boss,
      photo: null, phone: '+7 (812) 000-' + String(100 + Object.keys(people).length).padStart(2, '0') + '-' + String(10 + Object.keys(people).length * 3 % 90),
      email: id.replace('ob-', '') + '@example.ru', office: '', ...extra };
  };
  const D1 = 'Дирекция по строительству №1', QA = 'Дирекция по качеству', GP = 'Дирекция генерального подряда';
  const PTO = 'Производственно-технический отдел', TN = 'Отдел технического надзора',
    PEO = 'Планово-экономический отдел', SMETA = 'Сметный отдел', LAW = 'Юридический департамент';
  man('ob-mironov', 'Миронов Геннадий Павлович', 'Директор по строительству', D1, 'ob-ershov', { assistant: 'ob-sinitsyna', leads: [D1] });
  man('ob-kuzmin', 'Кузьмин Роман Олегович', 'Заместитель директора по строительству', D1, 'ob-mironov');
  man('ob-ershov', 'Ершов Владимир Вячеславович', 'Заместитель генерального директора', 'Департамент строительства', null, { leads: ['Департамент строительства'] });
  man('ob-sinitsyna', 'Синицына Алла Павловна', 'Административный помощник', D1, 'ob-mironov');
  man('ob-ryabinin', 'Рябинин Олег Тимурович', 'Руководитель проекта строительства', D1, 'ob-mironov');
  man('ob-vershinin', 'Вершинин Сергей Ильич', 'Руководитель проекта строительства', D1, 'ob-mironov');
  man('ob-efimov', 'Ефимов Лев Андреевич', 'Руководитель проекта строительства', D1, 'ob-mironov');
  man('ob-golubev', 'Голубев Ян Михайлович', 'Руководитель проекта строительства', D1, 'ob-mironov');
  man('ob-safonov', 'Сафонов Пётр Олегович', 'Руководитель проекта строительства', D1, 'ob-mironov');
  man('ob-tarasenko', 'Тарасенко Игорь Романович', 'Руководитель проекта строительства', D1, 'ob-mironov');
  man('ob-loginov', 'Логинов Кирилл Евгеньевич', 'Руководитель проекта строительства', D1, 'ob-mironov');
  man('ob-gromova', 'Громова Ольга Игоревна', 'Руководитель подготовки проекта', D1, 'ob-mironov');
  man('ob-sedov', 'Седов Павел Ильич', 'Руководитель подготовки проекта', D1, 'ob-mironov');
  man('ob-shirokov', 'Широков Борис Ильич', 'Руководитель дирекции генерального подряда', GP, 'ob-ershov', { leads: [GP] });
  man('ob-osipov', 'Осипов Денис Маркович', 'Заместитель руководителя дирекции генерального подряда', GP, 'ob-shirokov');
  man('ob-orlova', 'Орлова Дарья Викторовна', 'Административный помощник', D1, 'ob-mironov');
  man('ob-zhuravleva', 'Журавлёва Инна Сергеевна', 'Административный помощник', D1, 'ob-mironov');
  // команда объектов: инженеры дирекции, ПТО; Корнилов — из дирекции по качеству (работает и на объектах)
  man('ob-kornilov', 'Корнилов Тимур Эдуардович', 'Ведущий инженер по строительству', QA, 'ob-ershov');
  man('ob-kovalev', 'Ковалёв Артур Игоревич', 'Инженер по строительству', D1, 'ob-vershinin');
  man('ob-antonova', 'Антонова Елена Сергеевна', 'Инженер по строительству', D1, 'ob-vershinin');
  man('ob-zubov', 'Зубов Олег Романович', 'Ведущий инженер по строительству', D1, 'ob-ryabinin');
  man('ob-tikhonova', 'Тихонова Вера Андреевна', 'Инженер ПТО', D1, 'ob-mironov', { unit: PTO });
  man('ob-lavrov', 'Лавров Глеб Николаевич', 'Инженер по строительству', D1, 'ob-efimov');
  man('ob-belova', 'Белова Нина Олеговна', 'Инженер ПТО', D1, 'ob-mironov', { unit: PTO });
  man('ob-krylov', 'Крылов Степан Ильич', 'Ведущий инженер по строительству', D1, 'ob-tarasenko');
  // офисные на объектах (письмо 11.12): технадзор, строительный контроль, экономист, сметчик, юрист
  man('ob-panin', 'Панин Игорь Семёнович', 'Инженер технического надзора', D1, 'ob-mironov', { unit: TN });
  man('ob-strelkova', 'Стрелкова Ирина Олеговна', 'Инженер строительного контроля', QA, 'ob-ershov');
  man('ob-kalinina', 'Калинина Марина Юрьевна', 'Ведущий экономист', PEO, null, { block: 'Финансово-экономический блок' });
  man('ob-fedorova', 'Фёдорова Светлана Игоревна', 'Инженер-сметчик', SMETA, null, { block: 'Финансово-экономический блок' });
  man('ob-gusev', 'Гусев Артём Валерьевич', 'Юрисконсульт', LAW, null, { block: 'Юридический блок' });

  // штатка объекта — обязательные должности команды (одна на все объекты, пока заказчик не уточнит)
  const STAFF = ['Ведущий инженер по строительству', 'Инженер по строительству', 'Инженер по строительству', 'Инженер ПТО'];
  const STAFF_UNIT = { 'Инженер ПТО': PTO };   // где сидит незанятая должность штатки (по умолчанию — сама дирекция)

  // рабочие группы команды — как их называют на стройке; внутри — подразделения (РЫБА, список даст заказчик)
  const GROUPS = [
    { name: 'Служба заказчика', units: [D1] },
    { name: 'Технический заказчик', units: [PTO, TN] },
    { name: 'Контроль качества', units: [QA] },
    { name: 'Финансы и сметы', units: [PEO, SMETA] },
    { name: 'Юридическое сопровождение', units: [LAW] },
  ];
  // офисные на объектах ЖК: на всех его очередях (у соцобъектов — тоже)
  const OFFICE = {
    'ojk-stars': [['ob-panin', 'Инженер технического надзора'], ['ob-strelkova', 'Инженер строительного контроля'],
      ['ob-kalinina', 'Ведущий экономист'], ['ob-fedorova', 'Инженер-сметчик'], ['ob-gusev', 'Юрисконсульт']],
    'ojk-bionika': [['ob-panin', 'Инженер технического надзора'], ['ob-strelkova', 'Инженер строительного контроля'],
      ['ob-kalinina', 'Ведущий экономист'], ['ob-gusev', 'Юрисконсульт']],
  };

  const jks = {}, queues = {};
  const jk = (id, name, dev, address) => { jks[id] = { id, dir: 'obj-d1', name, dev, address, queues: [] }; };
  // очередь: short — для плашки, full — полное наименование (как в Айконе); team — кто на каких должностях штатки
  const q = (jkId, short, full, rp, rpp, dgp, team = {}) => {
    const id = 'oq-' + jkId + '-' + short.replace(/[^0-9a-zа-яё]+/gi, '').toLowerCase() + '-' + (Object.keys(queues).length + 1);
    // команда: должность штатки → человек (null — не назначен); повтор должности — по порядку
    const filled = STAFF.map((pos, i) => ({ position: pos, pid: (team[pos + '#' + STAFF.slice(0, i + 1).filter(x => x === pos).length] || team[pos]) || null }))
      .concat((OFFICE[jkId] || []).map(([pid, position]) => ({ position, pid })));
    // у второго «Инженера» — свой ключ «#2», у первого — просто должность
    queues[id] = { id, jk: jkId, short, full, rp, rpp, dgp, team: filled, social: !/^оч\./.test(short) };
    jks[jkId].queues.push(id);
  };

  jk('ojk-stars', 'ЖК «Город звёзд»', 'ООО «СЗ «Звёздный»', 'Новосаратовка');
  const GZ = (s) => `Новосаратовка ЖК «Город звёзд» ${s}`;
  const T = (lead, eng1, eng2, pto) => ({ 'Ведущий инженер по строительству': lead, 'Инженер по строительству#1': eng1, 'Инженер по строительству#2': eng2, 'Инженер ПТО': pto });
  q('ojk-stars', 'оч. 3', GZ('3 оч.'), ['ob-ryabinin'], 'ob-gromova', 'ob-shirokov', T('ob-zubov', 'ob-lavrov', null, 'ob-tikhonova'));
  q('ojk-stars', 'оч. 17', GZ('17 оч.'), ['ob-ryabinin'], 'ob-gromova', 'ob-shirokov', T('ob-zubov', null, null, 'ob-tikhonova'));
  ['4', '5', '6', '7', '8', '9', '10'].forEach((n, i) =>
    q('ojk-stars', 'оч. ' + n, GZ(n + ' оч. (S=12 680 м²)'), ['ob-vershinin'], 'ob-gromova', i < 4 ? 'ob-shirokov' : 'ob-osipov',
      // Корнилов — ведущий на 4–6, на 7 и 8 — просто инженер (разные должности на разных очередях)
      T(i < 3 ? 'ob-kornilov' : null, i === 3 || i === 4 ? 'ob-kornilov' : 'ob-kovalev', i % 2 ? 'ob-antonova' : null, 'ob-tikhonova')));
  q('ojk-stars', 'оч. 11', GZ('11 оч.'), ['ob-efimov'], 'ob-sedov', 'ob-osipov', T(null, 'ob-lavrov', null, 'ob-belova'));
  q('ojk-stars', 'оч. 12', GZ('12 оч.'), ['ob-efimov'], 'ob-sedov', 'ob-osipov', T(null, 'ob-lavrov', null, 'ob-belova'));
  q('ojk-stars', 'оч. 15', GZ('15 оч.'), ['ob-golubev'], 'ob-sedov', 'ob-shirokov', T('ob-krylov', null, null, 'ob-belova'));
  q('ojk-stars', 'оч. 16', GZ('16 оч.'), ['ob-golubev'], 'ob-sedov', 'ob-shirokov', T('ob-krylov', null, null, 'ob-belova'));
  ['1', '2', '13', '14', '19'].forEach(n => q('ojk-stars', 'оч. ' + n, GZ(n + ' оч.'), [], 'ob-gromova', 'ob-shirokov', T(null, null, null, 'ob-tikhonova')));
  q('ojk-stars', 'Школа на 1100 мест', GZ('Школа на 1100 мест'), ['ob-safonov'], 'ob-sedov', 'ob-shirokov', T('ob-zubov', null, null, 'ob-belova'));
  q('ojk-stars', 'ДОО на 220 мест', GZ('ДОО на 220 мест (корп. 1)'), ['ob-tarasenko'], 'ob-sedov', 'ob-osipov', T('ob-krylov', null, null, 'ob-belova'));
  q('ojk-stars', 'ДОО на 220 мест', GZ('ДОО на 220 мест (корп. 2)'), ['ob-tarasenko'], 'ob-sedov', 'ob-osipov', T('ob-krylov', null, null, 'ob-belova'));

  jk('ojk-bionika', 'ЖК «Бионика»', 'ООО «СЗ «Развитие»', 'Заповедная улица, уч. 6');
  const BI = (s) => `Заповедная ул., уч. 6, ЖК «Бионика» ${s}`;
  // оч. 1 и 2 ведут двое РП — пример карточки с двумя руководителями проекта
  q('ojk-bionika', 'оч. 1', BI('1 оч.'), ['ob-tarasenko', 'ob-loginov'], 'ob-gromova', 'ob-shirokov', T('ob-krylov', 'ob-kovalev', null, 'ob-belova'));
  q('ojk-bionika', 'оч. 2', BI('2 оч.'), ['ob-tarasenko', 'ob-loginov'], 'ob-gromova', 'ob-shirokov', T('ob-krylov', null, null, 'ob-belova'));
  q('ojk-bionika', 'ДОО на 350 мест', BI('ДОО на 350 мест'), ['ob-safonov'], 'ob-sedov', 'ob-osipov', T('ob-zubov', null, null, 'ob-tikhonova'));
  q('ojk-bionika', 'Школа на 825 мест', BI('Школа на 825 мест'), ['ob-safonov'], 'ob-sedov', 'ob-osipov', T('ob-zubov', null, null, 'ob-tikhonova'));

  jk('ojk-pargolovo', 'Парголово, участок 11', 'ООО «СЗ «Строительство»', 'Парголово, Пригородный');

  // закрепления на объектах других дирекций (в «Закреплении за объектами» карточки сотрудника)
  const elsewhere = {
    'ob-kornilov': [{ dir: 'obj-d3', object: 'ЖК «Солнечный квартал»', role: 'Ведущий инженер по строительству' }],
    'ob-shirokov': [{ dir: 'obj-d2', object: 'ЖК «Северная гавань»', role: 'Начальник строительства (ДГП)' }, { dir: 'obj-d4', object: 'ЖК «Морская миля»', role: 'Начальник строительства (ДГП)' }],
    'ob-safonov': [{ dir: 'obj-d3', object: 'ЖК «Солнечный квартал»', role: 'Руководитель проекта' }],
  };

  window.OBJ_DB = { people, jks, queues, STAFF, STAFF_UNIT, GROUPS, elsewhere,
    // assistants — адм. помощники дирекции: они же помощники на всех её объектах
    dirs: { 'obj-d1': { head: 'ob-mironov', deputy: 'ob-kuzmin', assistants: ['ob-orlova', 'ob-zhuravleva'],
      jks: ['ojk-stars', 'ojk-bionika', 'ojk-pargolovo'], dept: 'Департамент строительства' } } };
})();
