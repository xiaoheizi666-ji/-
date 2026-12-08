// 浏览器演示端：以 localStorage 中的随机标识区分用户，所有数据由本地服务 /api 返回。
const $=s=>document.querySelector(s), uid=localStorage.uid ||= crypto.randomUUID()
let state,tab=0,item,busy=false
const titles=['今天想吃什么？','我的收藏','我的餐单','采购清单']
// 日期输入默认取本地时区的今天，避免 toISOString 的 UTC 偏移造成跨日错误。
const date=new Date()
$('#date').value=new Date(+date-date.getTimezoneOffset()*60000).toISOString().slice(0,10)
// 统一发送请求：busy 期间拦截重复提交，成功后用返回快照刷新页面。
async function send(data){
 if(busy)return
 busy=true
 try{
 const r=await fetch('/api',{method:'POST',headers:{'X-User':uid,'Content-Type':'application/json'},body:JSON.stringify(data)})
 const v=await r.json()
 if(!r.ok)throw Error(v.error)
 state=v
 if(data.op==='save'){$('dialog').close();tab=2}
 render()
 }catch(e){alert('操作失败，请检查本地服务。'+e.message)}finally{busy=false}
}
// 打开详情：展示单份主料和做法，默认份数为 1，建议餐次取食谱自带餐次。
function openItem(r){
 item=r;$('#n').value=1;$('#slot').value=r.meal
 $('h2').textContent=r.name;$('#steps').textContent=r.steps
 $('#items').textContent='每份主料 · '+r.items.map(i=>i.name+i.grams+'克').join('、')
 likeText();$('dialog').showModal()
}
function likeText(){if(item)$('#like').textContent=state.favs.includes(item.id)?'取消收藏':'加入收藏'}
function render(){
 likeText()
 $('h1').textContent=titles[tab]
 document.querySelectorAll('nav button').forEach((b,i)=>b.className=i===tab?'on':'')
 $('#q').hidden=tab>1
 const q=$('#q').value.trim()
 const rows=tab===3?state.list:tab===2?state.plans:state.recipes.filter(r=>(!tab||state.favs.includes(r.id))&&[r.name,r.meal,...r.items.map(i=>i.name)].some(v=>v.includes(q)))
 $('section').replaceChildren()
 $('#hint').textContent=rows.length?['共 '+rows.length+' 道食谱','已收藏 · 匹配 '+rows.length+' 道','按日期排列 · 每个餐次保留一道食谱','合并餐单中所有日期的主料'][tab]:['没有匹配食谱','暂无匹配收藏','从食谱详情添加第一餐','餐单为空'][tab]
 for(const r of rows){
 const el=document.createElement(tab<2?'button':'article')
 function add(tag,str){const t=document.createElement(tag);t.textContent=str;el.append(t);return t}
 if(tab<2){add('small',r.meal+'　/　'+r.minutes+' 分钟');add('b',r.name);add('span',r.items.map(i=>i.name).join(' · '));el.onclick=()=>openItem(r)}
 else if(tab===2){add('button','移除').onclick=()=>{if(confirm('移除这份安排？'))send({op:'remove',day:r.day,slot:r.slot})};add('span',r.day+' · '+r.slot);add('b',r.name+' × '+r.n)}
 else{add('span',r.name);add('b',r.grams+' 克')}
 $('section').append(el)
 }
}
;['发现','收藏','餐单','采购'].forEach((t,i)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{tab=i;$('#q').value='';if(state)render()};$('nav').append(b)})
$('#q').oninput=()=>state&&render()
$('#back').onclick=()=>$('dialog').close()
$('#like').onclick=()=>send({op:state.favs.includes(item.id)?'unlike':'like',rid:item.id})
// 提交前检查本地快照中是否已有同位置安排，必要时弹出替换确认。
$('form').onsubmit=e=>{
 e.preventDefault()
 const day=$('#date').value,slot=$('#slot').value
 if(state.plans.some(p=>p.day===day&&p.slot===slot)&&!confirm('替换该餐次原有食谱？'))return
 send({op:'save',day,slot,rid:item.id,n:+$('#n').value})
}
send({op:'read'})
