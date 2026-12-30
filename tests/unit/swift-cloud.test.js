import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createPinia } from 'pinia'
import { createI18n } from '../../src/i18n/index.js'
import SwiftAccounts from '../../src/components/SwiftAccounts.vue'
import { managedClientImport } from '../../src/lib/managedClientImport.js'
import SwiftWorkspace from '../../src/components/SwiftWorkspace.vue'
import { MAIN_NAV_ITEMS, MEMBER_NAV_ITEMS, isMemberDashboardPath } from '../../src/constants/navigation.js'
import { endAdminWorkspace, endMemberWorkspace, adminWorkspace, memberWorkspace, refreshAdminWorkspace, refreshTrafficUsage } from '../../src/stores/member-workspace.js'
const link='https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446/s/'+'a'.repeat(43)
let view, workspaceView, router
const realSetTimeout = globalThis.setTimeout
async function login(admin=false,total=200e9){
    const row={up:1e9,down:2e9,total,id:'friend1',enabled:true,gb:200,label:'Sample',revision:0}
    vi.stubGlobal('fetch',vi.fn(async(url)=>({ok:true,json:async()=>url.endsWith('/workspace')
        ? {nodes:[{name:'Personal node',type:'ss',clash:'proxies: []'}]}
        : {users:[row],updated:1700000000}})))
    router=createRouter({history:createMemoryHistory(),routes:[
        {path:'/account',name:'SwiftAccount',component:SwiftAccounts},
        {path:'/dashboard',name:'Dashboard',component:SwiftWorkspace},
        {path:'/dashboard/groups',name:'SubscriptionGroups',redirect:'/dashboard/subscriptions'},
        {path:'/dashboard/nodes',name:'ManualNodes',component:SwiftWorkspace},
        {path:'/dashboard/subscriptions',name:'MySubscriptions',component:SwiftWorkspace},
    ]})
    await router.push('/account')
    view=mount(SwiftAccounts,{props:{admin},global:{plugins:[router],stubs:{RouterLink:RouterLinkStub,SwiftDownloads:true}}})
    if(!admin){
        await view.get('input').setValue(link)
        await view.get('form').trigger('submit')
    }
    await flushPromises()
    if(!admin){
        workspaceView=mount(SwiftWorkspace,{global:{plugins:[router,createPinia(),createI18n({initialLocale:'zh-CN'})],stubs:{StatCards:{props:['formattedTotalRemainingTraffic'],template:'<div>{{ formattedTotalRemainingTraffic }}</div>'}}}})
        for(let i=0;i<100 && !memberWorkspace.value?.credentialsReady;i++) await new Promise(resolve=>realSetTimeout(resolve,10))
        expect(memberWorkspace.value?.credentialsReady).toBe(true)
        await flushPromises()
    }
}
afterEach(()=>{
    view?.unmount()
    workspaceView?.unmount()
    workspaceView=undefined
    endMemberWorkspace()
    endAdminWorkspace()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})
