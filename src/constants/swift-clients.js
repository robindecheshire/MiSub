// Public, verified official client download catalog. The user's own configured
// entries remain in the existing list; stock entries are not dependent on KV.
export const SWIFT_CLIENTS = [
    { id: 'clash-verge-rev', name: 'Clash Verge Rev', icon: 'clash-verge-rev-official.png', platforms: ['windows','macos','linux'], url: 'https://github.com/clash-verge-rev/clash-verge-rev/releases', repo: 'clash-verge-rev/clash-verge-rev' },
    { id: 'clash-party', name: 'Clash Party', icon: 'clash-party-official.png', platforms: ['windows','macos','linux'], url: 'https://github.com/mihomo-party-org/clash-party/releases', repo: 'mihomo-party-org/clash-party' },
    { id: 'v2rayn', name: 'v2rayN', icon: 'v2rayn-official.png', platforms: ['windows','macos','linux'], url: 'https://github.com/2dust/v2rayN/releases', repo: '2dust/v2rayN' },
    { id: 'v2rayng', name: 'v2rayNG', icon: 'v2rayng-official.png', platforms: ['android'], url: 'https://github.com/2dust/v2rayNG/releases', repo: '2dust/v2rayNG' },
    { id: 'shadowrocket', name: 'Shadowrocket', icon: 'shadowrocket-official.jpg', platforms: ['ios'], url: 'https://apps.apple.com/us/app/shadowrocket/id932747118' },
    { id: 'surge', name: 'Surge', icon: 'surge-brand-official.png', platforms: ['ios','macos'], url: 'https://nssurge.com/' },
    { id: 'flclash', name: 'FlClash', icon: 'flclash-official.png', platforms: ['windows','macos','linux','android'], url: 'https://github.com/concord-net/FlClash/releases', repo: 'concord-net/FlClash' },
    { id: 'clashmi', name: 'ClashMI', icon: 'clashmi-official.png', platforms: ['windows','macos','linux','android','ios'], url: 'https://github.com/KaringX/clashmi/releases', repo: 'KaringX/clashmi' },
    { id: 'clashbox', name: 'ClashBox', icon: 'clashbox-official.png', platforms: ['harmonyos'], url: 'https://github.com/xiaobaigroup/ClashBox/releases', repo: 'xiaobaigroup/ClashBox' },
    { id: 'clash-meta-android', name: 'Clash Meta for Android', icon: 'clash-meta-android-official.png', platforms: ['android'], url: 'https://github.com/MetaCubeX/ClashMetaForAndroid/releases', repo: 'MetaCubeX/ClashMetaForAndroid' },
    { id: 'quantumultx', name: 'Quantumult X', icon: 'quantumultx-official.jpg', platforms: ['ios','macos'], url: 'https://apps.apple.com/us/app/quantumult-x/id1443988620' },
    { id: 'singbox', name: 'sing-box', icon: 'singbox-official.png', platforms: ['android','ios','macos','windows','linux'], url: 'https://sing-box.sagernet.org/clients/' },
    { id: 'surfboard', name: 'Surfboard', icon: 'surfboard-official.png', platforms: ['android'], url: 'https://github.com/getsurfboard/surfboard/releases', repo: 'getsurfboard/surfboard' },
].map(client => ({ ...client, icon: '/icons/clients/' + client.icon }));

const normalize = value => String(value || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function findSwiftClient(client) {
    const id = normalize(client?.id), name = normalize(client?.name);
    return SWIFT_CLIENTS.find(item => [normalize(item.id), normalize(item.name)].includes(id) ||
        [normalize(item.id), normalize(item.name)].includes(name));
}

export function swiftDownloads(configured = []) {
    // Known applications intentionally use the verified official download links.
    // Preserve extra compatible entries set by the website administrator.
    const extras = configured.filter(client => !findSwiftClient(client) &&
        /clash|^v2ray|^shadowrocket|^surge|quantumult|sing.?box|surfboard/i.test(client?.name || '') &&
        /^https:\/\//i.test(client?.url || ''));
    return [...SWIFT_CLIENTS, ...extras];
}
