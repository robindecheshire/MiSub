import { mount,flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import SwiftLink from '../../src/components/SwiftLink.vue'
it('requests one link on demand and hides it after one minute',async()=>{
    vi.useFakeTimers({toFake:['setTimeout','clearTimeout']})
    const loadLink=vi.fn(async()=> 'https://example.org/s/sample')
    const w=mount(SwiftLink,{props:{account:'personal',loadLink}})
    try{
        expect(loadLink).not.toHaveBeenCalled()
        await w.get('button').trigger('click')
        await flushPromises()
        expect(loadLink).toHaveBeenCalledWith('personal')
        expect(w.get('input').element.value).toBe('https://example.org/s/sample')
        await vi.advanceTimersByTimeAsync(60000)
        expect(w.find('input').exists()).toBe(false)
        await w.findAll('button')[2].trigger('click')
        await flushPromises()
        expect(w.get('img').attributes('src')).toMatch(/^data:image\/svg/)
        await w.findAll('button')[3].trigger('click')
        expect(w.find('img').exists()).toBe(false)
    }finally{w.unmount();vi.useRealTimers()}
})
