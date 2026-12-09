// Picture viewer (owner, 9 Dec 2026): any portrait or picture on a card opens larger, at its own size, with its caption,
// and Back / Forward when a person has more than one picture. Esc, the close button or a click outside closes it.
import { t } from './i18n.js';

let dlg, items = [], i = 0;

function ensure() {
  if (dlg) return dlg;
  dlg = document.createElement('dialog');
  dlg.className = 'lightbox';
  dlg.innerHTML = `<figure><div class="lb-stage"><img alt=""></div><figcaption><p class="lb-cap"></p><p class="lb-credit"></p></figcaption></figure>
    <button type="button" class="lb-btn lb-prev" data-lb="-1" aria-label="">‹</button><button type="button" class="lb-btn lb-next" data-lb="1" aria-label="">›</button>
    <button type="button" class="lb-close" data-lb="x" aria-label="">✕</button><p class="lb-count"></p>`;
  dlg.addEventListener('click', (e) => {
    const b = e.target.closest('[data-lb]');
    if (b) { const a = b.dataset.lb; if (a === 'x') dlg.close(); else step(Number(a)); return; }
    if (e.target === dlg) dlg.close();   // a click on the dark backdrop
  });
  dlg.addEventListener('keydown', (e) => { if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); });
  document.body.append(dlg);
  return dlg;
}

function step(d) { if (items.length > 1) { i = (i + d + items.length) % items.length; draw(); } }

function draw() {
  const it = items[i];
  const img = dlg.querySelector('img');
  img.src = it.src; img.alt = it.alt || '';
  dlg.querySelector('.lb-cap').textContent = it.caption || '';
  dlg.querySelector('.lb-cap').hidden = !it.caption;
  dlg.querySelector('.lb-credit').textContent = it.credit || '';
  dlg.querySelector('.lb-count').textContent = items.length > 1 ? `${i + 1} / ${items.length}` : '';
  dlg.querySelector('.lb-prev').hidden = dlg.querySelector('.lb-next').hidden = items.length < 2;
  dlg.querySelector('.lb-prev').setAttribute('aria-label', t('lightbox.prev'));
  dlg.querySelector('.lb-next').setAttribute('aria-label', t('lightbox.next'));
  dlg.querySelector('.lb-close').setAttribute('aria-label', t('lightbox.close'));
}

/** @param {{src:string, alt?:string, caption?:string, credit?:string}[]} list  @param {number} start */
export function openLightbox(list, start = 0) {
  if (!list?.length) return;
  ensure(); items = list; i = Math.max(0, Math.min(start, list.length - 1)); draw();
  if (!dlg.open) dlg.showModal();
}