it('shows the authenticated subscription and copies the selected format in one card',async()=>{
    await login()
    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(workspaceView.text()).toContain('197 GB')
    expect(workspaceView.text()).toContain('最近 1 小时流量')
    expect(workspaceView.text()).not.toContain('展开详情')
    expect(workspaceView.text()).not.toContain('活跃订阅')
    expect(workspaceView.text()).not.toContain('组合订阅')
    const toggle=workspaceView.get('[aria-controls="quota-shared"]')
    expect(toggle.attributes('aria-expanded')).toBe('true')
    await toggle.trigger('click')
    await workspaceView.get('[data-testid=remaining-traffic]').trigger('click')
    expect(toggle.attributes('aria-expanded')).toBe('false')
    expect(workspaceView.text()).toContain('各地用量合并计算')
    await toggle.trigger('click')
    expect(workspaceView.get('#quota-shared').text()).toContain('200 GB')
    expect(workspaceView.find('[data-testid=node-health-card]').exists()).toBe(true)
    expect(workspaceView.find('[data-testid=recent-activity-card]').exists()).toBe(true)
    expect(workspaceView.text()).not.toContain('订阅健康')
    expect(workspaceView.text()).toContain('订阅中心')
    expect(workspaceView.text()).not.toContain('生成订阅链接')
    expect(workspaceView.text()).not.toContain('新手使用指南')
    expect(workspaceView.text()).not.toContain('选择订阅内容')
    const panel=workspaceView.get('[data-testid="managed-subscription-link"]')
    expect(panel.get('textarea').element.value).toBe(link)
    expect(panel.find('[data-format=universal]').exists()).toBe(false)
    expect(workspaceView.text()).not.toContain('Swift Cloud · 全部线路')
    expect(panel.findAll('[data-format]')).toHaveLength(7)
    expect(panel.findAll('[data-format] img')).toHaveLength(7)
    expect(panel.find('[data-testid="managed-import"]').exists()).toBe(false)
    const copy=vi.spyOn(navigator.clipboard,'writeText').mockResolvedValue()
    await panel.get('[data-testid="managed-base-copy"]').trigger('click')
    await flushPromises()
    expect(copy).toHaveBeenLastCalledWith(link)
    for(const [name,format] of [['Clash','clash'],['V2Ray','base64'],['Shadowrocket','shadowrocket'],['Surge','surge'],['QuantumultX','quanx'],['Singbox','singbox'],['Surfboard','surfboard']]){
        const anchor=panel.get('[data-format="'+name+'"]')
        expect(anchor.element.tagName).toBe('A')
        expect(anchor.attributes('href')).toBe(managedClientImport(name, link+'?format='+format))
        anchor.element.addEventListener('click', e => e.preventDefault())
        await anchor.trigger('click')
        expect(panel.find('[data-testid="managed-import"]').exists()).toBe(false)
        expect(panel.findAll('[data-testid="managed-copy-link"]')).toHaveLength(1)
        await panel.get('[data-testid="managed-copy-link"]').trigger('click')
        await flushPromises()
        expect(copy).toHaveBeenLastCalledWith(link+'?format='+format)
    }
    expect(copy).toHaveBeenCalledTimes(8)
})
it('merges subscription source and group, preserves old route and node list',async()=>{
    await login()
    await router.push('/dashboard/groups')
    expect(workspaceView.text()).toContain('Swift Cloud')
    expect(workspaceView.text()).toContain('200 GB')
    expect(router.currentRoute.value.path).toBe('/dashboard/subscriptions')
    expect(workspaceView.get('[data-testid=managed-subscription-summary]').text()).toContain('仅本人')
    expect(workspaceView.get('[data-testid=managed-link-value]').element.value).toBe(link)
    expect(workspaceView.findAll('[data-testid=managed-subscription-link]')).toHaveLength(1)
    expect(workspaceView.findAll('[data-format]')).toHaveLength(7)
    await router.push('/dashboard/nodes')
    expect(workspaceView.text()).toContain('Personal node')
    await router.push('/dashboard/subscriptions')
    expect(workspaceView.text()).toContain('Swift Cloud · 全部线路')
    expect(workspaceView.text()).toContain('Clash')
})
it('preserves built-in downloads on first add and serves the new list',async()=>{
    const {handleClientRequest}=await import('../../functions/modules/handlers/client-handler.js')
    const db=new Map()
    const env={MISUB_KV:{get:k=>Promise.resolve(db.get(k)),put:(k,v)=>db.set(k,v)}}
    const url='https://example.org/api/clients'
    const read=async()=> (await (await handleClientRequest(new Request(url),env)).json()).data
    const before=await read()
    const app={id:'example',name:'Clash Example',url:'https://example.org/'}
    await handleClientRequest(new Request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(app)}),env)
    expect(await read()).toEqual([...before,app])
})
it.each([0,3e9])('does not offer import for unavailable accounts %i',async total=>{
    await login(false,total)
    expect(workspaceView.find('[data-testid="managed-link-value"]').exists()).toBe(false)
    expect(workspaceView.find('[data-testid="managed-import"]').exists()).toBe(false)
    expect(workspaceView.text()).not.toContain('便捷导入')
})
it('shows real accounts without legacy onboarding or an import for the admin key',async()=>{
    await login(true)
    expect(view.text()).toContain('Sample')
    expect(view.find('input[type=password]').exists()).toBe(false)
    expect(fetch.mock.calls[0][1].credentials).toBe('same-origin')
    expect(fetch.mock.calls[0][1].headers.Authorization).toBeUndefined()
    expect(view.text()).not.toMatch(/MiSub|机场订阅|工单|便捷导入/)
    expect(view.find('.summary').exists()).toBe(true)
    expect(fetch.mock.calls[0][0]).toMatch(/\/v1\/users$/)
})

it('clears member data on session expiry',async()=>{
    await login(true)
    fetch.mockResolvedValueOnce({ok:false,status:401})
    await view.findAll('button').find(b=>b.text()==='刷新').trigger('click')
    await flushPromises()
    expect(view.text()).not.toContain('Sample')
    expect(view.text()).toContain('重新登录')
})

