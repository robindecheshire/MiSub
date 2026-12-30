<script setup>
import SwiftLink from './SwiftLink.vue'
import {loadAdminLink, SWIFT_SUBSCRIPTION_ORIGIN as host} from '../lib/adminLink.js'
const resolveLink = account => loadAdminLink(host,account,expired)
import SwiftImport from './SwiftImport.vue'
import { useI18n } from '../i18n/index.js'
const { t } = useI18n()
import { useRouter } from 'vue-router'
import { endMemberWorkspace, formatSwiftBytes as size, startMemberWorkspace } from '../stores/member-workspace.js'
const remaining = u => Math.max(0,u.total-u.up-u.down)
const pct = u => u.total ? 100*remaining(u)/u.total : 0
import { computed, ref, onBeforeUnmount, onMounted } from 'vue'
const props = defineProps({admin:Boolean})
const router = useRouter()
const input = ref(''), data = ref(null), busy = ref(false), note = ref(''), draft = ref(null)
const allocated = computed(()=> (data.value?.users || []).filter(u=>!props.admin || u.total>0 || (u.enabled && u.gb>0) || u.up+u.down>0))
let token = '', timer
const status = u => !u.total ? '已暂停' : u.up+u.down>=u.total ? '已用完' : '正常'
const pending = u => props.admin && (u.enabled ? u.gb*1e9 : 0)!==u.total
let disposed=false
onMounted(()=>{if(props.admin)request()})
function expired(){
    lock()
    note.value='管理员登录已过期，请重新登录。'
}
function unlock(){
    let value = input.value.trim()
    if(!props.admin) {
        if (!value.startsWith(host+'/s/')) {note.value=t('swiftAccount.fullLink');return}
        value=value.slice(host.length+3).split(/[?#]/)[0]
    }
    if(!/^[A-Za-z0-9_-]{43}$/.test(value)){note.value=t('swiftAccount.incomplete');return}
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
onBeforeUnmount(()=>{disposed=true;lock()})
function schedule(delay){
    timer=setTimeout(()=>{
        if(disposed || draft.value)return
        if(document.hidden)schedule(delay)
        else request()
    },delay)
}
async function request(change=null){
    if(disposed || busy.value || (!props.admin && !token))return
    if(change && (!change.enabled || change.gb*1e9<=change.up+change.down)
        && !confirm('这将暂停该用户的线路，可能让共享连接短暂重连。继续吗？'))return
    busy.value=true
    note.value=''
    clearTimeout(timer)
    try{
        const res=await fetch(props.admin?'/api/swift/v1/users':host+'/v1/me',{
            method:change?'POST':'GET', credentials:props.admin?'same-origin':'omit', cache:'no-store', redirect:'error', referrerPolicy:'no-referrer',
            headers:{...(props.admin?{'X-Swift-Panel':'1'}:{Authorization:'Bearer '+token}),...(change?{'Content-Type':'application/json'}:{})},
            body:change?JSON.stringify(change):undefined, signal:AbortSignal.timeout(10000)
        })
        if(!res.ok){
            if(props.admin && [401,403].includes(res.status)){expired();return}
            if(!props.admin && [401,403].includes(res.status))lock()
            if(res.status===409)draft.value=null
            note.value=props.admin ? (({401:'凭据无效',403:'凭据无效或无权访问',409:'其他会话已修改，请刷新后重试',503:'计量暂时离线，请稍后刷新'})[res.status]||'请求失败，请检查输入') : t(res.status===401||res.status===403?'swiftAccount.invalid':res.status===503?'swiftAccount.offline':'swiftAccount.failed')
            return
        }
        const result=await res.json()
        if(disposed || (!props.admin && !token))return
        if(!props.admin){
            if(!Array.isArray(result.users) || result.users.length!==1)throw new Error('Invalid account')
            startMemberWorkspace(token,result)
            try {
                const failure = await router.replace({name:'Dashboard'})
                if(failure)throw failure
            } catch (error) {
                endMemberWorkspace()
                throw error
            }
            return
        }
        data.value=result
        if(change){draft.value=null;note.value='已保存，线路状态以同步结果为准'}
        schedule(result.users.some(pending)?30000:120000)
    }catch{note.value=props.admin?'连接失败，请刷新核实最新状态':t('swiftAccount.failed')}
    finally{busy.value=false}
}
</script>

<template>
  <div class="space-y-6">
  <div :class="{ 'account-columns': !admin }">
  <section v-if="!admin" class="info rounded-3xl border border-gray-200 bg-white p-5 sm:p-7 dark:border-gray-700 dark:bg-gray-900">
    <h2 class="flex items-center gap-2 font-semibold text-primary-600 dark:text-primary-400">
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 9h6l11-5v16L9 15H3zM9 9v6M5 15l2 6h4l-2-6"/></svg>
      {{ t('swiftAccount.notice') }}
    </h2>
    <h1>{{ t('swiftAccount.welcome') }}</h1>
    <p>{{ t('swiftAccount.intro') }}</p>
    <h3>{{ t('swiftAccount.traffic') }}</h3>
    <div class="regions"><span>{{ t('swiftAccount.tokyo') }} · 3</span><span>{{ t('swiftAccount.oregon') }} · 2</span><span>{{ t('swiftAccount.singapore') }} · 3</span></div>
    <p>{{ t('swiftAccount.metering') }}</p>
    <p>{{ t('swiftAccount.quota') }}</p>
    <h3>{{ t('swiftAccount.reminders') }}</h3>
    <ul>
      <li>{{ t('swiftAccount.privacy') }}</li>
      <li>{{ t('swiftAccount.abuse') }}</li>
      <li>{{ t('swiftAccount.troubleshoot') }}</li>
    </ul>
  </section>
  <section :class="{roster:admin}" class="sc min-w-0 rounded-3xl border border-gray-200 bg-white p-5 text-gray-900 shadow-sm sm:p-7 dark:border-gray-700 dark:bg-gray-900 dark:text-white">
    <div class="line">
      <div>
        <h2 class="text-xl font-bold">{{admin?'成员管理':t('swiftAccount.signInTitle')}}</h2>
      </div>
      <template v-if="admin && data">
        <span class="sync">同步于 {{new Date(data.updated*1000).toLocaleTimeString('zh-CN',{hour12:false})}}</span>
        <button :disabled="busy||!!draft" @click="request()">{{busy?'同步中…':'刷新'}}</button>
      </template>
    </div>
    <div v-if="admin && !data" class="line mt-4">
      <div v-if="busy" class="placeholder" role="status">正在加载成员和用量…</div>
      <template v-else>
        <button @click="request()">重试</button>
        <RouterLink to="/login">重新登录</RouterLink>
      </template>
    </div>
    <form v-else-if="!data" @submit.prevent="unlock">
      <p>{{ t('swiftAccount.signInPrompt') }}</p>
      <div class="line">
        <input v-model="input" type="password" autocomplete="off" required placeholder="https://…" :aria-label="t('swiftAccount.link')" class="flex-1">
        <button class="primary" :disabled="busy">{{busy?t('swiftAccount.signingIn'):t('actions.login')}}</button>
      </div>
    </form>
    <template v-else>
      <div v-if="admin" class="summary">
        <div>共享用户<strong>{{allocated.length}} 人</strong></div>
        <div>本月合计使用<strong>{{size(allocated.reduce((n,u)=>n+u.up+u.down,0))}}</strong></div>
        <div>生效额度合计<strong>{{size(allocated.reduce((n,u)=>n+u.total,0))}}</strong></div>
      </div>
      <div v-if="!admin" class="line mt-4">
        <span>同步于 {{new Date(data.updated*1000).toLocaleTimeString()}}</span>
        <button :disabled="busy||!!draft" @click="request()">刷新</button>
        <button v-if="!admin" :disabled="busy" @click="lock">退出</button>
      </div>
      <article v-for="u in allocated" :key="u.id||'me'" :data-testid="admin ? 'managed-member-row' : undefined" class="mt-5 border-t border-gray-200 pt-5 dark:border-gray-700">
        <div v-if="admin" class="identity">
          <span class="avatar" aria-hidden="true">{{Array.from(u.label||u.id)[0].toUpperCase()}}</span>
          <div><strong>{{u.label||u.id}}</strong>
          <small v-if="u.label && u.label!==u.id"> {{u.id}}</small>
          <div class="state" :class="{ok:!pending(u)&&status(u)==='正常'}">{{pending(u)?'同步中':status(u)}}</div></div>
        </div>
        <div v-else class="line">
          <strong>本月用量</strong>
          <span>{{status(u)}}</span>
        </div>
        <div v-if="!admin && u.total" class="ring" :style="{'--balance':pct(u)+'%'}">
          <div class="bg-white dark:bg-gray-900"><span>剩余流量</span><strong>{{size(remaining(u))}}</strong></div>
        </div>
        <div class="allocation">
        <div class="my-3 text-2xl font-bold tabular-nums">{{size(u.up+u.down)}} <small v-if="u.total" class="text-sm font-normal">/ {{size(u.total)}}</small></div>
        <progress v-if="admin && u.total" :value="u.up+u.down" :max="u.total" class="block h-2 w-full accent-red-500" aria-label="本月流量"></progress>
        <p>上传 {{size(u.up)}}　下载 {{size(u.down)}}<span v-if="admin">　剩余 {{size(remaining(u))}}</span></p>
        <div v-if="u.regions" class="mb-5 space-y-3">
          <div v-for="(r,code) in u.regions" :key="code">
            <div class="line"><strong>{{({JP:'东京',US:'俄勒冈',SG:'新加坡'})[code]}}</strong>
              <span>剩余 {{size(remaining(r))}} / {{size(r.total)}}</span>
            </div>
            <progress class="w-full h-2 accent-red-500" :aria-label="code+' 已用'" :max="r.total" :value="r.up+r.down"/>
          </div>
        </div>
        </div>
        <div v-if="admin" class="tools">
          <form v-if="draft?.id===u.id" @submit.prevent="request(draft)" class="line">
            <label>备注 <input required maxlength="32" v-model.trim="draft.label"></label>
            <label>月额度 GB <input type="number" required min="1" max="200" v-model.number="draft.gb"></label>
            <label><input type="checkbox" v-model="draft.enabled"> 启用</label>
            <button class="primary" :disabled="busy">保存</button>
            <button type="button" :disabled="busy" @click="draft=null;request()">取消</button>
          </form>
          <button v-else :disabled="busy||!!draft" @click="draft={...u}">管理</button>
          <SwiftLink v-if="u.enabled && u.total" :account="u.id" :load-link="resolveLink" />
        </div>
        <SwiftImport v-else-if="status(u)==='正常'" :url="host+'/s/'+token" />
        <p v-else>{{u.total?'本月额度已用完，重置后可继续使用。':'订阅已暂停，暂时无法导入。'}}</p>
      </article>
      <p v-if="admin && !allocated.length">暂无已分配成员。</p>
      <p v-if="admin">每位成员的额度在三地共享，每月 1 日北京时间 08:00 重置。调整后请等待计量同步。</p>
    </template>
    <div v-if="note" role="status" class="mt-3">{{note}}</div>
  </section>
  </div>
  </div>
</template>

<style scoped>
.account-columns{display:grid;grid-template-columns:minmax(0,1.23fr) minmax(0,1fr);gap:24px;align-items:start}
@media(max-width:880px){
  .account-columns{display:flex;flex-direction:column-reverse;gap:16px}
  .account-columns>section{width:100%}
}
.info{font-size:15px;line-height:1.8}
.info h1{font-size:clamp(23px,3vw,31px);line-height:1.25;margin-top:26px;font-weight:750}
.info h3{font-size:18px;font-weight:700;margin:22px 0 10px}
.info ul{padding-left:1.2em;list-style:disc}
.info li{margin-bottom:8px;opacity:.85}
.info li::marker{color:var(--color-primary)}
.regions,.summary{display:flex;flex-wrap:wrap;gap:8px}
.regions span,.summary div{border-radius:12px;padding:7px 12px;background:#8191ac14}
.summary{margin-top:20px}
.summary div{flex:1;padding:16px;min-width:138px}
.summary strong{display:block;font-size:21px;margin-top:6px}
.ring{width:165px;aspect-ratio:1;margin:18px auto;padding:14px;border-radius:50%;background:conic-gradient(var(--color-primary) var(--balance),#aab4ce42 0)}
.ring>div{height:100%;display:grid;place-content:center;text-align:center;border-radius:50%}
.ring strong{font-size:22px;font-variant-numeric:tabular-nums}

.sc{font-size:14px;overflow-wrap:anywhere}
.line{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.line>:first-child{margin-right:auto}
p{margin:14px 0;opacity:.77;line-height:1.7}
input,button{max-width:100%;min-width:0;border:1px solid #9398a659;padding:10px 13px;border-radius:12px;background:transparent}
button{cursor:pointer;transition:background .18s}
button:hover{background:#8882}
button:disabled{opacity:.55;cursor:default}
progress{appearance:none;border:0;border-radius:999px;overflow:hidden;color:var(--color-primary);background:var(--color-gray-200)}
:global(.dark) progress{background:var(--color-gray-700)}
progress::-webkit-progress-bar{background:transparent}
progress::-webkit-progress-value{background:var(--color-primary)}
progress::-moz-progress-bar{background:var(--color-primary)}
button.primary{background:var(--color-primary-600);color:white;border-color:transparent}
button.primary:hover{background:var(--color-primary-700)}

.roster{background:var(--sc-paper);border-color:var(--sc-edge);color:var(--sc-ink);box-shadow:var(--sc-shadow);border-radius:20px;padding:20px 22px;font-variant-numeric:tabular-nums}
.roster h2{font-size:18px}
.roster .sync,.roster p,.roster small,.roster .placeholder{color:var(--sc-muted);font-size:12px;opacity:1}
.placeholder{display:grid;width:100%;gap:12px}
.placeholder:after,.placeholder:before{content:"";height:42px;border-radius:12px;background:var(--sc-sky)}
.roster .summary{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0;margin:15px 0 6px;background:var(--sc-sky);padding:14px 0;border-radius:14px}
.roster .summary div{min-width:0;padding:0 16px;background:none;border-radius:0;color:var(--sc-muted);font-size:12px}
.roster .summary div+div{border-left:1px solid var(--sc-edge)}
.roster .summary strong{font-size:18px;color:var(--sc-ink);margin-top:3px}
.roster article{display:grid;grid-template-columns:minmax(130px,1fr) minmax(245px,2fr) minmax(300px,1.65fr);align-items:center;gap:20px;margin:0;padding:18px 0;border-color:var(--sc-edge)}
.roster article:first-of-type{border:0}
.identity,.tools{display:flex;align-items:center;gap:10px;min-width:0}
.avatar{display:grid;place-items:center;flex:none;width:36px;height:36px;border-radius:50%;background:var(--sc-sky);color:#3687c2;font-weight:700}
.identity small{margin-left:7px}
.state{font-size:12px;margin-top:3px;color:var(--sc-muted)}
.state:before{content:"";display:inline-block;width:6px;height:6px;margin-right:6px;background:currentColor;border-radius:50%;vertical-align:2px}
.state.ok{color:#15936d}
.roster .allocation>div:first-child{margin:0;font-size:16px;line-height:1.45}
.roster progress{height:5px;margin:7px 0;background:var(--sc-edge)}
.roster progress::-webkit-progress-value{background:#5ea9df}
.roster p{margin:0}
.roster>p{padding-top:12px;border-top:1px solid var(--sc-edge)}
.tools{flex-wrap:wrap;justify-content:flex-end;gap:8px}
.tools :deep(.mt-3:first-child),.tools>div{margin:0;min-width:0}
.tools :deep([role=status]:empty){display:none}
.roster :deep(button){border:1px solid var(--sc-edge);border-radius:20px;padding:8px 11px;font-size:13px;line-height:18px;color:var(--sc-muted)}
.roster :deep(button:hover),.tools>button{color:var(--color-primary-600);background:var(--sc-sky)}
.roster button.primary{color:white;background:#2779b6}
.roster article:has(form) .tools,.roster article:has([readonly],img[alt*="二维码"]) .tools{grid-column:1/-1;justify-content:flex-start}
.roster form{width:100%;padding:12px;border-radius:14px;background:var(--sc-sky)}
.roster label{min-width:0}
.roster input[type=number]{width:86px}
@media(max-width:1050px){
.roster article{grid-template-columns:minmax(110px,1fr) 2fr;gap:12px}
.tools{grid-column:1/-1;justify-content:flex-start}
}
@media(max-width:600px){
.roster{padding:16px 12px}
.roster .summary div{padding:0 7px;font-size:11px}
.roster .summary strong{font-size:14px}
.roster article{grid-template-columns:1fr}
.roster :deep(button){padding:8px;font-size:12px}
.roster .sync{font-size:11px}
.tools{gap:5px}
.tools :deep(.gap-2){gap:5px}
}
</style>
