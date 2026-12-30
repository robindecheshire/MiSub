import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import SwiftAccounts from '../../src/components/SwiftAccounts.vue'
const link='https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446/s/'+'a'.repeat(43)
let view
async function login(admin=false,total=200e9){
    const row={up:1e9,down:2e9,total,id:'friend1',enabled:true,gb:200,label:'Sample',revision:0}
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({users:[row],updated:1700000000})})))
    view=mount(SwiftAccounts,{props:{admin},global:{stubs:{RouterLink:RouterLinkStub,SwiftDownloads:true}}})
    if(!admin){
        await view.get('input').setValue(link)
        await view.get('form').trigger('submit')
    }
    await flushPromises()
}
afterEach(()=>{view?.unmount();vi.restoreAllMocks();vi.unstubAllGlobals()})
it('shows live balance and copies only the requested format',async()=>{
    await login()
    expect(view.text()).toContain('197 GB')
    expect(view.html()).not.toContain(link)
    const copy=vi.spyOn(navigator.clipboard,'writeText').mockResolvedValue()
    for(const button of view.findAll('div.relative > .pill')){
        await button.trigger('click')
        const name=button.text()
        expect(view.get('.choices-menu').text()).toContain('一键导入 '+(name==='V2Ray'?'v2rayNG':name))
        await view.get('.choices-menu button:last-child').trigger('click')
        expect(copy).toHaveBeenLastCalledWith(link+'?format='+(name==='V2Ray'?'base64':name.toLowerCase()))
    }
    expect(copy).toHaveBeenCalledTimes(4)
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
    expect(view.find('.choices').exists()).toBe(false)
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
