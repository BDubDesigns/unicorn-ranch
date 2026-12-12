/**
 * Shrinks a one-line label that's too long for its box just enough to fit, rather than cutting it
 * off (Brandon's names, Dec 12: Moontwinkle on a tab's plate, Snickerdoodle on the naming card).
 * It sets `--fit` on the label, the share of its size it's drawn at, which its CSS multiplies into
 * its font size (`calc(… * var(--fit, 1))`). Everything on the page is in its units, so the share
 * holds at any size, upright or sideways. Measured where it's laid out; a hidden one is left as
 * it is (none set).
 */
export function fitText(label: HTMLElement): void {
  label.style.removeProperty('--fit');
  const style = getComputedStyle(label);
  const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const room = label.clientWidth - padding;
  const needs = label.scrollWidth - padding;
  if (room <= 0 || needs <= room) return;
  // A little under, so a font that settles a touch wider still fits.
  const share = Math.floor((room / needs) * 0.96 * 100) / 100;
  label.style.setProperty('--fit', String(share));
}
