/* Переключение слайдов на сайте. Страница «Презентация» шлёт сюда сообщения { type: 'slide', index, replay }. */
(() => {
  const EASE = 'cubic-bezier(.4,0,.2,1)';
  const slides = [...document.querySelectorAll('.s')];
  const stage = document.createElement('div');
  stage.id = 'stage';
  stage.append(...slides);
  document.body.prepend(stage);

  const fit = () => {
    const k = Math.min(innerWidth / 1440, innerHeight / 810);
    stage.style.transform = `scale(${k}) translate(-50%,-50%)`;
  };
  addEventListener('resize', fit);
  fit();

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let running = [];
  let turn = 0;
  slides[0].classList.add('on');

  const play = (node, frames, options) => {
    const animation = node.animate(frames, { easing: EASE, fill: 'backwards', ...options });
    running.push(animation);
    return animation;
  };

  /** Что появляется по очереди: дети слайда, а сетки и ряды раскрываются до своих ячеек. */
  const parts = (slide) =>
    [...slide.children].flatMap((node) => {
      if (node.matches('svg.grid')) return [];
      const cells = [...node.children];
      const isGroup =
        node.tagName === 'DIV' &&
        cells.length > 2 &&
        (node.style.display === 'grid' || cells.every((c) => c.style.position === 'absolute'));
      return isGroup ? cells : [node];
    });

  /** Линии графиков рисуются слева направо, точки и подписи проявляются следом, столбики растут. */
  const drawChart = (svg, delay) => {
    if (svg.id === 'sq') {
      svg.querySelectorAll('path[fill]').forEach((bar, i) => {
        bar.style.transformBox = 'fill-box';
        bar.style.transformOrigin = '50% 100%';
        play(bar, [{ transform: 'scaleY(0)' }, { transform: 'none' }], {
          duration: 450,
          delay: delay + i * 45,
        });
      });
      return;
    }
    const lines = [...svg.querySelectorAll('path[fill="none"]')];
    lines.forEach((path, i) => {
      const length = path.getTotalLength();
      play(
        path,
        [
          { strokeDasharray: `0 ${length}`, opacity: 0 },
          { opacity: 1, offset: 0.05 },
          { strokeDasharray: `${length} 0`, opacity: 1 },
        ],
        { duration: 900, delay: delay + i * 80 },
      );
    });
    svg.querySelectorAll('circle').forEach((dot, i) =>
      play(dot, [{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: delay + 600 + i * 60 }),
    );
  };

  const enter = (slide, base) => {
    const nodes = parts(slide);
    const step = Math.min(70, 560 / nodes.length);
    nodes.forEach((node, i) => {
      const delay = base + i * step;
      const isPicture = node.matches('img[src*="plant"],img[src*="cart"]');
      const isIngots = node.matches('svg:not([id])');
      const from = isIngots
        ? 'translateY(-90px)'
        : isPicture
          ? node.matches('[src*="cart"]')
            ? 'translateX(70px)'
            : 'translateY(70px)'
          : 'translateY(26px)';
      play(node, [{ opacity: 0, transform: from }, { opacity: 1, transform: 'none' }], {
        duration: isPicture || isIngots ? 700 : 450,
        delay: isPicture || isIngots ? base : delay,
      });
      if (node.matches('svg[id]')) drawChart(node, delay + 120);
    });
  };

  const show = (index, replay) => {
    const next = Math.max(0, Math.min(slides.length - 1, index));
    if (next === current && !replay) return;
    running.forEach((animation) => animation.finish());
    running = [];

    const to = slides[next];
    const from = slides[current];
    const forward = next >= current;
    current = next;
    const thisTurn = ++turn;
    if (to === from) {
      if (!calm.matches) enter(to, 120);
      return;
    }

    slides.forEach((slide) => {
      slide.classList.toggle('on', slide === to || slide === from);
      slide.style.zIndex = slide === to ? 1 : 0;
    });
    if (calm.matches) {
      from.classList.remove('on');
      return;
    }
    // Новый слайд открывается шторкой поверх старого: верхняя линия с плюсами стоит на месте
    const closed = forward ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
    play(to, [{ clipPath: closed }, { clipPath: 'inset(0 0 0 0)' }], { duration: 600 });
    // При быстром листании старый слайд прячет только последний переход
    setTimeout(() => thisTurn === turn && from.classList.remove('on'), 650);
    enter(to, 220);
  };

  addEventListener('message', (event) => {
    if (event.origin !== location.origin || event.data?.type !== 'slide') return;
    show(event.data.index, event.data.replay);
  });
})();
