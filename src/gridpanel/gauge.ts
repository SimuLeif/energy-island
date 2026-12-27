// An analog meter drawn on a canvas. Used by the control tower and by the
// small frequency meters on each station sign.

export interface GaugeOptions {
  cx: number;
  cy: number;
  r: number;
  value: number;
  min: number;
  max: number;
  nominal: number;
  unit: string;
  /** Half-width of the green band around nominal. */
  okBand: number;
  /** Draw number labels on the scale. */
  labels?: boolean;
  /** Scale factor for line widths and text. */
  k?: number;
  /** No numbers: just yellow (too little), green (balance) and orange (too much). */
  simple?: boolean;
  /** Decimals on the scale labels (default 0). */
  decimals?: number;
  /** Number of labelled steps on each side of nominal (default 6 over the whole scale). */
  steps?: number;
}

export function drawGauge(g: CanvasRenderingContext2D, o: GaugeOptions): void {
  const { cx, cy, r, min, max, nominal, okBand } = o;
  const k = o.k ?? 1;
  g.save();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(cx, cy, r + 10 * k, 0, Math.PI * 2); g.fill();
  g.lineWidth = 6 * k; g.strokeStyle = '#3d4248'; g.stroke();
  const span = Math.PI * 0.75; // ±135°
  const ang = (x: number) => -Math.PI / 2 + ((x - nominal) / (max - min)) * 2 * span;
  if (o.simple) {
    const band = r * 0.26, rr = r - band / 2 - 2 * k;
    g.lineWidth = band;
    for (const [from, to, color] of [
      [min, nominal - okBand, '#ffd23a'], [nominal - okBand, nominal + okBand, '#35b45f'], [nominal + okBand, max, '#f08a24'],
    ] as const) {
      g.strokeStyle = color;
      g.beginPath(); g.arc(cx, cy, rr, ang(from), ang(to)); g.stroke();
    }
    drawNeedle(g, cx, cy, r, ang(Math.min(max, Math.max(min, o.value))), 0.06);
    g.restore();
    return;
  }
  // green band around nominal, orange far away from it
  g.lineWidth = 18 * k;
  g.strokeStyle = '#7cc47f';
  g.beginPath(); g.arc(cx, cy, r - 16 * k, ang(nominal - okBand), ang(nominal + okBand)); g.stroke();
  g.strokeStyle = '#e2a24f';
  g.beginPath(); g.arc(cx, cy, r - 16 * k, ang(min), ang(nominal - okBand * 6)); g.stroke();
  g.beginPath(); g.arc(cx, cy, r - 16 * k, ang(nominal + okBand * 6), ang(max)); g.stroke();
  // ticks
  g.strokeStyle = '#2b2f33';
  g.fillStyle = '#2b2f33';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `700 ${Math.round(r * 0.19)}px "Segoe UI", Roboto, Arial, sans-serif`;
  const steps = o.steps ?? 6;
  for (let i = 0; i <= steps * 2; i++) {
    const x = min + ((max - min) * i) / (steps * 2);
    const a = ang(x);
    const major = i % 2 === 0;
    const len = (major ? 0.22 : 0.15) * r;
    g.lineWidth = (major ? 4 : 2) * k;
    g.beginPath();
    g.moveTo(cx + Math.cos(a) * (r - len), cy + Math.sin(a) * (r - len));
    g.lineTo(cx + Math.cos(a) * (r - 3 * k), cy + Math.sin(a) * (r - 3 * k));
    g.stroke();
    if (major && o.labels !== false) g.fillText(x.toFixed(o.decimals ?? 0).replace('.', ','), cx + Math.cos(a) * r * 0.61, cy + Math.sin(a) * r * 0.61);
  }
  g.font = `700 ${Math.round(r * 0.2)}px system-ui, sans-serif`;
  g.fillText(o.unit, cx, cy + r * 0.45);
  drawNeedle(g, cx, cy, r, ang(Math.min(max, Math.max(min, o.value))), 0.045);
  g.restore();
}

function drawNeedle(g: CanvasRenderingContext2D, cx: number, cy: number, r: number, a: number, width: number): void {
  g.strokeStyle = '#c8322a';
  g.lineWidth = Math.max(3, r * width);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - Math.cos(a) * r * 0.12, cy - Math.sin(a) * r * 0.12);
  g.lineTo(cx + Math.cos(a) * (r * 0.9), cy + Math.sin(a) * (r * 0.9));
  g.stroke();
  g.fillStyle = '#2b2f33';
  g.beginPath(); g.arc(cx, cy, r * (width + 0.035), 0, Math.PI * 2); g.fill();
}
