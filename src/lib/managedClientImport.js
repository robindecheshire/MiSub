import { SWIFT_SUBSCRIPTION_ORIGIN } from './adminLink.js';

const formats = { Clash: 'clash', V2Ray: 'base64', Shadowrocket: 'shadowrocket', Surge: 'surge' };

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
        default: return '';
    }
}