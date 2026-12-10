// Reference-counted page scroll lock shared by every overlay.
// Each open overlay acquires once and releases once; the page only scrolls
// again when nothing is holding the lock. (Writing body.style.overflow
// directly from each modal let a closed modal unlock the page under an open one.)

let holders = 0;

export function acquireScrollLock(): () => void {
  holders += 1;
  if (holders === 1) document.body.style.overflow = 'hidden';

  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders = Math.max(0, holders - 1);
    if (holders === 0) document.body.style.overflow = '';
  };
}
