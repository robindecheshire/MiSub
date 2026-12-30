import { describe, expect, it } from 'vitest';
import { formatTraffic, niceTrafficMax, trafficPath, trafficTicks } from '../../src/lib/trafficChart.js';
import { managedNodeName, managedRegionName } from '../../src/lib/managedNodeName.js';
describe('traffic chart display mathematics', () => {
    it('formats real bytes and decimal rates, and chooses a scale above the peak', () => {
        expect(formatTraffic(950, true)).toBe('950 B/s');
        expect(formatTraffic(167348, true)).toBe('167.35 KB/s');
        expect(niceTrafficMax(480000)).toBe(500000);
        expect(niceTrafficMax(78310000)).toBeGreaterThanOrEqual(78310000);
    });
    it('smooths through measured points and clamps cubic control points to adjacent bounds', () => {
        const path = trafficPath([[0,10],[10,20],[20,4],[30,30]]);
        expect(path).toContain('10.00,20.00');
        expect(path).toContain('20.00,4.00');
        expect(path).toMatch(/30.00,30.00$/);
        expect((path.match(/ C/g)||[]).length).toBe(3);
        expect(trafficPath([[0,1],[2,3]],false)).toBe('M0.00,1.00 L2.00,3.00');
        expect(trafficTicks(100,700,600).every(n=>n>=100&&n<=700)).toBe(true);
    });
    it('renders city names in the selected locale without changing protocol suffixes', () => {
        expect(managedRegionName('JP','zh-CN')).toBe('东京');
        expect(managedRegionName('US','en-US')).toBe('Oregon');
        expect(managedNodeName('JP-Tokyo-VLESS','zh-CN')).toBe('东京 · VLESS');
        expect(managedNodeName('SG-Singapore-HY2','en-US')).toBe('Singapore · HY2');
    });
});
