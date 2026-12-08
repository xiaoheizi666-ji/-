const http=require('node:http'),fs=require('node:fs')
// 控制层：只暴露首页与两个静态资源，/api 负责解析 JSON、读取 X-User 并调用业务服务。
// 错误映射：报文过长或 JSON/参数非法返回 400，未定义路径返回 404，内部异常返回 500。
module.exports=function server(db){
 const execute=require('./service')(db)
 return http.createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  try{
   if(req.method==='GET'&&['/','/app.js','/style.css'].includes(req.url)){
    res.setHeader('Content-Type',({'/':'text/html','/app.js':'text/javascript','/style.css':'text/css'})[req.url]+';charset=utf-8')
    return res.end(fs.readFileSync(__dirname+'/web'+(req.url==='/'?'/index.html':req.url)))
   }
   res.setHeader('Content-Type','application/json;charset=utf-8')
   if(req.method!=='POST'||req.url!=='/api'){res.writeHead(404);return res.end('{}')}
   // 请求体上限 4096 个字符，防止异常大的输入占用内存。
   let body=''
   req.setEncoding('utf8')
   for await(const chunk of req){body+=chunk;if(body.length>4096)throw new RangeError('请求过长')}
   res.end(JSON.stringify(execute(req.headers['x-user'],JSON.parse(body))))
  }catch(e){
   // RangeError 为参数校验失败，SyntaxError 为破损 JSON，二者都返回 400。
   const bad=e instanceof RangeError||e instanceof SyntaxError
   res.writeHead(bad?400:500)
   res.end(JSON.stringify({error:e instanceof RangeError?e.message:bad?'格式错误':'服务异常'}))
  }
 })
}
// 仅监听回环地址，避免本地演示数据暴露到局域网。
if(require.main===module)module.exports(require('./repository')(__dirname+'/meal.db')).listen(3210,'127.0.0.1',()=>console.log('http://127.0.0.1:3210'))
