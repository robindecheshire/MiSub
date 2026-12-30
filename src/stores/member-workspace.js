import { shallowRef } from 'vue';
import { SWIFT_SUBSCRIPTION_ORIGIN } from '../lib/adminLink.js';

export const memberWorkspace = shallowRef(null);
let session = null;

export function formatSwiftBytes(bytes) {
    if (bytes === 0) return '0 B';
    if (bytes < 1e6) return Math.ceil(bytes / 1000) + ' KB';
    if (bytes < 1e9) return (bytes / 1e6).toFixed(2) + ' MB';
    return Math.floor(bytes / 1e7) / 100 + ' GB';
}

export function startMemberWorkspace(token, usage) {
    endMemberWorkspace();
    session = { token, controller: new AbortController(), loading: false };
    memberWorkspace.value = {
        subscription: SWIFT_SUBSCRIPTION_ORIGIN + '/s/' + token,
        usage,
        nodes: null,
        loading: false,
        error: '',
    };
}

export function endMemberWorkspace() {
    session?.controller.abort();
    session = null;
    memberWorkspace.value = null;
}

export async function refreshMemberWorkspace({ refreshUsage = false } = {}) {
    const current = session;
    if (!current || current.loading) return;
    current.loading = true;
    const update = (fields) => {
        if (session === current) memberWorkspace.value = { ...memberWorkspace.value, ...fields };
    };
    update({ loading: true, error: '' });
    const options = {
        headers: { Authorization: 'Bearer ' + current.token },
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        signal: AbortSignal.any([current.controller.signal, AbortSignal.timeout(12000)]),
    };
    try {
        if (refreshUsage) {
            const usageResponse = await fetch(SWIFT_SUBSCRIPTION_ORIGIN + '/v1/me', options);
            if (session !== current) return;
            if ([401, 403].includes(usageResponse.status)) {
                endMemberWorkspace();
                return;
            }
            if (!usageResponse.ok) throw new Error('Usage unavailable');
            update({ usage: await usageResponse.json() });
        }
        if (session !== current) return;
        const user = memberWorkspace.value.usage.users[0];
        if (!user?.total || user.up + user.down >= user.total) {
            update({ nodes: [] });
            return;
        }
        const response = await fetch('/api/swift/v1/workspace', options);
        if (!response.ok) throw new Error('Workspace unavailable');
        const { nodes } = await response.json();
        if (!Array.isArray(nodes)) throw new Error('Invalid workspace');
        update({ nodes });
    } catch {
        update({ error: '暂时无法更新个人订阅，请重试。' });
    } finally {
        current.loading = false;
        update({ loading: false });
    }
}
