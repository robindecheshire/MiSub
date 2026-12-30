export async function loadAdminLink(host, key, account) {
    const res = await fetch(host+'/v1/link/'+encodeURIComponent(account), {
        headers:{Authorization:'Bearer '+key},cache:'no-store',credentials:'omit',
        redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)
    })
    if(!res.ok)throw new Error('Link unavailable')
    const {sealed}=await res.json()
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