it('uses the same workspace for a separately authorized administrator and a member', async()=>{
    await login(true)
    const ownerLink=link.replace(/a{43}$/, 'b'.repeat(43))
    const owner={up:1e9,down:2e9,total:700e9,regions:{JP:{up:1e9,down:2e9,total:500e9},US:{up:0,down:0,total:100e9},SG:{up:0,down:0,total:100e9}}}
    fetch.mockImplementation(async(url)=>({ok:true,json:async()=>url.endsWith('/link/personal')?{url:ownerLink}:url.endsWith('/workspace')?{nodes:[{name:'JP-Owner node',type:'ss',clash:'mock'}]}:{users:[owner],updated:1700000000}}))
    await router.push('/dashboard')
    workspaceView=mount(SwiftWorkspace,{props:{admin:true},global:{plugins:[router,createPinia(),createI18n({initialLocale:'zh-CN'})],stubs:{StatCards:{props:['formattedTotalRemainingTraffic'],template:'<div>{{ formattedTotalRemainingTraffic }}</div>'}}}})
    await flushPromises()
    expect(workspaceView.text()).toContain('三个区域各自独立计量')
    await workspaceView.get('[data-testid=monthly-usage-card] h2').trigger('click')
    expect(workspaceView.findAll('[data-testid=swift-traffic-details]')).toHaveLength(0)
    await workspaceView.get('[aria-controls="quota-JP"]').trigger('click')
    expect(workspaceView.get('#quota-JP').text()).toContain('3 GB')
    expect(workspaceView.find('#quota-US').exists()).toBe(false)
    await workspaceView.get('[aria-controls="quota-US"]').trigger('click')
    await workspaceView.get('[aria-controls="quota-JP"]').trigger('click')
    expect(workspaceView.find('#quota-US').exists()).toBe(true)
    expect(workspaceView.find('#quota-JP').exists()).toBe(false)
    expect(workspaceView.find('#quota-SG').exists()).toBe(false)
    expect(workspaceView.text()).toContain('697 GB')
    expect(workspaceView.findAll('[data-testid=region-flag]').map(x=>x.attributes('src'))).toEqual(['/icons/flags/jp.svg','/icons/flags/us.svg','/icons/flags/sg.svg'])
    expect(workspaceView.text()).toContain('管理员')
    expect(workspaceView.text()).toContain('管理成员')
    expect(adminWorkspace.value.usage.users[0].total).toBe(700e9)
    expect(workspaceView.get('[data-format=Clash]').attributes('href')).toBe(managedClientImport('Clash', ownerLink+'?format=clash'))
    expect(workspaceView.text()).toContain('东京')
    expect(workspaceView.text()).toContain('俄勒冈')
    expect(workspaceView.text()).toContain('新加坡')
    expect(workspaceView.html()).not.toContain(link)
    expect(memberWorkspace.value).toBeNull()
    await router.push('/dashboard/nodes')
    expect(workspaceView.text()).toContain('Owner node')
    expect(workspaceView.get('[data-testid=node-flag]').attributes('src')).toBe('/icons/flags/jp.svg')
    expect(workspaceView.text()).not.toContain('Personal node')
    await router.push('/dashboard/subscriptions')
    expect(workspaceView.get('[data-testid=managed-subscription-summary]').text()).toContain('697 GB')
    expect(workspaceView.get('[data-testid=managed-link-value]').element.value).toBe(ownerLink)
    expect(workspaceView.html()).not.toContain(link)
    const adminCall=fetch.mock.calls.find(([url])=>url.endsWith('/link/personal'))
    expect(adminCall[1].credentials).toBe('same-origin')
    expect(adminCall[1].headers.Authorization).toBeUndefined()
    endAdminWorkspace()
    expect(adminWorkspace.value).toBeNull()
})
it('does not reauthorize admin workspace while logged in as a member',async()=>{
    await login()
    const calls=fetch.mock.calls.length
    await refreshAdminWorkspace()
    expect(fetch.mock.calls.length).toBe(calls)
    expect(adminWorkspace.value).toBeNull()
    expect(workspaceView.text()).not.toContain('管理成员')
})

it('uses the actual CopyButton for each personal node', async()=>{
    await login()
    await router.push('/dashboard/nodes')
    await flushPromises()
    const copyBtn=workspaceView.get('button[aria-label="复制 Clash 节点配置"]')
    expect(copyBtn.find('svg').exists()).toBe(true)
    expect(copyBtn.text()).toContain('复制配置')
    const copy=vi.spyOn(navigator.clipboard,'writeText').mockResolvedValue()
    await copyBtn.trigger('click')
    await flushPromises()
    expect(copy).toHaveBeenCalledWith('proxies: []')
})

