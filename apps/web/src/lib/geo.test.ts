import { describe, expect, it } from 'vitest';
import { distanceM, distanceParts } from './geo';

describe('distance', () => {
  it('measures Tbilisi to Batumi', () => {
    expect(distanceM({ lat: 41.6938, lng: 44.8015 }, { lat: 41.6461, lng: 41.6405 }) / 1000).toBeCloseTo(262.7, 0);
  });
  it('is zero for the same point', () => expect(distanceM({ lat: 41.7, lng: 44.8 }, { lat: 41.7, lng: 44.8 })).toBe(0));
  it('reads naturally', () => {
    expect(distanceParts(3, 'ka')).toEqual(['m', '10']);
    expect(distanceParts(847, 'ka')).toEqual(['m', '850']);
    expect(distanceParts(999, 'ka')).toEqual(['km', '1']);
    expect(distanceParts(3240, 'ka')).toEqual(['km', '3,2']);
    expect(distanceParts(3240, 'en')).toEqual(['km', '3.2']);
    expect(distanceParts(262_700, 'ru')).toEqual(['km', '263']);
  });
});
