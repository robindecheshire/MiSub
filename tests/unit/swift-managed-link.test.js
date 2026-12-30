import { mount, RouterLinkStub, flushPromises } from '@vue/test-utils';
import QRCode from 'qrcode';
import { createPinia } from 'pinia';
import { describe, expect, it } from 'vitest';
import SwiftManagedLink from '../../src/components/SwiftManagedLink.vue';
import { SWIFT_SUBSCRIPTION_ORIGIN } from '../../src/lib/adminLink.js';
import { managedClientImport } from '../../src/lib/managedClientImport.js';
import { createI18n } from '../../src/i18n/index.js';

const link = SWIFT_SUBSCRIPTION_ORIGIN + '/s/' + 'a'.repeat(43);
const nextLink = SWIFT_SUBSCRIPTION_ORIGIN + '/s/' + 'b'.repeat(43);
const view = (props, locale = 'zh-CN') => mount(SwiftManagedLink, {
    props, global: { plugins: [createPinia(), createI18n({initialLocale: locale})], stubs: {RouterLink: RouterLinkStub} },
});

describe('integrated managed link card', () => {
    it('renders the authentic bundled brand artwork rather than generic client placeholders', () => {
        const wrapper = view({subscription: link, active: true});
        const grid = wrapper.get('[data-testid="managed-format-grid"]');
        expect(grid.classes()).toContain('flex');
        expect(grid.classes()).toContain('flex-wrap');
        expect(grid.findAll('a')).toHaveLength(7);
        expect(grid.findAll('a').every(button => button.classes().includes('flex-none') && !button.classes().includes('w-full'))).toBe(true);
        for (const [id, filename] of [['Clash','clash-reference.webp'], ['QuantumultX','quantumultx-reference.webp'], ['Singbox','singbox-reference.svg'], ['Surfboard','surfboard-reference.svg'], ['V2Ray','v2rayng-official.png'], ['Shadowrocket','shadowrocket-reference.webp'], ['Surge','surge-reference.svg']]) {
            expect(wrapper.get('[data-format='+id+'] img').attributes('src')).toBe('/icons/clients/'+filename);
        }
        wrapper.unmount();
    });
    it('encodes the own Clash-format address for the official desktop scheme, without launching a client', () => {
        const clash = link + '?format=clash';
        const uri = new URL(managedClientImport('Clash', clash));
        expect(uri.protocol).toBe('clash:');
        expect(uri.hostname).toBe('install-config');
        expect(uri.searchParams.get('url')).toBe(clash);
        expect(managedClientImport('V2Ray', link+'?format=base64')).toBe('v2rayng://install-sub?url='+encodeURIComponent(link+'?format=base64'));
        expect(managedClientImport('Shadowrocket', link+'?format=shadowrocket')).toBe('shadowrocket://add/sub://'+btoa(link+'?format=shadowrocket')+'?remark=SC-Meter');
        expect(managedClientImport('Surge', link+'?format=surge')).toBe('surge:///install-config?url='+encodeURIComponent(link+'?format=surge'));
        const qx = new URL(managedClientImport('QuantumultX', link+'?format=quanx'));
        expect(JSON.parse(qx.searchParams.get('remote-resource')).server_remote).toEqual([link+'?format=quanx, tag=Swift Cloud, enabled=true']);
        expect(new URL(managedClientImport('Singbox', link+'?format=singbox')).searchParams.get('url')).toBe(link+'?format=singbox');
        expect(new URL(managedClientImport('Surfboard', link+'?format=surfboard')).searchParams.get('url')).toBe(link+'?format=surfboard');
        expect(managedClientImport('QuantumultX', link+'?format=clash')).toBe('');
        expect(managedClientImport('Clash', link+'?format=base64')).toBe('');
        expect(managedClientImport('universal', link)).toBe('');
        expect(managedClientImport('Clash', 'https://example.org/s/'+'a'.repeat(43)+'?format=clash')).toBe('');
    });
    it('opens the dedicated scheme directly and keeps manual fallback scoped to the clicked client', async () => {
        const wrapper = view({subscription: link, active: true});
        expect(wrapper.get('textarea').element.value).toBe(link);
        await flushPromises();
        const svg = await QRCode.toString(link, { type: 'svg', width: 180, margin: 2, errorCorrectionLevel: 'M' });
        expect(wrapper.get('[data-testid="managed-inline-qr"]').attributes('src')).toBe('data:image/svg+xml;base64,' + btoa(svg));
        expect(wrapper.find('[data-testid="managed-base-copy"]').exists()).toBe(true);
        await wrapper.get('[data-testid="managed-base-qr"]').trigger('click');
        expect(wrapper.emitted('qrcode').at(-1)[0]).toBe(link);
        expect(wrapper.find('[data-format="universal"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-import"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-copy-link"]').exists()).toBe(false);
        const button = wrapper.get('[data-format="Shadowrocket"]');
        const expected = link + '?format=shadowrocket';
        expect(button.element.tagName).toBe('A');
        expect(button.attributes('href')).toBe(managedClientImport('Shadowrocket', expected));
        button.element.addEventListener('click', e => e.preventDefault());
        await button.trigger('click');
        await wrapper.get('[data-testid="managed-qr-link"]').trigger('click');
        expect(wrapper.emitted('qrcode').at(-1)[0]).toBe(expected);
        await wrapper.setProps({subscription: nextLink});
        expect(wrapper.get('textarea').element.value).toBe(nextLink);
        await flushPromises();
        const nextSvg = await QRCode.toString(nextLink, { type: 'svg', width: 180, margin: 2, errorCorrectionLevel: 'M' });
        expect(wrapper.get('[data-testid="managed-inline-qr"]').attributes('src')).toBe('data:image/svg+xml;base64,' + btoa(nextSvg));
        expect(wrapper.find('[data-testid="managed-copy-link"]').exists()).toBe(false);
        expect(wrapper.get('[data-format="Shadowrocket"]').attributes('href')).toBe(managedClientImport('Shadowrocket', nextLink + '?format=shadowrocket'));
        wrapper.unmount();
    });
    it('never renders or copies a stale, unavailable or untrusted address', async () => {
        const wrapper = view({subscription: link, active: false, loading: true});
        expect(wrapper.html()).not.toContain(link);
        expect(wrapper.find('[data-format]').exists()).toBe(false);
        expect(wrapper.find('textarea').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-base-copy"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-copy-link"]').exists()).toBe(false);
        await wrapper.setProps({active: true, subscription: 'https://example.org/s/' + 'a'.repeat(43)});
        expect(wrapper.find('[data-format]').exists()).toBe(false);
        await wrapper.setProps({subscription: link});
        const button = wrapper.get('[data-format="Clash"]');
        expect(button.attributes('href')).toBe(managedClientImport('Clash', link+'?format=clash'));
        button.element.addEventListener('click', e => e.preventDefault());
        await button.trigger('click');
        expect(wrapper.find('[data-testid="managed-qr-link"]').exists()).toBe(true);
        await wrapper.setProps({active: false});
        expect(wrapper.html()).not.toContain(link);
        expect(wrapper.find('[data-format]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-inline-qr"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-qr-link"]').exists()).toBe(false);
        wrapper.unmount();
    });
    it('translates the single component into English', () => {
        const wrapper = view({subscription: link, active: true}, 'en-US');
        expect(wrapper.get('[data-testid="managed-format-grid"]').attributes('aria-label')).toBe('Quick import to a client');
        expect(wrapper.text()).not.toContain('Quick import to a client');
        expect(wrapper.text()).not.toContain('Scan to import the subscription');
        expect(wrapper.text()).not.toContain('Universal');
        expect(wrapper.text()).not.toContain('dashboard.linkCard');
        wrapper.unmount();
    });
});