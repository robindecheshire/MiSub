import { SWIFT_SUBSCRIPTION_ORIGIN } from './adminLink.js';

const formats = { Clash: 'clash', V2Ray: 'base64', Shadowrocket: 'shadowrocket', Surge: 'surge', QuantumultX: 'quanx', Singbox: 'singbox', Surfboard: 'surfboard' };

// Only a validated, current SC subscription URL can become a client import URI.
// No redirects, third-party conversion services, or external asset tracking are used.
export function managedClientImport(format, address) {
    const key = formats[format];
    if (!key || typeof address !== 'string') return '';
    const prefix = SWIFT_SUBSCRIPTION_ORIGIN + '/s/';
    if (!address.startsWith(prefix) || !new RegExp('^[A-Za-z0-9_-]{43}\\?format=' + key + '$').test(address.slice(prefix.length))) return '';
    const url = encodeURIComponent(address);
    switch (format) {
        case 'Clash': return 'clash://install-config?url=' + url;
        case 'V2Ray': return 'v2rayng://install-sub?url=' + url;
        case 'Shadowrocket': return 'shadowrocket://add/sub://' + btoa(address) + '?remark=SC-Meter';
        case 'Surge': return 'surge:///install-config?url=' + url;
        case 'QuantumultX': return 'quantumult-x:///add-resource?remote-resource=' + encodeURIComponent(JSON.stringify({server_remote: [address + ', tag=Swift Cloud, enabled=true']}));
        case 'Singbox': return 'sing-box://import-remote-profile?url=' + url + '#Swift%20Cloud';
        case 'Surfboard': return 'surfboard:///install-config?url=' + url;
        default: return '';
    }
}