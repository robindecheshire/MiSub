import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import SwiftAccounts from '../../src/components/SwiftAccounts.vue'
const link='https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446/s/'+'a'.repeat(43)
let view
async function login(admin=false,total=200e9){
    const row={up:1e9,down:2e9,total,id:'friend1',enabled:true,gb:200,label:'Sample',revision:0}
    vi.stubGlobal('fetch',vi.fn(async()=>({ok:true,json:async()=>({users:[row],updated:1700000000})})))
    view=mount(SwiftAccounts,{props:{admin},global:{stubs:{RouterLink:RouterLinkStub}}})
    await view.get('input').setValue(admin?'b'.repeat(43):link)
    await view.get('form').trigger('submit')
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
        expect(view.get('.choices-menu').text()).toContain('一键导入 '+name)
        await view.get('.choices-menu button:last-child').trigger('click')
        expect(copy).toHaveBeenLastCalledWith(link+'?format='+name.toLowerCase())
    }
    expect(copy).toHaveBeenCalledTimes(3)
    await view.get('.choices > button.pill').trigger('click')
    expect(copy).toHaveBeenLastCalledWith(link)
})
it.each([0,3e9])('does not offer import for unavailable accounts %i',async total=>{
    await login(false,total)
    expect(view.find('.choices').exists()).toBe(false)
})
it('shows real accounts without legacy onboarding or an import for the admin key',async()=>{
    await login(true)
    expect(view.text()).toContain('Sample')
    expect(view.text()).not.toMatch(/MiSub|机场订阅|工单|便捷导入/)
    expect(view.find('.summary').exists()).toBe(true)
    expect(fetch.mock.calls[0][0]).toMatch(/\/v1\/users$/)
})
