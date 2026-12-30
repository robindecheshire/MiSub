<script setup>
import { ref, onBeforeUnmount } from 'vue'
const props = defineProps({admin:Boolean})
const host = 'https://x8v3kn7q2mf9wr6j4t.294815.xyz:9446'
const input = ref(''), data = ref(null), busy = ref(false), note = ref(''), draft = ref(null)
let token = '', timer
const size = n => n === 0 ? '0 B' : n < 1e6 ? Math.ceil(n/1000)+' KB' : n < 1e9 ? (n/1e6).toFixed(2)+' MB' : +(n/1e9).toFixed(2)+' GB'
const status = u => !u.total ? '已暂停' : u.up+u.down>=u.total ? '已用完' : '正常'
const pending = u => props.admin && (u.enabled ? u.gb*1e9 : 0)!==u.total
function unlock(){
    let value = input.value.trim()
    if(!props.admin) {
        if (!value.startsWith(host+'/s/')) {note.value='请粘贴完整的 Swift Cloud 个人订阅链接';return}
        value=value.slice(host.length+3).split(/[?#]/)[0]
    }
    if(!/^[A-Za-z0-9_-]{43}$/.test(value)){note.value='请检查输入是否完整';return}
    token=value
    input.value=''
    request()
}
function lock(){
    clearTimeout(timer)
    token=''
    data.value=draft.value=null
    note.value=input.value=''
}
onBeforeUnmount(lock)
async function request(change=null){
    if(busy.value || !token)return
    if(change && (!change.enabled || change.gb*1e9<=change.up+change.down)
        && !confirm('这将暂停该用户的线路，可能让共享连接短暂重连。继续吗？'))return
    busy.value=true
    note.value=''
    clearTimeout(timer)
    try{
        const res=await fetch(host+(props.admin?'/v1/users':'/v1/me'),{
            method:change?'POST':'GET', credentials:'omit', redirect:'error', referrerPolicy:'no-referrer',
            headers:{Authorization:'Bearer '+token,...(change?{'Content-Type':'application/json'}:{})},
            body:change?JSON.stringify(change):undefined, signal:AbortSignal.timeout(10000)
        })
        if(!res.ok){
            if(res.status===409)draft.value=null
            note.value=({401:'凭据无效',403:'凭据无效或无权访问',409:'其他会话已修改，请刷新后重试',503:'计量暂时离线，请稍后刷新'})[res.status]||'请求失败，请检查输入'
            return
        }
        const result=await res.json()
        if(!token)return
        data.value=result
        if(change){draft.value=null;note.value='已保存，线路状态以同步结果为准'}
        timer=setTimeout(()=>{if(!draft.value)request()},result.users.some(pending)?16000:60000)
    }catch{note.value='连接失败，请刷新核实最新状态'}
    finally{busy.value=false}
}
async function install(app){
    const url=host+'/s/'+token
    if(app==='复制链接'){
        try{await navigator.clipboard.writeText(url);note.value='链接已复制，请勿转发'}
        catch{note.value='浏览器未允许复制，请使用原订阅链接'}
        return
    }
    location.href={
        Clash:'clash://install-config?url='+encodeURIComponent(url+'?format=clash')+'&name=SC-Meter',
        Shadowrocket:'shadowrocket://add/sub://'+btoa(url+'?format=shadowrocket')+'?remark=SC-Meter',
        Surge:'surge:///install-config?url='+encodeURIComponent(url+'?format=surge')
    }[app]
}
</script>

<template>
  <section class="sc rounded-3xl border border-gray-200 bg-white p-5 text-gray-900 shadow-sm sm:p-7 dark:border-gray-700 dark:bg-gray-900 dark:text-white" :class="admin?'':'mx-auto my-10 max-w-2xl'">
    <div class="line">
      <div>
        <small class="font-bold tracking-widest text-red-500">SWIFT CLOUD</small>
        <h2 class="mt-1 text-xl font-bold">{{admin?'共享用户管理':'我的订阅'}}</h2>
      </div>
      <RouterLink :to="admin?'/account':'/help'">{{admin?'个人用量与导入':'使用教程'}} ↗</RouterLink>
    </div>
    <form v-if="!data" @submit.prevent="unlock">
      <p>{{admin?'输入独立管理密钥，管理三地共享额度。':'粘贴个人订阅链接，查询本月用量。请勿将链接分享给他人。'}}</p>
      <div class="line">
        <input v-model="input" type="password" autocomplete="off" required :placeholder="admin?'管理密钥':'https://…'" :aria-label="admin?'管理密钥':'订阅链接'" class="flex-1">
        <button class="primary" :disabled="busy">{{busy?'查询中…':admin?'解锁管理':'查看订阅'}}</button>
      </div>
    </form>
    <template v-else>
      <div class="line mt-4">
        <span>同步于 {{new Date(data.updated*1000).toLocaleTimeString()}}</span>
        <button :disabled="busy||!!draft" @click="request()">刷新</button>
        <button :disabled="busy" @click="lock">退出</button>
      </div>
      <article v-for="u in data.users" :key="u.id||'me'" class="mt-5 border-t border-gray-200 pt-5 dark:border-gray-700">
        <div class="line">
          <strong>{{admin?u.label:'本月用量'}} <small v-if="admin && u.label!==u.id">{{u.id}}</small></strong>
          <span>{{pending(u)?'同步中':status(u)}}</span>
        </div>
        <div class="my-3 text-2xl font-bold tabular-nums">{{size(u.up+u.down)}} <small v-if="u.total" class="text-sm font-normal">/ {{size(u.total)}}</small></div>
        <progress v-if="u.total" :value="u.up+u.down" :max="u.total" class="block h-2 w-full accent-red-500" aria-label="本月流量"></progress>
        <p>上传 {{size(u.up)}}　下载 {{size(u.down)}}　剩余 {{size(Math.max(0,u.total-u.up-u.down))}}</p>
        <template v-if="admin">
          <form v-if="draft?.id===u.id" @submit.prevent="request(draft)" class="line">
            <label>备注 <input required maxlength="32" v-model.trim="draft.label"></label>
            <label>月额度 GB <input type="number" required min="1" max="200" v-model.number="draft.gb"></label>
            <label><input type="checkbox" v-model="draft.enabled"> 启用</label>
            <button class="primary" :disabled="busy">保存</button>
            <button type="button" :disabled="busy" @click="draft=null;request()">取消</button>
          </form>
          <button v-else :disabled="busy||!!draft" @click="draft={...u}">管理 · {{u.gb}} GB/月</button>
        </template>
        <div v-else-if="u.total" class="line">
          <button v-for="app in ['Clash','Shadowrocket','Surge','复制链接']" :key="app" :class="{primary:app==='Clash'}" @click="install(app)">{{app==='复制链接'?'':'导入 '}}{{app}}</button>
        </div>
      </article>
      <p>东京、俄勒冈、新加坡共用额度。每月 1 日 UTC 00:00 重置。</p>
    </template>
    <div role="status" class="mt-3">{{note}}</div>
  </section>
</template>

<style scoped>
.sc{font-size:14px;overflow-wrap:anywhere}
.line{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.line>:first-child{margin-right:auto}
p{margin:14px 0;opacity:.77;line-height:1.7}
input,button{max-width:100%;min-width:0;border:1px solid #9398a659;padding:10px 13px;border-radius:12px;background:transparent}
button{cursor:pointer;transition:background .18s}
button:hover{background:#8882}
button:disabled{opacity:.55;cursor:default}
button.primary{background:#d61c35;color:white;border-color:transparent}
button.primary:hover{background:#b91128}
</style>
