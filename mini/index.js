const meals=['早餐','午餐','晚餐']
const date=new Date()
const day=[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-')
// 微信小程序页面逻辑：加载时生成并保存本机标识，所有读写都通过后端 /api 完成。
// 搜索与收藏筛选在前端内存快照上完成；busy 用于阻止请求期间重复提交。
Page({
 data:{tabs:['发现','收藏','餐单','采购'],tab:0,meals,day,si:0,n:1,q:'',rows:[],plans:[],list:[],favs:[],busy:false},
 onLoad(){
  this.uid=wx.getStorageSync('uid')||Date.now().toString(36)+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2)
  wx.setStorageSync('uid',this.uid);this.send({op:'read'})
 },
 send(data){
  // 请求进行中直接忽略新操作，避免重复写入或竞态。
  if(this.data.busy)return
  this.setData({busy:true})
  wx.request({url:'http://127.0.0.1:3210/api',method:'POST',header:{'X-User':this.uid},data,
   success:r=>{
    if(r.statusCode!==200)return wx.showToast({title:r.data.error||'请求失败',icon:'none'})
    this.setData(r.data)
    if(data.op==='save')this.setData({tab:2,item:null})
    this.filter()
   },fail:()=>wx.showToast({title:'请检查本机服务',icon:'none'}),complete:()=>this.setData({busy:false})})
 },
 retry(){this.send({op:'read'})},
 filter(){
  const {q,tab,recipes=[],favs,item}=this.data
  this.setData({rows:recipes.filter(r=>(tab!==1||favs.includes(r.id))&&[r.name,r.meal,...r.items.map(i=>i.name)].some(t=>t.includes(q.trim()))),liked:!!item&&favs.includes(item.id)})
 },
 nav(e){this.setData({tab:+e.currentTarget.dataset.i,item:null,q:''});this.filter()},
 search(e){this.setData({q:e.detail.value});this.filter()},
 open(e){const item=this.data.rows[e.currentTarget.dataset.i];this.setData({item,si:meals.indexOf(item.meal),n:1});this.filter()},
 close(){this.setData({item:null})},
 like(){this.send({op:this.data.liked?'unlike':'like',rid:this.data.item.id})},
 change(e){this.setData({[e.currentTarget.dataset.key]:e.detail.value})},
 save(){
  // 同一日期和餐次已有安排时先询问是否替换；取消则不发送写请求。
  const {day,si,n,item,plans}=this.data,slot=meals[si]
  const go=()=>this.send({op:'save',day,slot,n:+n,rid:item.id})
  if(plans.some(p=>p.day===day&&p.slot===slot))wx.showModal({title:'替换该餐次原有食谱？',success:r=>{if(r.confirm)go()}})
  else go()
 },
 // 按用户、日期和餐次定位要移除的餐单项，确认后才调用接口。
 remove(e){const {day,slot}=this.data.plans[e.currentTarget.dataset.i];wx.showModal({title:'移除这份安排？',success:r=>{if(r.confirm)this.send({op:'remove',day,slot})}})}
})
