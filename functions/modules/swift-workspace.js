import yaml from 'js-yaml';

const feedOrigin = 'https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446';
// A full Clash export with regional rules currently takes about 300 KiB.
const maxFeedBytes = 512 * 1024;

function reply(status, body = {}) {
    return Response.json(body, {
        status,
        headers: { 'Cache-Control': 'private, no-store', Vary: 'Authorization' },
    });
}

export async function swiftWorkspace(request) {
    if (request.method !== 'GET') return reply(405);
    const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('Authorization') ?? '');
    if (!match) return reply(401);
    if (new URL(request.url).search) return reply(400);

    // The feed authorizes this exact subscription. No account IDs or shared MiSub data are used.
    try {
        const res = await fetch(feedOrigin + '/s/' + match[1] + '?format=clash', {
            redirect: 'manual',
            headers: { 'Cache-Control': 'no-store', Origin: 'https://294815.xyz' },
            cf: { cacheTtl: -1 },
            signal: AbortSignal.timeout(8500),
        });
        if (res.status === 404) return reply(403);
        if (!res.ok || !res.body) return reply(502);
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let size = 0;
        let source = '';
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            size += value.byteLength;
            if (size > maxFeedBytes) {
                await reader.cancel();
                return reply(502);
            }
            source += decoder.decode(value, { stream: true });
        }
        const { proxies } = yaml.load(source + decoder.decode()) ?? {};
        if (!Array.isArray(proxies) || !proxies.length || !proxies.every(
            (node) => typeof node?.name === 'string' && typeof node.type === 'string'
        )) return reply(502);
        return reply(200, { nodes: proxies.map((node) => ({
            name: node.name,
            type: node.type,
            clash: yaml.dump({ proxies: [node] }, { noRefs: true }),
        })) });
    } catch {
        return reply(502);
    }
}
