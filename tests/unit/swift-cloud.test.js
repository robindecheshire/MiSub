import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import { createMemoryHistory, createRouter } from 'vue-router'
import SwiftAccounts from '../../src/components/SwiftAccounts.vue'
import SwiftWorkspace from '../../src/components/SwiftWorkspace.vue'
import { endMemberWorkspace } from '../../src/stores/member-workspace.js'
const link='https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446/s/'+'a'.repeat(43)
let view, workspaceView, router
async function login(admin=false,total=200e9){
    const row={up:1e9,down:2e9,total,id:'friend1',enabled:true,gb:200,label:'Sample',revision:0}
    vi.stubGlobal('fetch',vi.fn(async(url)=>({ok:true,json:async()=>url.endsWith('/workspace')
        ? {nodes:[{name:'Personal node',type:'ss',clash:'proxies: []'}]}
        : {users:[row],updated:1700000000}})))
    router=createRouter({history:createMemoryHistory(),routes:[
        {path:'/account',name:'SwiftAccount',component:SwiftAccounts},
        {path:'/dashboard',name:'Dashboard',component:SwiftWorkspace},
        {path:'/dashboard/groups',name:'SubscriptionGroups',component:SwiftWorkspace},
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
        workspaceView=mount(SwiftWorkspace,{global:{plugins:[router],stubs:{StatCards:{props:['formattedTotalRemainingTraffic'],template:'<div>{{ formattedTotalRemainingTraffic }}</div>'}}}})
        await flushPromises()
    }
}
afterEach(()=>{
    view?.unmount()
    workspaceView?.unmount()
    workspaceView=undefined
    endMemberWorkspace()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
})
it('shows live balance and copies only the requested format',async()=>{
    await login()
    expect(router.currentRoute.value.path).toBe('/dashboard')
    expect(workspaceView.text()).toContain('197 GB')
    expect(workspaceView.html()).not.toContain(link)
    const copy=vi.spyOn(navigator.clipboard,'writeText').mockResolvedValue()
    for(const button of workspaceView.findAll('div.relative > .pill')){
        await button.trigger('click')
        const name=button.text()
        expect(workspaceView.get('.choices-menu').text()).toContain('一键导入 '+(name==='V2Ray'?'v2rayNG':name))
        await workspaceView.get('.choices-menu button:last-child').trigger('click')
        expect(copy).toHaveBeenLastCalledWith(link+'?format='+(name==='V2Ray'?'base64':name.toLowerCase()))
    }
    expect(copy).toHaveBeenCalledTimes(4)
})
it('automatically fills all three member dashboard routes',async()=>{
    await login()
    await router.push('/dashboard/groups')
    expect(workspaceView.text()).toContain('1 条线路')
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
    expect(workspaceView.find('.choices').exists()).toBe(false)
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
