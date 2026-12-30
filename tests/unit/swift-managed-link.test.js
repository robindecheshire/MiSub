import { mount, RouterLinkStub } from '@vue/test-utils';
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
        expect(grid.classes()).toContain('grid');
        expect(grid.classes()).toContain('min-[350px]:grid-cols-2');
        expect(grid.findAll('button')).toHaveLength(8);
        expect(grid.findAll('button').every(button => button.classes().includes('w-full'))).toBe(true);
        for (const [id, filename] of [['Clash','clash-original.png'], ['QuantumultX','quantumultx-official.jpg'], ['Singbox','singbox-official.png'], ['Surfboard','surfboard-official.png'], ['V2Ray','v2rayng-official.png'], ['Shadowrocket','shadowrocket-official.jpg'], ['Surge','surge-official.jpg']]) {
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
    it('keeps display, QR and copy on the same current client format', async () => {
        const wrapper = view({subscription: link, active: true});
        expect(wrapper.get('textarea').element.value).toBe(link);
        await wrapper.get('[data-format="Shadowrocket"]').trigger('click');
        const expected = link + '?format=shadowrocket';
        expect(wrapper.get('textarea').element.value).toBe(expected);
        expect(wrapper.get('[data-testid="managed-import"]').text()).toContain('Shadowrocket');
        await wrapper.get('[data-testid="managed-qr-link"]').trigger('click');
        expect(wrapper.emitted('qrcode').at(-1)[0]).toBe(expected);
        await wrapper.setProps({subscription: nextLink});
        expect(wrapper.get('textarea').element.value).toBe(nextLink + '?format=shadowrocket');
        expect(wrapper.html()).not.toContain(link);
        await wrapper.get('[data-format="universal"]').trigger('click');
        expect(wrapper.find('[data-testid="managed-import"]').exists()).toBe(false);
        expect(wrapper.get('textarea').element.value).toBe(nextLink);
        wrapper.unmount();
    });
    it('never renders or copies a stale, unavailable or untrusted address', async () => {
        const wrapper = view({subscription: link, active: false, loading: true});
        expect(wrapper.html()).not.toContain(link);
        expect(wrapper.find('textarea').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-copy-link"]').exists()).toBe(false);
        await wrapper.setProps({active: true, subscription: 'https://example.org/s/' + 'a'.repeat(43)});
        expect(wrapper.find('textarea').exists()).toBe(false);
        await wrapper.setProps({subscription: link});
        await wrapper.get('[data-format="Clash"]').trigger('click');
        expect(wrapper.find('[data-testid="managed-import"]').exists()).toBe(true);
        await wrapper.setProps({active: false});
        expect(wrapper.html()).not.toContain(link);
        expect(wrapper.find('[data-testid="managed-import"]').exists()).toBe(false);
        expect(wrapper.find('[data-testid="managed-qr-link"]').exists()).toBe(false);
        wrapper.unmount();
    });
    it('translates the single component into English', () => {
        const wrapper = view({subscription: link, active: true}, 'en-US');
        expect(wrapper.text()).toContain('Universal');
        expect(wrapper.text()).toContain('Private link');
        expect(wrapper.text()).not.toContain('dashboard.linkCard');
        wrapper.unmount();
    });
});