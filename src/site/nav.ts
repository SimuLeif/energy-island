// The shared top menu on every page of the website.
// Each HTML page sets <body data-page="..." data-root="../"> so the links
// work from any folder (GitHub Pages now, your own server later).

import './site.css';
import { ICONS } from '../content/icons';

export type PageId = 'start' | 'drift' | 'teknik' | 'spel';

const PAGES: { id: PageId; label: string; path: string }[] = [
  { id: 'start', label: 'Start', path: '' },
  { id: 'drift', label: 'Drift', path: 'drift/' },
  { id: 'teknik', label: 'Teknik', path: 'teknik/' },
  { id: 'spel', label: 'Spel', path: 'spel/' },
];

/** Relative path from the current page to the site root, e.g. "../". */
export function siteRoot(): string {
  return document.body.dataset.root ?? './';
}

/** Link to another page, optionally with a #section. */
export function pageLink(id: PageId, hash = ''): string {
  const p = PAGES.find((x) => x.id === id)!;
  return `${siteRoot()}${p.path}${hash ? `#${hash}` : ''}` || './';
}

export function mountNav(): void {
  const current = document.body.dataset.page as PageId | undefined;
  const header = document.createElement('header');
  header.className = 'site-nav';
  header.innerHTML = `
    <a class="site-brand" href="${pageLink('start')}">
      <span class="site-logo" aria-hidden="true">${ICONS.bolt}</span>
      <span>Ålands energilabb</span>
    </a>
    <nav aria-label="Huvudmeny">
      ${PAGES.filter((p) => p.id !== 'start').map((p) =>
        `<a href="${pageLink(p.id)}" ${p.id === current ? 'aria-current="page"' : ''}>${p.label}</a>`).join('')}
    </nav>`;
  document.body.prepend(header);
}
