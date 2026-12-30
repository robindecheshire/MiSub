const cities = {
    JP: { en: 'Tokyo', zh: '东京' },
    US: { en: 'Oregon', zh: '俄勒冈' },
    SG: { en: 'Singapore', zh: '新加坡' }
};
export const managedNodeFlag = name => ({ JP: 'jp', US: 'us', SG: 'sg' })[String(name || '').split('-')[0]] || null;
export const managedRegionName = (code, locale = 'zh-CN') => cities[code]?.[locale.startsWith('en')?'en':'zh'] || code;
export function managedNodeName(name, locale = 'zh-CN') {
    name = String(name || '');
    const code = name.split('-')[0], city = cities[code];
    if (!city) return name;
    const suffix = name.slice(3).replace(new RegExp('^(?:'+city.en+'|'+city.zh+')(?:[- ·]+|$)', 'i'), '');
    const label = managedRegionName(code,locale);
    return suffix ? label + ' · ' + suffix : label;
}
