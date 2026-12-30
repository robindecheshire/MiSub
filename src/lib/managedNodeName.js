export const managedNodeFlag = name => ({ JP: 'jp', US: 'us', SG: 'sg' })[String(name || '').split('-')[0]] || null;
export function managedNodeName(name) {
    name = String(name || '');
    const city = { JP: 'Tokyo', US: 'Oregon', SG: 'Singapore' }[name.split('-')[0]];
    if (!city) return name;
    const suffix = name.slice(3).replace(new RegExp('^'+city+'(?:[- ·]+|$)', 'i'), '');
    return suffix ? city + ' · ' + suffix : city;
}
