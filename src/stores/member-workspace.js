import { shallowRef } from 'vue';
import { loadAdminLink, SWIFT_SUBSCRIPTION_ORIGIN } from '../lib/adminLink.js';

export const memberWorkspace = shallowRef(null);
export const adminWorkspace = shallowRef(null);
let session = null;
let adminSession = null;

const validateUsage = (data) => {
    if (!Array.isArray(data?.users) || data.users.length !== 1) throw new Error('Invalid account');
    return data;
};

const newWorkspace = (subscription, usage) => ({ subscription, usage, nodes: null, loading: false, error: '' });

export function endAdminWorkspace() {
    adminSession?.controller.abort();
    adminSession = null;
    adminWorkspace.value = null;
}

// The existing authenticated admin endpoint returns only the owner's own link.
// No member subscription token grants administrator rights.
export async function refreshAdminWorkspace() {
    if (memberWorkspace.value) return;
    if (adminSession?.loading) return;
    if (!adminSession) adminSession = { token: '', controller: new AbortController(), loading: false };
    const current = adminSession;
    current.loading = true;
    const update = (fields) => {
        if (adminSession === current) adminWorkspace.value = { ...adminWorkspace.value, ...fields };
    };
    update({ loading: true, error: '' });
    try {
        // Reauthorize on every refresh; do not retain a signed-in admin view after its session expires.
        const url = await loadAdminLink(SWIFT_SUBSCRIPTION_ORIGIN, 'personal');
        if (adminSession !== current || memberWorkspace.value) return;
        current.token = url.slice(SWIFT_SUBSCRIPTION_ORIGIN.length + 3);
        const options = workspaceOptions(current);
        const response = await fetch(SWIFT_SUBSCRIPTION_ORIGIN + '/v1/me', options);
        if (!response.ok) throw new Error('Usage unavailable');
        const usage = validateUsage(await response.json());
        if (adminSession !== current) return;
        const next = { ...newWorkspace(url, usage), loading: true };
        adminWorkspace.value = next;
        const nodes = await loadNodes(usage, options);
        update({ nodes });
    } catch {
        current.token = '';
        update({ subscription: '', usage: null, nodes: null, error: '暂时无法读取管理员个人订阅，请重试。' });
    } finally {
        current.loading = false;
        update({ loading: false });
    }
}

function workspaceOptions(current) {
    return {
        headers: { Authorization: 'Bearer ' + current.token },
        credentials: 'omit',
        cache: 'no-store',
        redirect: 'error',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.any([current.controller.signal, AbortSignal.timeout(12000)]),
    };
}

async function loadNodes(usage, options) {
    const user = usage.users[0];
    if (!user?.total || user.up + user.down >= user.total) return [];
    const response = await fetch('/api/swift/v1/workspace', options);
    if (!response.ok) throw new Error('Workspace unavailable');
    const { nodes } = await response.json();
    if (!Array.isArray(nodes)) throw new Error('Invalid workspace');
    return nodes;
}

export function formatSwiftBytes(bytes) {
    if (bytes === 0) return '0 B';
    if (bytes < 1e6) return Math.ceil(bytes / 1000) + ' KB';
    if (bytes < 1e9) return (bytes / 1e6).toFixed(2) + ' MB';
    return Math.floor(bytes / 1e7) / 100 + ' GB';
}

export function startMemberWorkspace(token, usage) {
    endAdminWorkspace();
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
    const options = workspaceOptions(current);
    try {
        if (refreshUsage) {
            const usageResponse = await fetch(SWIFT_SUBSCRIPTION_ORIGIN + '/v1/me', options);
            if (session !== current) return;
            if ([401, 403].includes(usageResponse.status)) {
                endMemberWorkspace();
                return;
            }
            if (!usageResponse.ok) throw new Error('Usage unavailable');
            update({ usage: validateUsage(await usageResponse.json()) });
        }
        if (session !== current) return;
        update({ nodes: await loadNodes(memberWorkspace.value.usage, options) });
    } catch {
        update({ error: '暂时无法更新个人订阅，请重试。' });
    } finally {
        current.loading = false;
        update({ loading: false });
    }
}
