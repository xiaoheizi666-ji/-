// 自动化回归：业务规则、HTTP 接口、性能采样和微信页面事件模拟，共 20 组检查。
// 测试使用独立内存数据库和随机本地端口，不会改动演示用的 meal.db。
const assert=require('node:assert/strict'),open=require('./repository'),db=open(':memory:'),run=require('./service')(db)
const a='a'.repeat(32),b='b'.repeat(32),x={op:'save',day:'2027-01-03',slot:'午餐',rid:5,n:2}
let count=0
const pass=t=>console.log(++count,t,'PASS')
assert.equal(run(a).recipes.length,12);pass('初始食谱')
for(const n of [0,-1,7,1.5,'2'])assert.throws(()=>run(a,{...x,n}),RangeError)
pass('非法份数')
for(const day of ['2027-02-29','错误','2027-13-01'])assert.throws(()=>run(a,{...x,day}),RangeError)
pass('日期校验')
for(const patch of [{rid:99},{slot:'夜宵'},{op:'drop'}])assert.throws(()=>run(a,{...x,...patch}),RangeError)
pass('编号餐次操作校验')
run(a,{op:'like',rid:5});assert.deepEqual(run(a,{op:'like',rid:5}).favs,[5]);pass('收藏去重')
assert.equal(run(a,{op:'unlike',rid:5}).favs.length,0);pass('取消收藏')
const tomato=v=>v.list.find(i=>i.name==='番茄')?.grams||0
assert.equal(tomato(run(a,x)),300);pass('两份换算')
assert.equal(run(a,x).plans.length,1);pass('重复保存')
assert.equal(tomato(run(a,{...x,slot:'晚餐',n:1,rid:10})),400);pass('跨餐合并')
assert.equal(tomato(run(a,{...x,rid:6})),100);pass('替换扣除旧食材')
assert.equal(run(b).list.length,0);pass('不同标识隔离')
assert.equal(run(a,{...x,op:'remove'}).plans.length,1);pass('删除指定餐次')
assert.equal(tomato(run(a,{...x,day:'2027-01-04',n:6})),1000);pass('跨日与上界')
assert.throws(()=>run(''),RangeError);pass('空标识')
assert.throws(()=>run(a,[]),RangeError);pass('空数组拒绝')
const s=require('./server')(db)
s.listen(0,'127.0.0.1',async()=>{
try{
 const url='http://127.0.0.1:'+s.address().port
 const post=body=>fetch(url+'/api',{method:'POST',headers:{'X-User':a},body})
 assert.equal((await post('{')).status,400);assert.equal((await post('x'.repeat(4097))).status,400);pass('错误和超长报文')
 for(const path of ['/','/app.js','/style.css'])assert.equal((await fetch(url+path)).status,200)
 pass('静态入口')
 const times=[]
 for(let i=0;i<100;i++){
  const t=performance.now(),v=await (await post('{}')).json()
  assert.equal(tomato(v),1000);times.push(performance.now()-t)
 }
 console.log('100 POST read p95(ms)',times.sort((a,b)=>a-b)[94].toFixed(2))
 // 模拟微信页面生命周期与数据绑定，调用真实业务层
 let page
 global.Page=p=>page=p
 global.wx={getStorageSync:()=>b,setStorageSync(){},request(o){o.success({statusCode:200,data:run(o.header['X-User'],o.data)});o.complete()},showModal:o=>o.success({confirm:true})}
 require('./mini/index')
 page.setData=v=>Object.assign(page.data,v)
 page.onLoad();page.search({detail:{value:'番茄'}});assert.equal(page.data.rows.length,3);pass('模拟小程序搜索')
 const event=i=>({currentTarget:{dataset:{i}}})
 page.open(event(1));page.like();assert.equal(page.data.liked,true);page.save()
 assert.equal(page.data.plans[0].name,'番茄豆腐饭');pass('模拟详情收藏和保存')
 page.remove(event(0));assert.equal(page.data.list.length,0);pass('模拟移除清空')
}finally{s.close()}
})

