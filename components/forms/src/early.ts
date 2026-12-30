/** Answers given before hydration are on the page but unknown to React, which
 * would show them and still call them missing. Enter each one again. */
export function adoptEarlyAnswers(root: HTMLElement) {
  const controls = root.querySelectorAll<
    HTMLInputElement | HTMLTextAreaElement
  >(
    'input:not([type=file],[type=hidden],[aria-hidden=true]),textarea:not([aria-hidden=true])',
  );

  for (const el of controls) {
    if (
      el instanceof HTMLInputElement &&
      (el.type === 'radio' || el.type === 'checkbox')
    ) {
      if (!el.checked || el.defaultChecked) {
        continue;
      }

      el.checked = false;
      el.click();
      continue;
    }

    const typed = el.value;

    if (typed === el.defaultValue) {
      continue;
    }

    // React ignores an input event whose value it has already recorded, so it
    // must see the first value before the typed one.
    el.value = el.defaultValue;
    Reflect.set(Object.getPrototypeOf(el), 'value', typed, el);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
}
