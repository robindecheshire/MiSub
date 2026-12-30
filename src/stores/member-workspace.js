import { shallowRef } from 'vue';
import { loadAdminLink, SWIFT_SUBSCRIPTION_ORIGIN } from '../lib/adminLink.js';

export const memberWorkspace = shallowRef(null);
export const adminWorkspace = shallowRef(null);
export const WORKSPACE_REFRESH_MS = 5 * 60 * 1000;
const SNAPSHOT_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const ADMIN_CACHE = 'swift:admin-display:v1';
const MEMBER_CACHE = 'swift:member-display:v1';
let session = null;
let adminSession = null;

const validateUsage = (data) => {
    if (!Array.isArray(data?.users) || data.users.length !== 1) throw new Error('Invalid account');
    return data;
};
const newWorkspace = (subscription, usage) => ({
    subscription, usage, nodes: null, loading: false, error: '', credentialsReady: false, lastSyncedAt: 0,
});
const fresh = (workspace) => !!workspace?.credentialsReady && !workspace.error && Date.now() - workspace.lastSyncedAt < WORKSPACE_REFRESH_MS;
const number = (value) => typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;

// Only sanitized display metadata goes into per-tab sessionStorage. Never store a URL,
// raw token, Clash node contents, cookies, admin key or other credentials.
function displayUsage(usage) {
    const user = validateUsage(usage).users[0];
    const row = { up: number(user.up), down: number(user.down), total: number(user.total), expire: number(user.expire) };
    if (user.regions && typeof user.regions === 'object') {
        row.regions = {};
        for (const code of ['JP','US','SG']) {
            const region = user.regions[code];
            if (region) row.regions[code] = { up: number(region.up), down: number(region.down), total: number(region.total) };
        }
    }
    return { updated: number(usage.updated), users: [row] };
}
const displayNodes = (nodes) => nodes.map(({ name, type }) => ({ name: String(name), type: String(type) }));
function clearSnapshot(key) {
    try { sessionStorage.removeItem(key); } catch { /* storage may be disabled */ }
}
function saveSnapshot(key, workspace, identity = 'admin') {
    if (!identity || !workspace?.usage || !Array.isArray(workspace.nodes)) return;
    try {
        sessionStorage.setItem(key, JSON.stringify({
            identity, savedAt: Date.now(), usage: displayUsage(workspace.usage), nodes: displayNodes(workspace.nodes),
        }));
    } catch { /* private browsers may disable storage */ }
}
function readSnapshot(key, identity = 'admin') {
    if (!identity) return null;
    try {
        const raw = JSON.parse(sessionStorage.getItem(key) || 'null');
        if (!raw || raw.identity !== identity || !Number.isFinite(raw.savedAt)
            || Date.now() - raw.savedAt > SNAPSHOT_MAX_AGE_MS || raw.savedAt > Date.now()
            || !Array.isArray(raw.nodes)) {
            clearSnapshot(key);
            return null;
        }
        return { ...newWorkspace('', displayUsage(raw.usage)), nodes: displayNodes(raw.nodes), lastSyncedAt: raw.savedAt };
    } catch {
        clearSnapshot(key);
        return null;
    }
}
async function fingerprint(token) {
    try {
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
        return Array.from(new Uint8Array(digest), (n) => n.toString(16).padStart(2, '0')).join('');
    } catch { return ''; }
}
function staleView(workspace, error) {
    return { subscription: '', usage: workspace?.usage ?? null, nodes: Array.isArray(workspace?.nodes) ? displayNodes(workspace.nodes) : null,
        lastSyncedAt: workspace?.lastSyncedAt || 0, credentialsReady: false, error };
}
export function endAdminWorkspace() {
    adminSession?.controller.abort();
    adminSession = null;
    adminWorkspace.value = null;
    clearSnapshot(ADMIN_CACHE);
}

// Called only by the already authenticated admin page, not by subscription login.
export async function refreshAdminWorkspace({ force = false } = {}) {
    if (memberWorkspace.value || adminSession?.loading) return;
    if (!force && fresh(adminWorkspace.value)) return;
    if (!adminSession) {
        adminSession = { token: '', controller: new AbortController(), loading: false };
        adminWorkspace.value = readSnapshot(ADMIN_CACHE);
    }
    const current = adminSession;
    current.loading = true;
    const update = (fields) => {
        if (adminSession === current) adminWorkspace.value = { ...adminWorkspace.value, ...fields };
    };
    update({ loading: true, error: '' });
    let expired = false;
    try {
        const url = await loadAdminLink(SWIFT_SUBSCRIPTION_ORIGIN, 'personal', () => { expired = true; });
        if (adminSession !== current || memberWorkspace.value) return;
        current.token = url.slice(SWIFT_SUBSCRIPTION_ORIGIN.length + 3);
        const options = workspaceOptions(current);
        const response = await fetch(SWIFT_SUBSCRIPTION_ORIGIN + '/v1/me', options);
        if ([401,403].includes(response.status)) expired = true;
        if (!response.ok) throw new Error('Usage unavailable');
        const usage = validateUsage(await response.json());
        if (adminSession !== current) return;
        const nodes = await loadNodes(usage, options);
        if (adminSession !== current) return;
        update({ subscription: url, usage, nodes, credentialsReady: true, lastSyncedAt: Date.now() });
        saveSnapshot(ADMIN_CACHE, adminWorkspace.value);
    } catch (error) {
        current.token = '';
        if (expired || [401,403].includes(error.status)) {
            clearSnapshot(ADMIN_CACHE);
            update({ subscription: '', usage: null, nodes: null, credentialsReady: false, lastSyncedAt: 0, error: '管理员会话或个人订阅已失效，请重新登录。' });
        } else {
            update(staleView(adminWorkspace.value, '暂时无法更新，显示上次成功同步的数据。'));
        }
    } finally {
        current.loading = false;
        update({ loading: false });
    }
}

