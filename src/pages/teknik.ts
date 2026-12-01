// Teknik: the wiki. An overview of all technologies, and one article per
// technology at teknik/#id (so the game and Drift can link straight to it).

import { mountNav, pageLink } from '../site/nav';
import { CATEGORIES, TECH, techById, type Tech } from '../content/tech';
import './teknik.css';

mountNav();
const root = document.getElementById('wiki')!;

const badge = (t: Tech, size = '') => `<span class="badge ${size}" style="--c:${t.color}">${t.icon}</span>`;
const where = (t: Tech) => [
  t.lab ? '<span class="chip">I labbet</span>' : '',
  t.onIsland ? '<span class="chip green">På Energiön</span>' : '<span class="chip gray">Inte på ön</span>',
].join(' ');

function sidebar(active?: string): string {
  return `<aside class="wiki-side">
    <a class="wiki-home ${active ? '' : 'active'}" href="#">Översikt</a>
    ${CATEGORIES.map((c) => `
      <div class="wiki-group">${c.label}</div>
      ${TECH.filter((t) => t.category === c.id).map((t) =>
        `<a href="#${t.id}" class="${t.id === active ? 'active' : ''}">${badge(t, 'sm')}<span>${t.name}</span></a>`).join('')}
    `).join('')}
  </aside>`;
}

function overview(): string {
  return `
    <div class="page-head">
      <div class="kicker">Teknik</div>
      <h1>Från energikälla till användning</h1>
      <p>Här förklaras teknikerna i labbets microgrid och på Energiön: hur de fungerar, vad som blir värme och vilken roll de har i elnätet. Labbet arbetar i kilowatt (kW), och ön i spelet är ungefär tusen gånger större och arbetar i megawatt (MW).</p>
    </div>
    ${CATEGORIES.map((c) => `
      <section class="wiki-cat">
        <h2>${c.label}</h2>
        <div class="tech-grid">
          ${TECH.filter((t) => t.category === c.id).map((t) => `
            <a class="tech-card" href="#${t.id}">
              <div class="tech-card-head">${badge(t)}<strong>${t.name}</strong></div>
              <p>${t.short}</p>
              <div class="tech-card-tags">${where(t)}</div>
            </a>`).join('')}
        </div>
      </section>`).join('')}`;
}

function article(t: Tech): string {
  const section = (title: string, text?: string, cls = '') => text ? `<section class="art-sec ${cls}"><h3>${title}</h3><p>${text}</p></section>` : '';
  const related = (t.related ?? []).map(techById).filter(Boolean) as Tech[];
  const onIsland = t.onIsland;
  return `
    <article class="art">
      <a class="back" href="#">← Alla tekniker</a>
      <header class="art-head">
        ${badge(t, 'lg')}
        <div>
          <div class="kicker">${CATEGORIES.find((c) => c.id === t.category)!.label}</div>
          <h1>${t.name}</h1>
          <div class="tech-card-tags">${where(t)}</div>
        </div>
      </header>
      ${t.chain ? `<div class="chain">${t.chain.map((c) => `<span>${c}</span>`).join('<i>→</i>')}</div>` : ''}
      <p class="lead">${t.short}</p>
      <div class="art-grid">
        ${section('Så fungerar det', t.how)}
        ${section('Värme och förluster', t.heat)}
        ${section('Roll i elnätet', t.role)}
      </div>
      <div class="art-grid two">
        ${t.lab ? `<section class="art-sec where lab"><h3>I labbet</h3><p>${t.lab}</p><a href="${pageLink('drift')}">Se Driftsidan →</a></section>` : ''}
        ${t.island ? `<section class="art-sec where island"><h3>På Energiön</h3><p>${t.island}</p>${onIsland ? `<a href="${pageLink('spel')}">Prova i spelet →</a>` : ''}</section>` : ''}
      </div>
      ${t.facts?.length ? `<section class="art-sec facts"><h3>Bra att veta</h3><ul>${t.facts.map((f) => `<li>${f}</li>`).join('')}</ul></section>` : ''}
      ${related.length ? `<section class="related"><h3>Hänger ihop med</h3><div class="related-list">${related.map((r) => `<a href="#${r.id}">${badge(r, 'sm')}${r.name}</a>`).join('')}</div></section>` : ''}
    </article>`;
}

function render(): void {
  const id = decodeURIComponent(location.hash.slice(1));
  const t = id ? techById(id) : undefined;
  root.innerHTML = `<div class="wiki-layout">${sidebar(t?.id)}<div class="wiki-main">${t ? article(t) : overview()}</div></div>`;
  document.title = `${t ? t.name : 'Teknik'} – Ålands energilabb`;
  if (id) window.scrollTo({ top: 0 });
}

addEventListener('hashchange', render);
render();
