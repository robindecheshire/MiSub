// @vitest-environment node
import {afterEach,expect,it,vi} from 'vitest'
import {panelRequest} from '../../functions/modules/swift-panel.js'
import {authMiddleware} from '../../functions/modules/auth-middleware.js'
vi.mock('../../functions/modules/auth-middleware.js',()=>({authMiddleware:vi.fn()}))
vi.mock('../../functions/modules/utils.js',()=>({getAuthDebugInfo:async()=>({adminPassword:{isDefaultFallback:false}})}))
const origin='https://294815.xyz'
const env={MISUB_KV:{get:async()=> 'test-only'}}
function run(path,source=origin,method='GET'){
    return panelRequest(new Request(origin+'/api/swift'+path,{
        method, headers:{'X-Swift-Panel':'1',Origin:source,'Content-Type':'application/json',Cookie:'session=test'},
        body:method==='POST'?'{}':undefined
    }),env,path)
}
afterEach(()=>vi.unstubAllGlobals())
it('requires a session and restricts targets and writes',async()=>{
    vi.stubGlobal('fetch',vi.fn())
    authMiddleware.mockResolvedValue(false)
    expect((await run('/v1/users')).status).toBe(401)
    authMiddleware.mockResolvedValue(true)
    expect((await run('/v1/users','https://example.org','POST')).status).toBe(403)
    expect((await run('/v1/link/personal',origin,'POST')).status).toBe(405)
    expect((await run('/v1/other')).status).toBe(404)
    expect((await run('/enroll',origin,'POST')).status).toBe(404)
    expect(fetch).not.toHaveBeenCalled()
})
it.each(['GET','POST'])('keeps service authorization and browser cookies separate on %s',async method=>{
    authMiddleware.mockResolvedValue(true)
    vi.stubGlobal('fetch',vi.fn(async()=>Response.json({users:[]})))
    const res=await run('/v1/users',origin,method)
    expect(res.status).toBe(200)
    expect(res.headers.get('cache-control')).toContain('no-store')
    expect(await res.json()).toEqual({users:[]})
    const [,opts]=fetch.mock.calls[0]
    expect(opts.method).toBe(method)
    expect(opts.headers.Authorization).toBe('Bearer test-only')
    expect(opts.headers.Cookie).toBeUndefined()
})

it('does not follow upstream redirects with authorization',async()=>{
    authMiddleware.mockResolvedValue(true)
    vi.stubGlobal('fetch',vi.fn(async()=>Response.redirect('https://example.org/',302)))
    expect((await run('/v1/users')).status).toBe(502)
    expect(fetch.mock.calls[0][1].redirect).toBe('manual')
    expect(fetch).toHaveBeenCalledTimes(1)
})
