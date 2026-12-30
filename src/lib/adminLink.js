export const SWIFT_SUBSCRIPTION_ORIGIN = 'https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446'

export async function loadAdminLink(host, account, expired) {
    const res = await fetch('/api/swift/v1/link/'+encodeURIComponent(account), {
        headers:{'X-Swift-Panel':'1'},cache:'no-store',credentials:'same-origin',
        redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)
    })
    if([401,403].includes(res.status))expired?.()
    if(!res.ok)throw new Error('Link unavailable')
    const {url}=await res.json()
    if(!url.startsWith(host+'/s/') || !/^[A-Za-z0-9_-]{43}$/.test(url.slice(host.length+3)))throw new Error('Invalid link')
    return url
}
