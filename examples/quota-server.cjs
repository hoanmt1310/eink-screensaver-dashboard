// SAMPLE data only. No account credentials or external requests.
const http=require('node:http');
http.createServer((req,res)=>{if(req.url!=='/agents'){res.writeHead(404);return res.end();}
res.setHeader('Content-Type','application/json');res.end(JSON.stringify({agents:['codex','claude','antigravity'].map((id,i)=>({id,label:'SAMPLE '+id,busy:false,quota:{h5:{remaining:72-i*10,reset:'SAMPLE'},week:{remaining:54,reset:'SAMPLE'}},note:'SAMPLE data only'}))}));}).listen(8899,'127.0.0.1',()=>console.log('SAMPLE: http://127.0.0.1:8899/agents'));
