import { Component, createRef, type ReactNode } from 'react';

type Anchor = { row: Element; top: number; viewport: HTMLElement } | null;

// Capture the last committed geometry before React mutates the DOM. A layout
// effect alone runs too late, particularly when a new date group is prepended.
export class AnchoredList extends Component<
  { children: ReactNode },
  object,
  Anchor
> {
  private root = createRef<HTMLDivElement>();
  getSnapshotBeforeUpdate(): Anchor {
    const root = this.root.current;

    if (!root) {
      return null;
    }

    let viewport = root.parentElement;

    while (
      viewport &&
      !/auto|scroll/.test(getComputedStyle(viewport).overflowY)
    ) {
      viewport = viewport.parentElement;
    }

    const top = viewport?.getBoundingClientRect().top ?? 0;

    const bottom =
      viewport?.getBoundingClientRect().bottom ?? window.innerHeight;

    if (root.getBoundingClientRect().top >= top) {
      return null;
    }

    for (const row of root.querySelectorAll(':scope [data-activity]')) {
      const box = row.getBoundingClientRect();

      if (box.bottom > top && box.top < bottom) {
        return {
          row,
          top: box.top,
          viewport: viewport ?? document.documentElement,
        };
      }
    }

    return null;
  }
  componentDidUpdate(_props: unknown, _state: unknown, anchor?: Anchor) {
    if (anchor?.row.isConnected) {
      const delta = anchor.row.getBoundingClientRect().top - anchor.top;

      if (delta) {
        anchor.viewport.scrollTop += delta;
      }
    }
  }
  render() {
    return (
      <div ref={this.root} style={{ overflowAnchor: 'none' }}>
        {this.props.children}
      </div>
    );
  }
}
