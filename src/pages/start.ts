// Start page: what the energy lab is, and three ways in.

import { mountNav, pageLink } from '../site/nav';
import { TECH } from '../content/tech';
import { ICONS } from '../content/icons';
import './start.css';

mountNav();

const labTech = TECH.filter((t) => t.lab);
const islandTech = TECH.filter((t) => t.onIsland && t.category !== 'begrepp');
const pill = (t: (typeof TECH)[number]) =>
  `<a class="pill" href="${pageLink('teknik', t.id)}"><span class="pill-badge" style="--c:${t.color}">${t.icon}</span>${t.name}</a>`;

document.getElementById('start')!.innerHTML = `
  <section class="hero">
    <div class="hero-inner">
      <div class="kicker">Högskolan på Åland</div>
      <h1>Ålands energilabb</h1>
      <p>Ett litet elnät, ett microgrid, där sol, vind, batteri, vätgas och reservkraft samarbetar för att alltid ge lika mycket el som det används. Följ labbet i drift, lär dig hur teknikerna fungerar och prova själv att styra en hel ö.</p>
      <div class="hero-actions">
        <a class="btn primary" href="${pageLink('spel')}">Spela Energiön</a>
        <a class="btn" href="${pageLink('drift')}">Se labbet i drift</a>
      </div>
    </div>
  </section>

  <div class="page">
    <section class="ways">
      <a class="way" href="${pageLink('drift')}">
        <span class="way-icon" style="--c:var(--grid)">${ICONS.pylon}</span>
        <h2>Drift</h2>
        <p>Labbets microgrid just nu: vad som produceras, lagras och förbrukas, och hur frekvensen håller sig vid 50 Hz.</p>
        <span class="way-go">Till Drift →</span>
      </a>
      <a class="way" href="${pageLink('teknik')}">
        <span class="way-icon" style="--c:var(--wind)">${ICONS.wind}</span>
        <h2>Teknik</h2>
        <p>Från energikälla till användning: hur varje teknik fungerar, vad som blir värme och vilken roll den har i elnätet.</p>
        <span class="way-go">Till Teknik →</span>
      </a>
      <a class="way" href="${pageLink('spel')}">
        <span class="way-icon" style="--c:var(--green)">${ICONS.play}</span>
        <h2>Spel: Energiön</h2>
        <p>Gå runt på en ö i 3D och håll elnätet i balans. Inga kablar till fastlandet: ön måste klara sig själv.</p>
        <span class="way-go">Spela →</span>
      </a>
    </section>

    <section class="scale card">
      <div>
        <h2>Från labb till ö</h2>
        <p>Labbet arbetar i <b>kilowatt</b>, ungefär som några hushåll. Energiön i spelet är ungefär <b>tusen gånger större</b> och arbetar i <b>megawatt</b>, som en ö med tiotusentals invånare. Reglerna är desamma: det som produceras måste användas i samma ögonblick.</p>
      </div>
      <div class="scale-cols">
        <div><h3>I labbet</h3><div class="pills">${labTech.map(pill).join('')}</div></div>
        <div><h3>På Energiön</h3><div class="pills">${islandTech.map(pill).join('')}</div></div>
      </div>
    </section>
  </div>`;
