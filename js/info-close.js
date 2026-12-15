/** Shared, local dismiss control. A click inside the box must never select the map below. */
export function infoClose(lang) {
  return `<button type="button" class="atlas-info-close" aria-label="${lang === 'af' ? 'Sluit' : 'Close'}">×</button>`;
}
