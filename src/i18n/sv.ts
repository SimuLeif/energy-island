// All Swedish text in one place, so English can be added later as en.ts.

import type { StationId } from '../sim/stations';

export const sv = {
  gameTitle: 'Energiön',
  subtitle: 'Ålands energilabb',

  stations: {
    wind: 'Vindkraft',
    solar: 'Solceller',
    hydrogen: 'Vätgas',
    bio: 'Biokraft',
    housing: 'Bostäder',
    factory: 'Fabrik',
    hospital: 'Sjukhus',
    battery: 'Batteri',
  } satisfies Record<StationId, string>,

  kind: {
    production: 'Produktion',
    consumption: 'Förbrukning',
    storage: 'Lager',
  },

  panel: {
    mission: 'Uppdrag',
    goals: 'Mål',
    grid: 'Elnätet',
    production: 'Produktion',
    consumption: 'Förbrukning',
    delivered: 'Levererat',
    missing: 'Saknas',
    frequency: 'Frekvens',
    voltage: 'Spänning',
    balance: 'Balans',
    balanced: 'I balans',
    tooMuch: 'Överskott',
    tooLittle: 'Underskott',
    readChapter: '📖 Läs kapitlet',
    restart: '↺ Börja om',
    quality: 'Grafik',
    qualityNames: { auto: 'Auto', fast: 'Snabb', sharp: 'Skarp' },
    seconds: 's',
    done: 'Klart!',
  },

  gridSign: {
    title: 'ELNÄTET',
    production: 'PRODUKTION',
    consumption: 'FÖRBRUKNING',
    hz: 'Hz',
    volt: 'V',
  },

  hydrogen: {
    fuelCell: 'bränslecell',
    electrolyser: 'elektrolys',
    idle: 'vilar',
    tank: 'tank',
  },

  battery: {
    connected: 'ANSLUTET',
    disconnected: 'FRÅNKOPPLAT',
  },

  help: {
    locked: 'W A S D går · Shift springer · musen tittar · håll in musknappen på ett reglage och dra · Esc släpper musen',
    unlocked: 'Klicka i vyn för att gå runt',
    grabbing: 'Dra musen åt höger/vänster · släpp knappen när du är klar',
    hoverSlider: 'Håll in musknappen och dra · scroll = ±0,5 MW',
    hoverBattery: 'Klicka för att ansluta eller koppla från',
    batteryOn: 'Batteriet är anslutet: det jämnar ut skillnaden mellan produktion och förbrukning (högst 20 MW)',
    batteryOff: 'Batteriet är frånkopplat',
  },

  start: {
    begin: 'Starta uppdraget',
    continue: 'Fortsätt',
    clickToPlay: 'Klicka i vyn för att börja gå',
  },

  complete: {
    title: 'Uppdraget klart!',
    text: 'Bostäderna har ström och nätet är i balans. Bra jobbat!',
    again: 'Spela igen',
    keepPlaying: 'Fortsätt utforska',
  },

  missions: {
    m1: {
      title: 'Tänd bostäderna',
      summary: 'Ge bostäderna el och håll nätet i balans.',
      chapter: [
        'Elnätet på ön har en enkel regel: <b>det som produceras måste användas i samma ögonblick</b>. Det finns inget lager i ledningarna.',
        'Om förbrukningen är större än produktionen sjunker nätets frekvens under 50 Hz, och en del av förbrukningen kan inte få el. Den syns som <span class="c-yellow">blinkande gult</span> på marken.',
        'Om produktionen är större än förbrukningen stiger frekvensen över 50 Hz. Visarna på elnätsskylten i mitten av parken visar hur det går.',
        '<b>Grönt</b> på marken är produktion på väg in i nätet. <span class="c-orange">Orange</span> är el som faktiskt kommer fram till en förbrukare.',
        '<b>Vätgasen</b> kan både ge och ta el. Dra reglaget åt höger så gör bränslecellen el av vätgas från tanken. Dra det åt vänster så använder elektrolysören el för att fylla tanken. Det mesta av energin går förlorad på vägen, men vätgasen kan lagras länge.',
        '<b>Batteriet</b> kan du ansluta och koppla från med spaken. När det är anslutet jämnar det ut skillnaden åt dig, så länge det räcker (högst 20 MW). Det är bra att veta, men i det här uppdraget ska kraftverken klara balansen själva.',
        'I det här uppdraget ska du tända bostäderna: höj förbrukningen där, starta ett kraftverk och få produktion och förbrukning lika stora.',
      ],
      goals: {
        demand: 'Höj förbrukningen i bostäderna till minst 10 MW',
        delivered: 'Starta kraftverk så att bostäderna får minst 10 MW',
        hold: 'Få kraftverken att producera lika mycket som förbrukningen i 10 sekunder (±0,5 MW). Batteriet räknas inte.',
      },
    },
  },
};

export type Strings = typeof sv;
export const t = sv;

/** Format a number the Swedish way (decimal comma). */
export function fmt(v: number, decimals = 1): string {
  return v.toFixed(decimals).replace('.', ',');
}
