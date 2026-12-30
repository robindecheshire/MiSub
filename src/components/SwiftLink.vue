<script setup>
import {ref,onBeforeUnmount,onMounted} from 'vue'
import QRCode from 'qrcode'
const props=defineProps({account:String,loadLink:Function})
const visible=ref(false),loading=ref(false),url=ref(''),qr=ref(''),message=ref('')
let timer, generation=0
function hide(){
  generation++
  clearTimeout(timer)
  url.value=qr.value=message.value=''
  visible.value=loading.value=false
}
function protect(){if(document.hidden)hide()}
onMounted(()=>document.addEventListener('visibilitychange',protect))
onBeforeUnmount(()=>{hide();document.removeEventListener('visibilitychange',protect)})
async function action(mode){
  const id=++generation
  loading.value=true
  message.value=''
  try{
    const value=url.value||await props.loadLink(props.account)
    if(id!==generation)return
    if(mode==='copy'){
      await navigator.clipboard.writeText(value)
      if(id===generation)message.value='已复制，请仅交给对应用户。'
      return
    }
    const image=mode==='qr'?'data:image/svg+xml;base64,'+btoa(await QRCode.toString(value+'?format=clash',{type:'svg',width:480,margin:4})):''
    if(id!==generation)return
    url.value=value
    visible.value=mode==='view'
    qr.value=image
    clearTimeout(timer)
    timer=setTimeout(hide,60000)
  }catch{
    if(id===generation)message.value=mode==='copy'?'复制失败，请查看链接后手动复制。':'暂时无法获取链接，请检查管理密钥和订阅状态。'
  }finally{if(id===generation)loading.value=false}
}
</script>
<template>
  <div class="mt-3" @keydown.esc="hide">
    <div class="flex flex-wrap gap-2">
      <button :disabled="loading" @click="action('view')">查看链接</button>
      <button :disabled="loading" @click="action('copy')">复制链接</button>
      <button :disabled="loading" @click="action('qr')">Clash 扫码</button>
      <button v-if="url" @click="hide">隐藏</button>
    </div>
    <div v-if="url" class="mt-3 rounded-xl bg-gray-100 p-3 dark:bg-gray-800">
      <input v-if="visible" readonly :value="url" @click="$event.target.select()" aria-label="专属订阅链接" class="w-full bg-transparent font-mono text-sm">
      <img v-if="qr" :src="qr" alt="Clash 个人订阅二维码" class="mx-auto max-w-full" width="240">
      <p class="mt-2 text-xs">持有链接或二维码即可使用此订阅。60 秒后或离开标签页时隐藏。</p>
    </div>
    <div role="status" class="mt-2 text-sm">{{message}}</div>
  </div>
</template>
<style scoped>
button{padding:9px 14px;border:1px solid #8990a350;border-radius:12px;cursor:pointer}
button:hover{background:#80808014}
button:disabled{opacity:.55}
</style>
