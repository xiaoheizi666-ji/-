const {DatabaseSync}=require('node:sqlite')
// 持久化层：打开 SQLite（文件或 :memory:），启用外键、建表并导入 recipes.txt。
// 配方按文本行号生成 id，增补配方只能在末尾追加，避免既有收藏和餐单引用错位。
module.exports=function open(file){
 const db=new DatabaseSync(file)
 // 四张表：recipe（食谱）、ingredient（主料明细）、fav（收藏）、plan（餐单）。
 // plan 以 (uid, day, slot) 为联合主键，保证同一用户同一日期餐次只有一条安排。
 db.exec(`PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS recipe(id INTEGER PRIMARY KEY,name TEXT UNIQUE,meal TEXT,minutes INTEGER,steps TEXT);
 CREATE TABLE IF NOT EXISTS ingredient(rid INTEGER REFERENCES recipe,name TEXT,grams INTEGER CHECK(grams>0),PRIMARY KEY(rid,name));
 CREATE TABLE IF NOT EXISTS fav(uid TEXT,rid INTEGER REFERENCES recipe,PRIMARY KEY(uid,rid));
 CREATE TABLE IF NOT EXISTS plan(uid TEXT,day TEXT,slot TEXT,rid INTEGER REFERENCES recipe,n INTEGER CHECK(n BETWEEN 1 AND 6),PRIMARY KEY(uid,day,slot));`)
 const rows=require('node:fs').readFileSync(__dirname+'/recipes.txt','utf8').trim().split(/\r?\n/)
 db.exec('BEGIN')
 // 每行格式：菜名|餐次|耗时|主料名+克数（空格分隔）|做法；整批导入放在同一事务中。
 rows.forEach((line,i)=>{
  const [name,meal,min,items,steps]=line.split('|')
  db.prepare('INSERT INTO recipe VALUES(?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,meal=excluded.meal,minutes=excluded.minutes,steps=excluded.steps').run(i+1,name,meal,+min,steps)
  db.prepare('DELETE FROM ingredient WHERE rid=?').run(i+1)
  for(const item of items.split(' ')){
   const [,food,g]=item.match(/^(.+?)(\d+)$/)
   db.prepare('INSERT INTO ingredient VALUES(?,?,?)').run(i+1,food,+g)
  }
 })
 db.exec('COMMIT')
 return db
}