function workspaceOptions(current) {
    return {
        headers: { Authorization: 'Bearer ' + current.token },
        credentials: 'omit', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
        signal: AbortSignal.any([current.controller.signal, AbortSignal.timeout(12000)]),
    };
}
async function loadNodes(usage, options) {
    const user = usage.users[0];
    if (!user?.total || user.up + user.down >= user.total || (user.expire && user.expire * 1000 <= Date.now())) return [];
    const response = await fetch('/api/swift/v1/workspace', options);
    if (!response.ok) throw Object.assign(new Error('Workspace unavailable'), { status: response.status });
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
    endMemberWorkspace({ clearCache: false });
    session = { token, controller: new AbortController(), loading: false, identity: fingerprint(token) };
    memberWorkspace.value = newWorkspace(SWIFT_SUBSCRIPTION_ORIGIN + '/s/' + token, validateUsage(usage));
}
export function endMemberWorkspace({ clearCache = true } = {}) {
    session?.controller.abort();
    session = null;
    memberWorkspace.value = null;
    if (clearCache) clearSnapshot(MEMBER_CACHE);
}
export async function refreshMemberWorkspace({ refreshUsage = false, force = false } = {}) {
    const current = session;
    if (!current || current.loading || (!force && fresh(memberWorkspace.value))) return;
    current.loading = true;
    const update = (fields) => {
        if (session === current) memberWorkspace.value = { ...memberWorkspace.value, ...fields };
    };
    update({ loading: true, error: '' });
    try {
        const identity = await current.identity;
        if (session !== current) return;
        if (!memberWorkspace.value.nodes) {
            const cached = readSnapshot(MEMBER_CACHE, identity);
            if (cached) update({ nodes: cached.nodes, lastSyncedAt: cached.lastSyncedAt });
        }
        const options = workspaceOptions(current);
        let usage = memberWorkspace.value.usage;
        if (refreshUsage) {
            const response = await fetch(SWIFT_SUBSCRIPTION_ORIGIN + '/v1/me', options);
            if (session !== current) return;
            if ([401, 403].includes(response.status)) { endMemberWorkspace(); return; }
            if (!response.ok) throw new Error('Usage unavailable');
            usage = validateUsage(await response.json());
        }
        if (session !== current) return;
        const nodes = await loadNodes(usage, options);
        if (session !== current) return;
        update({ subscription: SWIFT_SUBSCRIPTION_ORIGIN + '/s/' + current.token, usage, nodes, credentialsReady: true, lastSyncedAt: Date.now() });
        saveSnapshot(MEMBER_CACHE, memberWorkspace.value, identity);
    } catch (error) {
        if (session !== current) return;
        if ([401,403].includes(error.status)) { endMemberWorkspace(); return; }
        update(staleView(memberWorkspace.value, '暂时无法更新，显示上次成功同步的数据。'));
    } finally {
        current.loading = false;
        update({ loading: false });
    }
}

// The chart and quota cards can refresh each minute without fetching node
// credentials again. Keep the same session/token and reject an obsolete response.
export async function refreshTrafficUsage({ admin = false, probe = false } = {}) {
    const current = admin ? adminSession : session;
    const store = admin ? adminWorkspace : memberWorkspace;
    const isCurrent = () => (admin ? adminSession : session) === current;
    if (!current?.token || current.loading || current.trafficLoading || !store.value?.credentialsReady) return;
    current.trafficLoading = true;
    try {
        const endpoint = SWIFT_SUBSCRIPTION_ORIGIN + '/v1/me';
        let response = await fetch(endpoint + (probe ? '?probe=1' : ''), workspaceOptions(current));
        // Older feed servers only expose the most recent scheduled sample.
        if (probe && response.status === 404 && isCurrent()) {
            response = await fetch(endpoint, workspaceOptions(current));
        }
        if (!isCurrent()) return;
        if ([401, 403].includes(response.status)) {
            if (admin) await refreshAdminWorkspace({ force: true });
            else endMemberWorkspace();
            return;
        }
        if (!response.ok) return;
        const usage = validateUsage(await response.json());
        if (!isCurrent() || current.loading || !store.value?.credentialsReady ||
            (store.value.usage?.updated ?? 0) > (usage.updated ?? 0)) return;
        store.value = { ...store.value, usage };
        const identity = admin ? 'admin' : await current.identity;
        if (isCurrent()) saveSnapshot(admin ? ADMIN_CACHE : MEMBER_CACHE, store.value, identity);
        return true;
    } catch { /* retain the last measured time and available chart, not a fake update */ }
    finally { current.trafficLoading = false; }
}
