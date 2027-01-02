// The embed bridge forwards a single milestone per session. Never attach app data.
export function completeDemo() {
  window.dispatchEvent(new Event('makerkit-ui:completed'));
}
