const http = require('node:http');
const assert = require('node:assert/strict');
const {explain, cancelAI} = require('../dist-electron/ai');
(async () => {
 let received;
 const server=http.createServer(async(req,res)=>{
  let body='';for await(const part of req) body+=part;
  received={url:req.url,authorization:req.headers.authorization,body:JSON.parse(body)};
  if(req.url.startsWith('/slow'))return;
  const status=req.url.startsWith('/denied')?401:req.url.startsWith('/limited')?429:200;
  res.writeHead(status,{'content-type':'application/json'});
  res.end(JSON.stringify({choices:[{message:{content:'本地模拟解析'}}]}));
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const base='http://127.0.0.1:'+server.address().port;
 const request={prompt:'测试题目',settings:{baseUrl:base+'/v1',key:'mock-key',model:'mock-model'}};
 try {
  assert.equal(await explain(request),'本地模拟解析');
  assert.equal(received.url,'/v1/chat/completions');
  assert.equal(received.authorization,'Bearer mock-key');
  assert.equal(received.body.messages[0].content,'测试题目');
  assert.equal(received.body.model,'mock-model');
  await explain({...request,settings:{...request.settings,baseUrl:base+'/v1/chat/completions'}});
  assert.equal(received.url,'/v1/chat/completions');
  await assert.rejects(explain({...request,settings:{...request.settings,baseUrl:base+'/denied'}}),/无效或已过期/);
  await assert.rejects(explain({...request,settings:{...request.settings,baseUrl:base+'/limited'}}),/频繁或余额不足/);
  const pending=explain({...request,requestId:'cancel-test',settings:{...request.settings,baseUrl:base+'/slow'}});
  setTimeout(()=>cancelAI('cancel-test'),30);
  await assert.rejects(pending,/已取消/);
  await assert.rejects(explain({...request,settings:{...request.settings,key:''}}),/API Key/);
  console.log('AI adapter passed: local mock payload, endpoint normalization, 401/429, cancellation, missing key. No external AI request.');
 } finally {server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
})().catch(error=>{console.error(error);process.exitCode=1;});
