import { expect, it, vi, afterEach } from 'vitest';
import { createPinia, setActivePinia } from 'pinia';
import { useSessionStore } from '../../src/stores/session.js';
import { endMemberWorkspace, startMemberWorkspace } from '../../src/stores/member-workspace.js';
import router, { configureAuthGuard } from '../../src/router/index.js';
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils';
import { existsSync } from 'node:fs';
import HelpView from '../../src/views/HelpView.vue';
import { SWIFT_CLIENTS, swiftDownloads, findSwiftClient } from '../../src/constants/swift-clients.js';
import { handleClientRequest } from '../../functions/modules/handlers/client-handler.js';

it('has 13 distinct verified built-in clients and local original art', () => {
    expect(SWIFT_CLIENTS).toHaveLength(13);
    expect(new Set(SWIFT_CLIENTS.map(c=>c.id)).size).toBe(13);
    for (const c of SWIFT_CLIENTS) {
        expect(c.url.startsWith('https://')).toBe(true);
        expect(existsSync('public'+c.icon)).toBe(true);
        expect(c.icon).toMatch(/-official\.(png|jpg)$/);
    }
    expect(findSwiftClient({id:'custom-uuid',name:'Clash Meta for Android'}).id).toBe('clash-meta-android');
    expect(swiftDownloads([{id:'custom-uuid',name:'Clash Meta for Android',url:'https://example.org'}])).toHaveLength(13);
    expect(swiftDownloads([{id:'custom-uuid',name:'Clash Test',url:'https://example.org'}])).toHaveLength(14);
});
it('renders the wide practical guide with complete downloads even if client list is unavailable', async () => {
    vi.stubGlobal('fetch',vi.fn().mockRejectedValue(new Error('offline')));
    const pinia=createPinia(); setActivePinia(pinia); useSessionStore().sessionState='loggedIn';
    const wrapper=mount(HelpView,{global:{plugins:[pinia],mocks:{$route:{path:'/help'}},stubs:{RouterLink:RouterLinkStub}}});
    await flushPromises();
    expect(wrapper.get('[data-testid=swift-help-page]').classes()).toContain('max-w-7xl');
    expect(wrapper.findAll('[data-client]')).toHaveLength(13);
    expect(wrapper.findAll('[data-client] img')).toHaveLength(13);
    expect(wrapper.text()).not.toContain('新手上路');
    expect(wrapper.text()).not.toContain('查看用量与一键导入');
    expect(wrapper.text()).not.toContain('4 种');
    expect(wrapper.findAll('article')).toHaveLength(7);
    wrapper.unmount();
    vi.unstubAllGlobals();
});
it('migrates a known customized client record to the official icon without overwriting the URL', async () => {
    let value=JSON.stringify([{id:'custom-uuid',name:'Clash Meta for Android',icon:'C',url:'https://example.org/download'}]);
    const env={MISUB_KV:{get: async()=>value, put:async(_key, next)=>{value=next;}}};
    const response=await handleClientRequest(new Request('https://example.org/api/clients'),env);
    const data=(await response.json()).data;
    expect(data[0].icon).toBe('/icons/clients/clash-meta-android-official.png');
    expect(data[0].url).toBe('https://example.org/download');
});

afterEach(() => { endMemberWorkspace(); vi.unstubAllGlobals(); configureAuthGuard(() => ({state:'loading'})); });
it('does not mount or fetch the downloads for a guest, including a direct help route', async () => {
    const pinia=createPinia(); setActivePinia(pinia); useSessionStore().sessionState='loggedOut';
    configureAuthGuard(() => ({state:'loggedOut',loginPath:'/login'}));
    vi.stubGlobal('fetch',vi.fn());
    await router.push('/help');
    expect(router.currentRoute.value.path).toBe('/account');
    const wrapper=mount(HelpView,{global:{plugins:[pinia],mocks:{$route:{path:'/help'}},stubs:{RouterLink:RouterLinkStub}}});
    await flushPromises();
    expect(wrapper.find('[data-testid=swift-help-page]').exists()).toBe(false);
    expect(wrapper.findAll('[data-client]')).toHaveLength(0);
    expect(fetch).not.toHaveBeenCalled();
    wrapper.unmount();
});
it('allows an authenticated subscription member to read the guide without calling the admin catalog API', async () => {
    const pinia=createPinia(); setActivePinia(pinia); useSessionStore().sessionState='loggedOut';
    configureAuthGuard(() => ({state:'loggedOut',loginPath:'/login'}));
    startMemberWorkspace('a'.repeat(43),{users:[{up:0,down:0,total:200e9}]});
    vi.stubGlobal('fetch',vi.fn());
    await router.push('/help');
    expect(router.currentRoute.value.path).toBe('/help');
    const wrapper=mount(HelpView,{global:{plugins:[pinia],mocks:{$route:{path:'/help'}},stubs:{RouterLink:RouterLinkStub}}});
    await flushPromises();
    expect(wrapper.findAll('[data-client]')).toHaveLength(13);
    expect(fetch).not.toHaveBeenCalled();
    endMemberWorkspace();
    await flushPromises();
    expect(wrapper.findAll('[data-client]')).toHaveLength(0);
    wrapper.unmount();
});
