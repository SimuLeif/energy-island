// The left game panel (HTML/CSS): mission, goals with progress, grid status
// and buttons. Plus the chapter and "mission complete" overlays.

import type { GridState } from '../sim/grid';
import type { Mission } from '../missions/types';
import type { MissionTracker } from '../missions/tracker';
import { fmt, t } from '../i18n/sv';

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;

export type Quality = 'auto' | 'fast' | 'sharp';

export interface PanelCallbacks {
  onChapter: () => void;
  onRestart: () => void;
  onQuality: () => Quality;
}

export class GamePanel {
  private el = $<HTMLElement>('#panel');
  private goalEls: Record<string, HTMLElement> = {};

  constructor(private mission: Mission, cb: PanelCallbacks, quality: Quality) {
    this.el.innerHTML = `
      <div class="brand"><h1>${t.gameTitle}</h1><span>${t.subtitle}</span></div>
      <section class="card">
        <h2>${t.panel.mission} ${mission.number}</h2>
        <p class="mission-title">${mission.title}</p>
        <p class="mission-summary">${mission.summary}</p>
      </section>
      <section class="card">
        <h2>${t.panel.goals}</h2>
        <ul class="goals"></ul>
      </section>
      <section class="card">
        <h2>${t.panel.grid}</h2>
        <div class="stats">
          <span><i class="dot" style="background:var(--green)"></i>${t.panel.production}</span><span class="v" data-k="prod"></span>
          <span><i class="dot" style="background:var(--orange)"></i>${t.panel.delivered}</span><span class="v" data-k="deliv"></span>
          <span><i class="dot" style="background:var(--yellow)"></i>${t.panel.missing}</span><span class="v" data-k="miss"></span>
          <span>${t.panel.frequency}</span><span class="v" data-k="hz"></span>
          <span>${t.panel.voltage}</span><span class="v" data-k="v"></span>
          <div class="balance-bar"><div class="mid"></div><div class="mark"></div></div>
          <div class="balance-label"><span>${t.panel.tooLittle}</span><span>${t.panel.balance}</span><span>${t.panel.tooMuch}</span></div>
          <div class="status"></div>
        </div>
      </section>
      <div class="buttons">
        <button data-b="chapter">${t.panel.readChapter}</button>
        <button data-b="restart">${t.panel.restart}</button>
        <button data-b="quality">${t.panel.quality}: ${t.panel.qualityNames[quality]}</button>
      </div>`;
    const ul = $<HTMLUListElement>('.goals', this.el);
    for (const g of mission.goals) {
      const li = document.createElement('li');
      li.className = 'goal';
      li.innerHTML = `<span class="box"></span><span class="text">${g.text}</span>` +
        (g.holdSeconds ? `<div class="hold"><div></div></div><span class="hold-label"></span>` : '');
      ul.appendChild(li);
      this.goalEls[g.id] = li;
    }
    $<HTMLButtonElement>('[data-b=chapter]', this.el).onclick = (e) => { (e.target as HTMLElement).blur(); cb.onChapter(); };
    $<HTMLButtonElement>('[data-b=restart]', this.el).onclick = (e) => { (e.target as HTMLElement).blur(); cb.onRestart(); };
    const qb = $<HTMLButtonElement>('[data-b=quality]', this.el);
    qb.onclick = () => { qb.blur(); this.quality = cb.onQuality(); this.shown = -1; };
    this.quality = quality;
  }

  private quality: Quality = 'auto';
  private shown = -1;
  /** Graphics button text; shows the resolution when it is below 100 %. */
  showSharpness(share: number): void {
    if (share === this.shown) return;
    this.shown = share;
    $<HTMLElement>('[data-b=quality]', this.el).textContent =
      `${t.panel.quality}: ${t.panel.qualityNames[this.quality]}${share < 1 ? ` (${Math.round(share * 100)} %)` : ''}`;
  }

  update(s: GridState, tracker: MissionTracker): void {
    for (const g of this.mission.goals) {
      const p = tracker.progress[g.id];
      const li = this.goalEls[g.id];
      li.classList.toggle('done', p.done);
      li.classList.toggle('active', p.active);
      $<HTMLElement>('.box', li).textContent = p.done ? '✓' : '';
      if (g.holdSeconds) {
        $<HTMLElement>('.hold > div', li).style.width = `${(p.held / g.holdSeconds) * 100}%`;
        $<HTMLElement>('.hold-label', li).textContent = p.done ? t.panel.done : `${fmt(p.held, 1)} / ${g.holdSeconds} ${t.panel.seconds}`;
      }
    }
    const set = (k: string, v: string) => ($<HTMLElement>(`[data-k=${k}]`, this.el).textContent = v);
    const missing = s.undelivered.housing + s.undelivered.factory + s.undelivered.hospital;
    set('prod', `${fmt(s.productionMW)} MW`);
    set('deliv', `${fmt(s.deliveredMW)} MW`);
    set('miss', `${fmt(Math.max(0, missing))} MW`);
    set('hz', `${fmt(s.frequencyHz, 2)} Hz`);
    set('v', `${fmt(s.voltageV, 0)} V`);
    const diff = s.productionMW - s.demandMW;
    const pos = 50 + Math.max(-48, Math.min(48, Math.sign(diff) * Math.sqrt(Math.abs(diff)) * 9));
    $<HTMLElement>('.balance-bar .mark', this.el).style.left = `${pos}%`;
    const st = $<HTMLElement>('.status', this.el);
    st.className = 'status ' + (s.balanced ? 'ok' : diff < 0 ? 'low' : 'high');
    st.textContent = s.balanced ? t.panel.balanced : `${diff < 0 ? t.panel.tooLittle : t.panel.tooMuch} ${fmt(Math.abs(diff))} MW`;
  }
}

/** Show an overlay sheet; returns a function that closes it. */
function showSheet(html: string, actions: { label: string; primary?: boolean; onClick: () => void }[]) {
  const ov = $<HTMLElement>('#overlay');
  ov.innerHTML = `<div class="sheet">${html}<div class="actions"></div></div>`;
  const act = $<HTMLElement>('.actions', ov);
  for (const a of actions) {
    const b = document.createElement('button');
    b.textContent = a.label;
    if (a.primary) b.className = 'primary';
    b.onclick = (e) => { e.stopPropagation(); ov.hidden = true; a.onClick(); };
    act.appendChild(b);
  }
  ov.hidden = false;
}

export function overlayOpen(): boolean {
  return !$<HTMLElement>('#overlay').hidden;
}

export function showChapter(m: Mission, onStart: () => void, firstTime: boolean) {
  const legend = `<div class="legend">
    <span><i class="dot" style="background:var(--green)"></i>${t.kind.production}</span>
    <span><i class="dot" style="background:var(--orange)"></i>${t.panel.delivered}</span>
    <span><i class="dot" style="background:var(--yellow)"></i>${t.panel.missing}</span></div>`;
  showSheet(
    `<div class="kicker">${t.panel.mission} ${m.number}</div><h2>${m.title}</h2>${m.chapter.map((p) => `<p>${p}</p>`).join('')}${legend}`,
    [{ label: firstTime ? t.start.begin : t.start.continue, primary: true, onClick: onStart }],
  );
}

export function showComplete(onAgain: () => void, onContinue: () => void) {
  showSheet(
    `<p class="big">💡</p><h2 style="text-align:center">${t.complete.title}</h2><p style="text-align:center">${t.complete.text}</p>`,
    [
      { label: t.complete.again, onClick: onAgain },
      { label: t.complete.keepPlaying, primary: true, onClick: onContinue },
    ],
  );
}
