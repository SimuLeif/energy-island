// Simple line icons (24 x 24, drawn with the current text colour), so they
// look the same on every computer regardless of fonts.

const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;

export const ICONS = {
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>'),
  wind: svg('<path d="M12 12v10M9 22h6"/><circle cx="12" cy="10" r="1.6"/><path d="M12 8.4V2.5M13.4 10.8l5.1 2.9M10.6 10.8l-5.1 2.9"/>'),
  leaf: svg('<path d="M5 19c0-9 6-14 15-14 0 9-5 15-14 15"/><path d="M5 19 13 11"/>'),
  engine: svg('<rect x="3" y="8" width="13" height="10" rx="2"/><path d="M16 11h3l2 2v3h-5M7 8V5h5v3M7 13h5"/>'),
  battery: svg('<rect x="2" y="7" width="18" height="10" rx="2"/><path d="M22 11v2M6 10v4M10 10v4"/>'),
  hydrogen: svg('<path d="M4 6v12M10 6v12M4 12h6"/><path d="M14 13.5c0-1 .8-1.7 2-1.7s2 .7 2 1.6c0 .9-.7 1.4-1.4 2L14 18h4"/>'),
  house: svg('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-5h4v5"/>'),
  factory: svg('<path d="M3 20V10l5 3V10l5 3V10l5 3V4h3v16z"/><path d="M7 17h2M12 17h2"/>'),
  hospital: svg('<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M12 7v10M7 12h10"/>'),
  heatpump: svg('<rect x="2" y="5" width="20" height="14" rx="2"/><circle cx="9" cy="12" r="4"/><path d="M9 8v8M5 12h8M16 9h3M16 12h3M16 15h3"/>'),
  resistor: svg('<path d="M2 12h3l2-4 3 8 3-8 3 8 2-4h4"/>'),
  pylon: svg('<path d="M12 2 7 22M12 2l5 20M5 7h14M7 12h10M9 7l6 5M15 7l-6 5M8.5 16h7"/>'),
  hertz: svg('<path d="M2 12c2.5-7 5-7 7.5 0s5 7 7.5 0 3.5-5 5-3"/>'),
  volt: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>'),
  play: svg('<path d="M7 4v16l13-8z" fill="currentColor"/>'),
  bolt: svg('<path d="M13 2 4 14h7l-1 8 9-12h-7z" fill="currentColor"/>'),
};
