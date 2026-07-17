import { describe, expect, it } from 'vitest';
import { calculateFuelPerformance, fleetAvailability, severityByDate, TODAY } from './utils';
import { seedData } from '../data/seed';

const isoAfter = (days: number) => {
  const value = new Date(TODAY);
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
};

describe('reglas de negocio', () => {
  it('calcula distancia y rendimiento de combustible', () => {
    expect(calculateFuelPerformance(48_000, 48_500, 35.8)).toEqual({ distance: 500, efficiency: 13.97 });
  });

  it('deja la primera carga sin rendimiento', () => {
    expect(calculateFuelPerformance(null, 48_000, 40)).toEqual({ distance: 0, efficiency: null });
  });

  it('rechaza una lectura regresiva', () => {
    expect(() => calculateFuelPerformance(48_000, 47_900, 35)).toThrow(/mayor/);
  });

  it('aplica semáforos de 30 días', () => {
    expect(severityByDate(isoAfter(-1))).toBe('red');
    expect(severityByDate(isoAfter(15))).toBe('yellow');
    expect(severityByDate(isoAfter(31))).toBe('green');
  });

  it('excluye bajas del cálculo de disponibilidad', () => {
    expect(fleetAvailability(seedData.vehicles)).toBeCloseTo(50);
  });
});
