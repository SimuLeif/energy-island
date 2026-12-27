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
    level: 'Nivå',
    levels: 'Nivåer',
    now: 'Just nu',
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
    readChapter: '📖 Läs igen',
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
    hoverLamps: 'Håll in musknappen och dra: höger = mer, vänster = mindre',
    hoverTurbine: 'Klicka för att starta eller stoppa vindkraftverket',
    hoverBattery: 'Klicka för att ansluta eller koppla från',
    batteryOn: 'Batteriet är anslutet: det jämnar ut skillnaden mellan produktion och förbrukning (högst 20 MW)',
    batteryOff: 'Batteriet är frånkopplat',
  },

  start: {
    begin: 'Börja',
    continue: 'Fortsätt',
  },

  complete: {
    title: 'Klart!',
    next: 'Nästa nivå',
    again: 'Spela igen',
    free: 'Prova fri lek',
  },

  guess: {
    kicker: 'Gissa först',
    left: '← Åt vänster (för lite el)',
    stays: '↑ Den står kvar',
    right: 'Åt höger (för mycket el) →',
    wasRight: 'Du gissade rätt!',
    wasWrong: 'Det blev inte som du gissade.',
  },

  lamps: {
    gives: 'GER EL',
    uses: 'ANVÄNDER EL',
    later: 'KOMMER SENARE',
    tooLittle: 'FÖR LITE EL',
    balanced: 'I BALANS',
    tooMuch: 'FÖR MYCKET EL',
    little: 'För lite',
    much: 'För mycket',
  },

  wind: {
    turbine: 'Vindkraftverk',
    running: 'snurrar',
    stopped: 'står still',
  },

  levels: {
    light: {
      title: 'Tänd byn',
      intro: [
        'Det är kväll på ön och alla fönster i byn är mörka. Ingen gör någon el.',
        'I mitten av parken står <b>kontrolltornet</b> med en stor visare. Håll ett öga på den när du provar dig fram.',
      ],
      start: {
        story: 'Byn är mörk. Människorna vill ha ljus, men ingen gör någon el.',
        goal: 'Gå till vindkraften och starta vindkraftverk tills visaren står rakt upp.',
      },
      learned: 'Lamporna i byn lyser bara så länge något gör el. När vi gör <b>lika mycket el som vi använder</b> står visaren rakt upp.',
    },
    tooMuch: {
      title: 'För mycket?',
      intro: [
        'Nu är det dag. Ett vindkraftverk snurrar, byn har el och visaren står rakt upp.',
        'Är mer el alltid bättre? Prova!',
      ],
      question: {
        text: 'Du startar ett vindkraftverk till, men ingen i byn använder mer el. Åt vilket håll går visaren?',
        explain: 'Nu görs det mer el än någon använder. Då går visaren åt höger.',
      },
      more: {
        story: 'Byn har redan all el den behöver.',
        goal: 'Starta ett vindkraftverk till och titta på visaren.',
      },
      back: {
        story: 'För mycket el är också ett problem. Maskiner i nätet snurrar för fort och kan gå sönder.',
        goal: 'Få tillbaka visaren till mitten.',
      },
      learned: 'För mycket el är lika fel som för lite. Visaren går åt <b>vänster</b> när det görs för lite och åt <b>höger</b> när det görs för mycket.',
    },
    coffee: {
      title: 'Morgonkaffe',
      intro: [
        'Det är tidig morgon och nätet är i balans. Snart vaknar byn.',
        'Vinden kan du inte skruva upp, men nu får du hjälp av <b>biokraften</b>. Där eldar man flis, och du bestämmer hur mycket.',
      ],
      question: {
        text: 'Snart går alla till jobbet och skolan. De släcker lampor och stänger av spisen. Åt vilket håll går visaren?',
        explain: 'Byn använder mindre el, men du gör lika mycket som förut. Då blir det för mycket.',
      },
      wake: {
        story: 'Byn vaknar! Kaffet bryggs, lamporna tänds och någon duschar varmt.',
        goal: 'Gör lika mycket el som byn använder. Biokraften kan du ändra lite i taget.',
      },
      work: {
        story: 'Alla har gått till jobbet och skolan. Byn använder mindre el.',
        goal: 'Få nätet i balans igen.',
      },
      learned: 'Hur mycket el som används ändras hela tiden, och då måste också <b>det som görs ändras</b>. Det jobbet pågår dygnet runt i ett riktigt elnät.',
    },
    free: {
      short: 'Fri lek',
      title: 'Fri lek med MW',
      intro: [
        'Här styr du alla stationer och ser hur mycket varje station gör eller använder, i <b>megawatt (MW)</b>.',
        'Förbrukningen bestämmer du också själv. Batteriet ansluter du med spaken, och vätgasen kan både ge el (höger) och ta el (vänster).',
      ],
    },
  },
};

export type Strings = typeof sv;
export const t = sv;

/** Format a number the Swedish way (decimal comma). */
export function fmt(v: number, decimals = 1): string {
  return v.toFixed(decimals).replace('.', ',');
}
