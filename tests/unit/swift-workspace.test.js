import { afterEach, expect, it, vi } from 'vitest';
import yaml from 'js-yaml';
import { swiftWorkspace } from '../../functions/modules/swift-workspace.js';

const endpoint = 'https://294815.xyz/api/swift/v1/workspace';
const first = 'a'.repeat(43);
const second = 'b'.repeat(43);
const request = (token, query = '') => new Request(endpoint + query, {
    headers: token ? { Authorization: 'Bearer ' + token } : {},
});

afterEach(() => vi.unstubAllGlobals());

it('loads only the authenticated subscription and never caches or accepts a target account', async () => {
    const fetchFeed = vi.fn(async (url) => {
        const token = new URL(url).pathname.split('/').at(-1);
        if (![first, second].includes(token)) return new Response(null, { status: 404 });
        const name = token === first ? 'first node' : 'second node';
        return new Response(yaml.dump({ proxies: [{ name, type: 'ss', password: name }] }));
    });
    vi.stubGlobal('fetch', fetchFeed);

    expect((await swiftWorkspace(request())).status).toBe(401);
    expect((await swiftWorkspace(request(first, '?account=second'))).status).toBe(400);
    expect(fetchFeed).not.toHaveBeenCalled();

    const [a, b] = await Promise.all([swiftWorkspace(request(first)), swiftWorkspace(request(second))]);
    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(a.headers.get('Cache-Control')).toBe('private, no-store');
    expect(b.headers.get('Vary')).toBe('Authorization');
    const [one, two] = await Promise.all([a.text(), b.text()]);
    expect(one).toContain('first node');
    expect(one).not.toContain('second node');
    expect(two).toContain('second node');
    expect(two).not.toContain('first node');
    expect(one + two).not.toContain(first);
    expect(one + two).not.toContain(second);
    expect((await swiftWorkspace(request('z'.repeat(43)))).status).toBe(403);
});

it('allows the full rule set but rejects oversized feeds', async () => {
    const config = 'proxies: [{name: Tokyo, type: ss}]\nrules:\n' +
        '  - DOMAIN-SUFFIX,sample.example.org,Proxy\n'.repeat(7627);
    vi.stubGlobal('fetch', vi.fn()
        .mockResolvedValueOnce(new Response(config))
        .mockResolvedValueOnce(new Response(config + ' '.repeat(512 * 1024))));
    const result = await swiftWorkspace(request(first));
    expect(result.status).toBe(200);
    expect(await result.text()).not.toContain('sample.example.org');
    expect((await swiftWorkspace(request(first))).status).toBe(502);
});