it('allocates the freed navigation slot to help without treating the authenticated guide as a member dashboard', () => {
    expect(MAIN_NAV_ITEMS.map(item => item.path)).toEqual(['/dashboard','/dashboard/subscriptions','/dashboard/nodes','/help','/dashboard/settings'])
    expect(MEMBER_NAV_ITEMS.map(item => item.path)).toEqual(['/dashboard','/dashboard/subscriptions','/dashboard/nodes','/help'])
    expect(isMemberDashboardPath('/help')).toBe(false)
    expect(isMemberDashboardPath('/dashboard/settings')).toBe(false)
    expect(isMemberDashboardPath('/dashboard/subscriptions')).toBe(true)
})

it('shows only allocated members and excludes a dormant unallocated colleague',async()=>{
    await login(true)
    fetch.mockImplementation(async()=>({ok:true,json:async()=>({updated:1700000000,users:[
        {id:'friend1',label:'朋友一',up:0,down:0,total:200e9,gb:200,enabled:true,revision:0},
        {id:'friend2',label:'朋友二',up:1,down:3,total:200e9,gb:200,enabled:true,revision:0},
        {id:'colleague',label:'未分配同事',up:0,down:0,total:0,gb:0,enabled:false,revision:0}
    ]})}))
    await view.findAll('button').find(b=>b.text()==='刷新').trigger('click')
    await flushPromises()
    expect(view.findAll('[data-testid=managed-member-row]')).toHaveLength(2)
    expect(view.text()).toContain('朋友一')
    expect(view.text()).toContain('朋友二')
    expect(view.text()).not.toContain('未分配同事')
})

it('refreshes measured usage without re-fetching node credentials',async()=>{
    await login()
    const initial=memberWorkspace.value.nodes
    const before=fetch.mock.calls.length
    fetch.mockResolvedValueOnce({ok:true,json:async()=>({updated:1700000060,users:[{up:2e9,down:3e9,total:200e9}],history:{intervals:[]}})})
    await refreshTrafficUsage()
    expect(fetch.mock.calls.length).toBe(before+1)
    expect(fetch.mock.calls.at(-1)[0]).toMatch(/\/v1\/me$/)
    expect(memberWorkspace.value.usage.users[0].up).toBe(2e9)
    expect(memberWorkspace.value.nodes).toBe(initial)
    expect(memberWorkspace.value.credentialsReady).toBe(true)
})

it('shares dashboard reads and only confirms newer probe results',async()=>{
    vi.useFakeTimers({toFake:['Date','setTimeout','clearTimeout','setInterval','clearInterval']})
    try {
        await login()
        fetch.mockClear()
        await vi.advanceTimersByTimeAsync(119000)
        expect(fetch).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1000)
        expect(fetch).toHaveBeenCalledTimes(1)
        await router.push('/dashboard/nodes')
        await flushPromises()
        const test=workspaceView.get('[data-testid=measure-rtt]')
        await test.trigger('click')
        await vi.advanceTimersByTimeAsync(6100)
        expect(workspaceView.text()).toContain('暂无新结果')
        await vi.advanceTimersByTimeAsync(15000)
        fetch.mockImplementation(async()=>({ok:true,json:async()=>({
            ...memberWorkspace.value.usage, health:{updated:Math.floor(Date.now()/1000),nodes:[{name:'Personal node',status:'reachable',rttMs:42}]}
        })}))
        await test.trigger('click')
        await vi.advanceTimersByTimeAsync(50)
        expect(workspaceView.text()).toContain('已获取新一轮探测结果')
        expect(workspaceView.text()).toContain('42 ms')
        expect(fetch.mock.calls.at(-1)[0]).toMatch(/me\?probe=1$/)
        fetch.mockClear()
        await test.trigger('click')
        expect(workspaceView.text()).toContain('已显示最近 1 分钟')
        await router.push('/dashboard')
        await router.push('/dashboard/nodes')
        await flushPromises()
        expect(fetch).not.toHaveBeenCalled()
        expect(workspaceView.text()).toContain('42 ms')
    } finally { vi.useRealTimers() }
})

it('reads the scheduled sample when the server lacks manual probes', async()=>{
    await login()
    fetch.mockClear()
    fetch.mockResolvedValueOnce({ok:false,status:404})
    expect(await refreshTrafficUsage({probe:true})).toBe(true)
    expect(fetch.mock.calls.map(([url])=>new URL(url).search)).toEqual(['?probe=1',''])
})
