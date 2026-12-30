<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
const props = defineProps({ url: {type:String,required:true} })
const panel=ref(null)
function dismiss(event) {
    if (!panel.value?.contains(event.target)) open.value=''
}
onMounted(()=>document.addEventListener('pointerdown',dismiss))
onBeforeUnmount(()=>document.removeEventListener('pointerdown',dismiss))
const apps = ['Clash','V2Ray','Shadowrocket','Surge']
const open = ref(''), notice = ref('')
const address = app => props.url+'?format='+(app==='V2Ray'?'base64':app.toLowerCase())
async function copy(app) {
    open.value=''
    try {
        await navigator.clipboard.writeText(address(app))
        notice.value=(app || '通用')+' 订阅链接已复制，请勿转发。'
    } catch {notice.value='复制失败，请允许浏览器访问剪贴板后重试。'}
}
function launch(app) {
    const url=address(app)
    open.value=''
    notice.value='若未打开 '+app+'，请复制对应的订阅链接，在客户端内手动添加。'
    window.location.href={
        Clash:'clash://install-config?url='+encodeURIComponent(url)+'&name=SC-Meter',
        V2Ray:'v2rayng://install-config/?url='+encodeURIComponent(url),
        Shadowrocket:'shadowrocket://add/sub://'+btoa(url)+'?remark=SC-Meter',
        Surge:'surge:///install-config?url='+encodeURIComponent(url)
    }[app]
}
</script>
<template>
  <div ref="panel" class="quick" @keydown.esc="open=''">
    <div class="flex items-center justify-between gap-2">
      <h2 class="text-base font-bold">便捷导入</h2>
      <RouterLink to="/help" target="_blank" rel="noopener">使用教程 ↗</RouterLink>
    </div>
    <div class="choices">
      <div v-for="app in apps" :key="app" class="relative" @focusout="e=>{if(e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && open===app)open=''}">
        <button class="pill" :aria-expanded="open===app" @click="open=open===app?'':app">
          {{app}} <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 6l5 5 5-5" stroke="currentColor" stroke-width="2"/></svg>
        </button>
        <div v-if="open===app" class="choices-menu bg-white dark:bg-gray-800">
          <button @click="launch(app)">一键导入 {{app==='V2Ray'?'v2rayNG':app}}</button>
          <button @click="copy(app)">复制 {{app}} 链接</button>
        </div>
      </div>
    </div>
    <p role="status">{{notice||'选择客户端后，可一键导入或复制专用链接。'}}</p>
  </div>
</template>
<style scoped>
.quick{border-top:1px solid #8990a32a;padding-top:19px}
.choices{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-top:16px}
button{font-weight:600;cursor:pointer;width:100%;min-height:44px;font-size:14px}
.pill{display:flex;align-items:center;justify-content:center;gap:6px;background:var(--color-primary);color:white;border-radius:30px;transition:filter .18s}
.choices>div:nth-child(2) .pill{background:var(--color-orange-700)}
.choices>div:nth-child(3) .pill{background:var(--color-primary-700)}
.choices>div:nth-child(4) .pill{background:var(--color-amber-700)}
.pill:hover,.pill[aria-expanded=true]{filter:brightness(.9)}
.choices-menu{position:absolute;top:calc(100% + 6px);left:0;width:max-content;z-index:10;border:1px solid #8990a337;border-radius:15px;padding:5px;box-shadow:0 10px 30px #16284924}
.choices>div:nth-child(even) .choices-menu{left:auto;right:0}
.choices-menu button{display:block;text-align:left;padding:0 13px;border-radius:10px}
.choices-menu button:hover{background:#8990a318}
p{font-size:13px;margin-top:14px;opacity:.8}
@media(max-width:430px){.choices{grid-template-columns:1fr}.choices-menu{position:static;width:100%;margin-top:5px;box-shadow:none}}
</style>
