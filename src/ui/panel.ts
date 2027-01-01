// The left game panel (HTML/CSS): choice of level, the current step and, once
// numbers are introduced, the state of the grid. Plus the story banner in the
// view and the sheets on top of it (introduction, guess, level done).

import type { GridState } from '../sim/grid';
import type { Level, Question } from '../missions/types';
import type { LevelRunner } from '../missions/runner';
import { fmt, t } from '../i18n/sv';

const $ = <T extends HTMLElement>(sel: string, root: ParentNode = document) => root.querySelector(sel) as T;

export type Quality = 'auto' | 'fast' | 'sharp';

export interface PanelCallbacks {
  onLevel: (id: string) => void;
  onIntro: () => void;
  onRestart: () => void;
  onQuality: () => Quality;
}

export class GamePanel {
  private el = $<HTMLElement>('#panel');
  private banner = $<HTMLElement>('#story');
  private level!: Level;
  private stepKey = '';
  private shown = -1;
  private gridAt = 0;
  private held = '';

  constructor(private levels: Level[], cb: PanelCallbacks, private quality: Quality) {
    this.el.innerHTML = `
      <div class="brand"><h1>${t.gameTitle}</h1><span>${t.subtitle}</span></div>
      <section class="card">
        <h2>${t.panel.levels}</h2>
        <div class="levels">${levels.map((l) => `<button data-level="${l.id}" title="${l.title}">${l.short}</button>`).join('')}</div>
        <p class="mission-title"></p>
      </section>
      <section class="card" data-c="steps">
        <h2>${t.panel.now}</h2>
        <ul class="goals"></ul>
      </section>
      <section class="card" data-c="grid">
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
        <button data-b="intro">${t.panel.readChapter}</button>
        <button data-b="restart">${t.panel.restart}</button>
        <button data-b="quality"></button>
      </div>`;
    const click = (sel: string, fn: () => void) => {
      const b = $<HTMLButtonElement>(sel, this.el);
      b.onclick = () => { b.blur(); fn(); };
    };
    for (const l of levels) click(`[data-level=${l.id}]`, () => cb.onLevel(l.id));
    click('[data-b=intro]', cb.onIntro);
    click('[data-b=restart]', cb.onRestart);
    click('[data-b=quality]', () => { this.quality = cb.onQuality(); this.shown = -1; });
  }

  setLevel(level: Level, done: Set<string>): void {
    this.level = level;
    this.stepKey = '';
    for (const l of this.levels) {
      const b = $<HTMLElement>(`[data-level=${l.id}]`, this.el);
      b.classList.toggle('current', l.id === level.id);
      b.classList.toggle('done', done.has(l.id));
    }
    $<HTMLElement>('.mission-title', this.el).textContent = level.title;
    $<HTMLElement>('[data-c=steps]', this.el).hidden = level.steps.length === 0;
    $<HTMLElement>('[data-c=grid]', this.el).hidden = level.look !== 'mw';
  }

  /** Graphics button text; shows the resolution when it is below 100 %. */
  showSharpness(share: number): void {
    if (share === this.shown) return;
    this.shown = share;
    $<HTMLElement>('[data-b=quality]', this.el).textContent =
      `${t.panel.quality}: ${t.panel.qualityNames[this.quality]}${share < 1 ? ` (${Math.round(share * 100)} %)` : ''}`;
  }

  update(s: GridState, runner: LevelRunner): void {
    this.updateSteps(runner);
    // numbers that change faster than this cannot be read anyway
    const now = performance.now();
    if (this.level.look === 'mw' && now - this.gridAt > 200) {
      this.gridAt = now;
      this.updateGrid(s);
    }
  }

  private updateSteps(r: LevelRunner): void {
    const step = r.step, fb = r.feedback;
    const playing = !!step && r.phase === 'play';
    const key = [r.index, r.phase, !!fb].join();
    if (key !== this.stepKey) {
      this.stepKey = key;
      this.held = '';
      // Only finished steps and the current one: what comes next is a surprise.
      const visible = this.level.steps.slice(0, r.index + (playing ? 1 : 0));
      $<HTMLElement>('.goals', this.el).innerHTML = visible.map((g, i) => {
        const done = i < r.index;
        return `<li class="goal ${done ? 'done' : 'active'}"><span class="box">${done ? '✓' : ''}</span><span class="text">${g.goal}</span>${done ? '' : '<div class="hold"><div></div></div>'}</li>`;
      }).join('');
      this.banner.hidden = !playing;
      if (playing) {
        this.banner.innerHTML = `<p>${step.story}</p><p class="todo">${step.goal}</p>` +
          (fb ? `<p class="feedback ${fb.right ? 'right' : ''}"><b>${fb.right ? t.guess.wasRight : t.guess.wasWrong}</b> ${fb.text}</p>` : '') +
          '<div class="hold"><div></div></div>';
      }
    }
    if (!playing) return;
    const share = `${Math.round(Math.min(1, r.held / step.holdSeconds) * 200) / 2}%`;
    if (share === this.held) return;
    this.held = share;
    for (const bar of [this.el.querySelector('.goal.active .hold > div'), this.banner.querySelector('.hold > div')]) {
      if (bar) (bar as HTMLElement).style.width = share;
    }
  }

  private updateGrid(s: GridState): void {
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

interface Action { label: string; primary?: boolean; onClick: () => void }

/** Show a sheet over the view with one or more buttons. */
function showSheet(html: string, actions: Action[], stacked = false) {
  const ov = $<HTMLElement>('#overlay');
  ov.innerHTML = `<div class="sheet">${html}<div class="actions ${stacked ? 'stacked' : ''}"></div></div>`;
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

const kicker = (l: Level) => (l.steps.length ? `<div class="kicker">${t.panel.level} ${l.short}</div>` : '');

export function showIntro(l: Level, onStart: () => void, firstTime: boolean) {
  showSheet(
    `${kicker(l)}<h2>${l.title}</h2>${l.intro.map((p) => `<p>${p}</p>`).join('')}`,
    [{ label: firstTime ? t.start.begin : t.start.continue, primary: true, onClick: onStart }],
  );
}

export function showGuess(q: Question, onAnswer: (i: number) => void) {
  showSheet(
    `<div class="kicker">${t.guess.kicker}</div><h2 class="question">${q.text}</h2>`,
    [t.guess.left, t.guess.stays, t.guess.right].map((label, i) => ({ label, onClick: () => onAnswer(i) })),
    true,
  );
}

export function showDone(l: Level, next: Level | undefined, onAgain: () => void, onNext: () => void) {
  showSheet(
    `<p class="big">💡</p><h2 style="text-align:center">${t.complete.title}</h2><p>${l.learned}</p>`,
    [
      { label: t.complete.again, onClick: onAgain },
      ...(next ? [{ label: next.steps.length ? t.complete.next : t.complete.free, primary: true, onClick: onNext }] : []),
    ],
  );
}
