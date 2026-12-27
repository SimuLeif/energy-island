import { describe, expect, it } from 'vitest';
import { allocate, createGrid, NOMINAL_HZ, setSetpoint, setTurbine, step } from '../src/sim/grid';

const run = (s: ReturnType<typeof createGrid>, seconds: number, dt = 0.05) => {
  for (let t = 0; t < seconds; t += dt) step(s, dt);
};

describe('grid simulation', () => {
  it('stays at 50 Hz with nothing running', () => {
    const s = createGrid();
    run(s, 5);
    expect(s.frequencyHz).toBeCloseTo(NOMINAL_HZ, 5);
    expect(s.balanced).toBe(true);
  });

  it('shows undelivered demand when there is no production', () => {
    const s = createGrid();
    setSetpoint(s, 'housing', 15);
    run(s, 1);
    expect(s.delivered.housing).toBe(0);
    expect(s.undelivered.housing).toBe(15);
    expect(s.balanced).toBe(false);
    expect(s.frequencyHz).toBeLessThan(49.9);
  });

  it('delivers and balances when production matches demand', () => {
    const s = createGrid();
    setSetpoint(s, 'housing', 15);
    setSetpoint(s, 'wind', 15);
    run(s, 10);
    expect(s.delivered.housing).toBeCloseTo(15);
    expect(s.undelivered.housing).toBe(0);
    expect(s.balanced).toBe(true);
    expect(Math.abs(s.frequencyHz - 50)).toBeLessThan(0.1);
  });

  it('frequency rises on overproduction', () => {
    const s = createGrid();
    setSetpoint(s, 'housing', 10);
    setSetpoint(s, 'bio', 20);
    run(s, 5);
    expect(s.frequencyHz).toBeGreaterThan(50.5);
    expect(s.voltageV).toBeGreaterThan(230);
    expect(s.frequencyHz).toBeLessThanOrEqual(53);
  });

  it('turbines start one by one, take a moment, and depend on the wind', () => {
    const s = createGrid();
    s.windiness = 0.5;
    setTurbine(s, 0, true);
    step(s, 0.05);
    expect(s.output.wind).toBeGreaterThan(0);
    expect(s.output.wind).toBeLessThan(5);
    run(s, 5);
    expect(s.output.wind).toBeCloseTo(10);
    setTurbine(s, 2, true);
    run(s, 5);
    expect(s.output.wind).toBeCloseTo(20);
    s.windiness = 0;
    run(s, 5);
    expect(s.output.wind).toBeCloseTo(0);
  });

  it('clamps set points to station limits', () => {
    const s = createGrid();
    setSetpoint(s, 'hospital', 99);
    setSetpoint(s, 'wind', -5);
    expect(s.setpoint.hospital).toBe(10);
    expect(s.setpoint.wind).toBe(0);
  });

  it('shares a shortage proportionally or hospital first', () => {
    const demand = { housing: 20, factory: 20, hospital: 10 };
    const p = allocate(demand, 25, 'proportional');
    expect(p.housing).toBeCloseTo(10);
    expect(p.hospital).toBeCloseTo(5);
    const h = allocate(demand, 25, 'hospitalFirst');
    expect(h.hospital).toBeCloseTo(10);
    expect(h.housing).toBeCloseTo(7.5);
  });

  it('battery discharges into the grid and respects limits', () => {
    const s = createGrid({ battery: { connected: true, mode: 'manual', socMWh: 20, setpointMW: 50 } });
    run(s, 1);
    expect(s.battery.powerMW).toBe(20);
    expect(s.battery.socMWh).toBeLessThan(20);
  });

  it('connected battery balances a shortage automatically', () => {
    const s = createGrid({ battery: { connected: true } });
    setSetpoint(s, 'housing', 15);
    setSetpoint(s, 'wind', 10);
    run(s, 5);
    expect(s.battery.powerMW).toBeCloseTo(5);
    expect(s.delivered.housing).toBeCloseTo(15);
    expect(s.balanced).toBe(true);
    expect(s.stationMismatchMW).toBeCloseTo(-5);
  });

  it('connected battery charges from a surplus, max 20 MW', () => {
    const s = createGrid({ battery: { connected: true } });
    setSetpoint(s, 'bio', 30);
    run(s, 1);
    expect(s.battery.powerMW).toBeCloseTo(-20);
    expect(s.battery.socMWh).toBeGreaterThan(20);
    expect(s.balanced).toBe(false);
  });

  it('hydrogen fuel cell produces and empties the tank', () => {
    const s = createGrid();
    setSetpoint(s, 'hydrogen', 10);
    setSetpoint(s, 'housing', 10);
    run(s, 2);
    expect(s.hydrogen.powerMW).toBe(10);
    expect(s.delivered.housing).toBeCloseTo(10);
    expect(s.stationProductionMW).toBeCloseTo(10);
    expect(s.hydrogen.tankMWh).toBeLessThan(400);
  });

  it('electrolyser consumes and fills the tank, with losses both ways', () => {
    const s = createGrid({ hydrogen: { tankMWh: 100 } });
    setSetpoint(s, 'hydrogen', -50); // clamped to -30
    setSetpoint(s, 'wind', 30);
    // one simulated hour in one step
    step(s, 3600);
    expect(s.hydrogen.powerMW).toBe(-30);
    expect(s.demandMW).toBeCloseTo(30);
    expect(s.hydrogen.tankMWh).toBeCloseTo(100 + 30 * 0.65);
    // run the fuel cell for an hour: 30 MWh of electricity needs 30 / 0.55 MWh of hydrogen
    setSetpoint(s, 'hydrogen', 30);
    setSetpoint(s, 'wind', 0);
    step(s, 3600);
    expect(s.hydrogen.tankMWh).toBeCloseTo(100 + 30 * 0.65 - 30 / 0.55);
  });

  it('empty tank gives no fuel cell power', () => {
    const s = createGrid({ hydrogen: { tankMWh: 0 } });
    setSetpoint(s, 'hydrogen', 20);
    run(s, 1);
    expect(s.hydrogen.powerMW).toBe(0);
  });

  it('electrolyser takes power before consumers in a shortage', () => {
    const s = createGrid();
    setSetpoint(s, 'hydrogen', -10);
    setSetpoint(s, 'housing', 10);
    setSetpoint(s, 'wind', 10);
    run(s, 1);
    expect(s.delivered.housing).toBeCloseTo(0);
    expect(s.balanced).toBe(false);
  });

  it('disconnected battery does nothing', () => {
    const s = createGrid({ battery: { connected: false, setpointMW: 20 } });
    run(s, 1);
    expect(s.battery.powerMW).toBe(0);
    expect(s.battery.socMWh).toBe(20);
  });
});
