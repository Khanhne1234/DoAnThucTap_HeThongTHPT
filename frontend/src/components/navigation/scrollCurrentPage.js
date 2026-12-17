// A sidebar shortcut can point to the page already open. A pathname-based
// route change effect will not run in that case, so return the page to its top
// without affecting filter changes, anchors, or links opened in another tab.
export function scrollCurrentPageToTop(event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = event.currentTarget;
  if (link.target && link.target !== '_self') return;
  if (link.pathname === window.location.pathname && !link.hash) {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
  }
}
