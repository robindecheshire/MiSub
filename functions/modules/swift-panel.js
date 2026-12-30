import {authMiddleware} from './auth-middleware.js'
import {getAuthDebugInfo} from './utils.js'

const origin = 'https://294815.xyz'
const host = 'https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446'
const slot = 'SC_PRIVATE_PANEL_V1'
function reply(status, data = {}) {
    return Response.json(data, {status, headers: {'Cache-Control':'private, no-store','Vary':'Cookie'}})
}

async function upstream(path, key, body) {
    return fetch(host+path, {
        method:body ? 'POST' : 'GET', body, redirect:'manual',
        headers:{'Cache-Control':'no-store',Authorization:'Bearer '+key, 'Content-Type':'application/json', Origin:origin},
        signal:AbortSignal.timeout(8500)
    })
}

export async function panelRequest(request,env,path) {
    const post=request.method==='POST'
    if(new URL(request.url).origin!==origin || request.headers.get('X-Swift-Panel')!=='1' ||
        (post && request.headers.get('Origin')!==origin)) return reply(403)
    let stage='fetch'
    try {
        if(path==='/enroll' && post){
            const key=request.headers.get('X-Provision')||''
            const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key))
            if(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')!=='1d4fec99901e89cb66a38187de0bab0ef5dd5e41065c40a7d29a948a21e25a94')return reply(403)
            const res=await upstream('/v1/users',key)
            if(!res.ok)return reply(424,{status:res.status})
            stage='users'
            const users=(await res.json()).users
            for(const id of ['personal',...users.filter(u=>u.enabled).map(u=>u.id)]){
                stage='links'
                const link=await upstream('/v1/link/'+id,key)
                await decryptAdminLink(host,key,id,(await link.json()).sealed)
            }
            stage='kv'
            if(!env.MISUB_KV)return reply(503)
            if(!await env.MISUB_KV.get(slot))await env.MISUB_KV.put(slot,key)
            return reply(200,{checked:users.length,ready:(await env.MISUB_KV.get(slot))===key, fallback:(await getAuthDebugInfo(env)).adminPassword.isDefaultFallback})
        }
        if(!await authMiddleware(request,env))return reply(401)
        if((await getAuthDebugInfo(env)).adminPassword.isDefaultFallback)return reply(403)
        const match=/^\/v1\/link\/([A-Za-z0-9_-]{1,48})$/.exec(path)
        if(!match && path!=='/v1/users')return reply(404)
        if(request.method!=='GET' && (!post||match))return reply(405)
        let body
        if(post){
            if(request.headers.get('Content-Type')!=='application/json' ||
                !(Number(request.headers.get('Content-Length'))<=1024))return reply(400)
            body=await request.text()
            if(!body || new TextEncoder().encode(body).length>1024)return reply(400)
        }
        const key=await env.MISUB_KV.get(slot)
        if(!key)return reply(503)
        const res=await upstream(path,key,body)
        if(!res.ok)return reply([400,404,409,503].includes(res.status)?res.status:502)
        const result=await res.json()
        if(!match)return reply(200,result)
        const url=await decryptAdminLink(host,key,match[1],result.sealed)
        return reply(200,{url})
    }catch(e){return path==='/enroll'?reply(424,{status:stage+'-'+e.name+'-'+String(e.message).replace(/[\w-]{24,}/g,'***').slice(0,110)}):reply(502)}
}

async function decryptAdminLink(host,key,account,sealed) {
    const bytes=Uint8Array.from(atob(sealed),c=>c.charCodeAt(0))
    const encoder=new TextEncoder()
    const digest=await crypto.subtle.digest('SHA-256',encoder.encode('SC-Meter links v1:'+key))
    const aes=await crypto.subtle.importKey('raw',digest,'AES-GCM',false,['decrypt'])
    const raw=await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes.slice(0,12),
        additionalData:encoder.encode(account)},aes,bytes.slice(12))
    const token=new TextDecoder().decode(raw)
    if(!/^[A-Za-z0-9_-]{43}$/.test(token))throw new Error('Invalid token')
    return host+'/s/'+token
}
