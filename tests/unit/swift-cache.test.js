import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const origin = 'https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446';
const token = 'a'.repeat(43);
const ownerLink = origin + '/s/' + token;
const usage = { users: [{ id: 'owner-private-id', up: 1e9, down: 2e9, total: 700e9 }], updated: 1798620000 };
const nodes = [{ name: 'Owner node', type: 'ss', clash: 'private-fixture-config' }];
const adminKey = 'swift:admin-display:v1';
const memberKey = 'swift:member-display:v1';

function mockFetch(link=ownerLink, data=usage, currentNodes=nodes) {
    return vi.fn(async url => ({
        ok: true,
        json: async () => String(url).endsWith('/link/personal') ? { url: link }
            : String(url).endsWith('/workspace') ? { nodes: currentNodes } : data,
    }));
}

beforeEach(() => {
    vi.resetModules();
    sessionStorage.clear();
    vi.stubGlobal('crypto', { subtle: { digest: async (_algorithm, bytes) => new Uint8Array(32).fill(bytes[0]).buffer } });
});
afterEach(() => {
    vi.unstubAllGlobals();
    sessionStorage.clear();
});

describe('Swift Cloud display snapshot', () => {
    it('keeps metadata only, skips automatic refresh within five minutes and forces manual refresh', async () => {
        const store = await import('../../src/stores/member-workspace.js');
        const lookup = mockFetch();
        vi.stubGlobal('fetch', lookup);
        await store.refreshAdminWorkspace();
        expect(store.adminWorkspace.value.credentialsReady).toBe(true);
        expect(lookup).toHaveBeenCalledTimes(3);
        const saved = sessionStorage.getItem(adminKey);
        expect(saved).toContain('Owner node');
        expect(saved).not.toContain(token);
        expect(saved).not.toContain('private-fixture-config');
        expect(saved).not.toContain('owner-private-id');
        expect(saved).not.toContain('https://');
        await store.refreshAdminWorkspace();
        expect(lookup).toHaveBeenCalledTimes(3);
        await store.refreshAdminWorkspace({force:true});
        expect(lookup).toHaveBeenCalledTimes(6);
        store.endAdminWorkspace();
        expect(sessionStorage.getItem(adminKey)).toBeNull();
        expect(store.adminWorkspace.value).toBeNull();
    });

    it('restores data before slow admin request after reload, but not link or copyable config', async () => {
        let store = await import('../../src/stores/member-workspace.js');
        vi.stubGlobal('fetch', mockFetch());
        await store.refreshAdminWorkspace();
        vi.resetModules();
        store = await import('../../src/stores/member-workspace.js');
        let release;
        const delayed = mockFetch();
        delayed.mockImplementationOnce(() => new Promise(resolve => {release=resolve;}));
        vi.stubGlobal('fetch', delayed);
        const pending=store.refreshAdminWorkspace();
        expect(store.adminWorkspace.value.usage.users[0].total).toBe(700e9);
        expect(store.adminWorkspace.value.nodes).toEqual([{name:'Owner node', type:'ss'}]);
        expect(store.adminWorkspace.value.subscription).toBe('');
        expect(store.adminWorkspace.value.credentialsReady).toBe(false);
        expect(store.adminWorkspace.value.loading).toBe(true);
        release({ok:true,json:async()=>({url:ownerLink})});
        await pending;
        expect(store.adminWorkspace.value.credentialsReady).toBe(true);
        expect(store.adminWorkspace.value.nodes[0].clash).toBe('private-fixture-config');
        store.endAdminWorkspace();
    });

    it('retains safe display on network errors but clears it on denied admin auth', async () => {
        const store=await import('../../src/stores/member-workspace.js');
        const lookup=mockFetch();
        vi.stubGlobal('fetch',lookup);
        await store.refreshAdminWorkspace();
        lookup.mockRejectedValueOnce(new Error('network error'));
        await store.refreshAdminWorkspace({force:true});
        expect(store.adminWorkspace.value.nodes).toEqual([{name:'Owner node', type:'ss'}]);
        expect(store.adminWorkspace.value.credentialsReady).toBe(false);
        expect(store.adminWorkspace.value.subscription).toBe('');
        lookup.mockResolvedValueOnce({ok:false,status:401});
        await store.refreshAdminWorkspace({force:true});
        expect(store.adminWorkspace.value.nodes).toBeNull();
        expect(sessionStorage.getItem(adminKey)).toBeNull();
        store.endAdminWorkspace();
    });

    it('does not show the previous member snapshot when another member enters', async () => {
        const store=await import('../../src/stores/member-workspace.js');
        vi.stubGlobal('fetch', mockFetch());
        store.startMemberWorkspace(token, usage);
        await store.refreshMemberWorkspace();
        const cached=sessionStorage.getItem(memberKey);
        expect(cached).toContain('Owner node');
        expect(cached).not.toContain(token);
        expect(cached).not.toContain('private-fixture-config');
        const friendToken='b'.repeat(43);
        const friendUsage={users:[{up:0,down:0,total:200e9}],updated:1798620100};
        const friendNodes=[{name:'Friend node',type:'ss',clash:'friend-config'}];
        const friendFetch=mockFetch(origin+'/s/'+friendToken,friendUsage,friendNodes);
        vi.stubGlobal('fetch',friendFetch);
        store.startMemberWorkspace(friendToken,friendUsage);
        await store.refreshMemberWorkspace();
        expect(store.memberWorkspace.value.nodes[0].name).toBe('Friend node');
        expect(sessionStorage.getItem(memberKey)).not.toContain('Owner node');
        const count=friendFetch.mock.calls.length;
        await store.refreshMemberWorkspace({refreshUsage:true});
        expect(friendFetch).toHaveBeenCalledTimes(count);
        store.endMemberWorkspace();
        expect(sessionStorage.getItem(memberKey)).toBeNull();
    });
});
