// 参数校验：约束不满足即抛 RangeError，由 server.js 映射为 HTTP 400。
function check(ok,msg){if(!ok)throw new RangeError(msg)}
module.exports=db=>{
 const all=(sql,...a)=>db.prepare(sql).all(...a)
 // 食谱目录在服务启动时一次读入内存，后续请求和客户端检索都复用这份快照。
 const recipes=all('SELECT * FROM recipe').map(r=>({...r,items:all('SELECT name,grams FROM ingredient WHERE rid=?',r.id)}))
 return function execute(uid,x={}){
  // 用户标识由客户端本地生成：24 至 64 位小写字母、数字或连字符。
  check(typeof uid==='string'&&/^[a-z0-9-]{24,64}$/.test(uid),'请重新打开应用')
  // 请求体必须是普通对象；数组也满足 typeof === 'object'，必须显式排除（缺陷 D01）。
  check(x&&typeof x==='object'&&!Array.isArray(x),'请求无效')
  const {op='read',rid,day,slot,n}=x
  check(['read','save','remove','like','unlike'].includes(op),'操作无效')
  if(['save','like','unlike'].includes(op))check(recipes.some(r=>r.id===rid),'食谱不存在')
  if(['save','remove'].includes(op)){
   // 日期先检查 YYYY-MM-DD 结构，再转 Date 回读，拒绝 2027-02-29 等不存在的日期。
   check(typeof day==='string'&&/^20\d\d-\d\d-\d\d$/.test(day)&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().startsWith(day),'日期无效')
   check(['早餐','午餐','晚餐'].includes(slot),'餐次无效')
  }
  if(op==='save'){
   check(Number.isInteger(n)&&n>=1&&n<=6,'份数应为 1 至 6 的整数')
   // 联合主键冲突时更新原行：新增与替换共用同一写法，重复保存不会多出一餐。
   db.prepare('INSERT INTO plan VALUES(?,?,?,?,?) ON CONFLICT(uid,day,slot) DO UPDATE SET rid=excluded.rid,n=excluded.n').run(uid,day,slot,rid,n)
  }
  if(op==='remove')db.prepare('DELETE FROM plan WHERE uid=? AND day=? AND slot=?').run(uid,day,slot)
  if(op==='like')db.prepare('INSERT OR IGNORE INTO fav VALUES(?,?)').run(uid,rid)
  if(op==='unlike')db.prepare('DELETE FROM fav WHERE uid=? AND rid=?').run(uid,rid)
  // 采购清单按当前餐单实时计算：先按 uid 限定用户，再按 rid 连接主料，
  // 最后按食材名称分组求 SUM(grams * n)，因此换餐或移除后不会残留旧值。
  return {recipes,favs:all('SELECT rid FROM fav WHERE uid=?',uid).map(a=>a.rid),
   plans:all("SELECT day,slot,rid,n,name FROM plan JOIN recipe ON id=rid WHERE uid=? ORDER BY day,CASE slot WHEN '早餐' THEN 1 WHEN '午餐' THEN 2 ELSE 3 END",uid),
   list:all('SELECT i.name,SUM(i.grams*p.n) grams FROM plan p JOIN ingredient i ON p.rid=i.rid WHERE p.uid=? GROUP BY i.name ORDER BY i.name',uid)}
 }
}

