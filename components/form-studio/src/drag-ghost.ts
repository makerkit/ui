import { lookalike } from './stage';

/** The click a browser sends after a drag is not an intent to press. */
export function swallowClick() {
  const controller = new AbortController();
  const { signal } = controller;
  const done = () => controller.abort();

  window.addEventListener(
    'click',
    (event) => {
      event.preventDefault();
      event.stopPropagation();
      done();
    },
    { signal, capture: true },
  );

  window.addEventListener('pointerdown', done, { signal, capture: true });
  window.addEventListener('keydown', done, { signal, capture: true });
}

export function createGhost(
  el: HTMLElement,
  box: DOMRect,
  grab: { x: number; y: number },
) {
  const ghost = document.createElement('div');
  ghost.dataset.dragGhost = '';

  Object.assign(ghost.style, {
    position: 'fixed',
    left: '0',
    top: '0',
    zIndex: '90',
    pointerEvents: 'none',
  });

  // Themes and container queries come from the page around the block.
  const page = el.closest<HTMLElement>('[data-stage]');

  const shell = (page?.cloneNode(false) ??
    document.createElement('div')) as HTMLElement;

  shell.removeAttribute('id');
  shell.removeAttribute('data-stage');
  const zoom = page ? page.getBoundingClientRect().width / page.offsetWidth : 1;
  const shrink = Math.min(1, 340 / box.width, 260 / box.height);

  Object.assign(shell.style, {
    all: '',
    width: (page?.offsetWidth ?? box.width) + 'px',
    background: 'none',
    border: '0',
    boxShadow: 'none',
    margin: '0',
    overflow: 'visible',
    transformOrigin: '0 0',
    transform: `translate(${-grab.x * shrink}px, ${-grab.y * shrink}px) scale(${zoom * shrink})`,
  });

  const card = document.createElement('div');
  card.className = 'bg-card text-card-foreground rounded-lg shadow-xl';

  Object.assign(card.style, {
    width: el.offsetWidth + 'px',
    opacity: '0.94',
    outline: '6px solid var(--card)',
  });

  const copy = lookalike(el);

  Object.assign(copy.style, {
    margin: '0',
    width: '100%',
    left: '0',
    top: '0',
  });

  copy.removeAttribute('data-block');
  copy.removeAttribute('data-page');
  card.append(copy);
  shell.append(card);
  ghost.append(shell);
  document.body.append(ghost);
  return ghost;
}
