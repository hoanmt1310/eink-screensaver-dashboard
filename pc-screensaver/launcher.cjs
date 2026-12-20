const {spawn}=require('node:child_process'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const arg=process.argv[2]||'/s';if(!/^\/s$/i.test(arg)){console.log('Dùng: node launcher.cjs /s. Không hỗ trợ preview /p hoặc cài đặt /c.');return;}
 const exe=[process.env['PROGRAMFILES(X86)']+'/Microsoft/Edge/Application/msedge.exe',process.env.PROGRAMFILES+'/Microsoft/Edge/Application/msedge.exe',process.env.PROGRAMFILES+'/Google/Chrome/Application/chrome.exe'].find(fs.existsSync);if(!exe)throw Error('Không tìm thấy Edge/Chrome');
 if(typeof WebSocket==='undefined')throw Error('Launcher cần Node.js >=22 (WebSocket có sẵn).');
 const url=new URL(process.env.SCREENSAVER_URL||'http://localhost:3001/');if(!['localhost','127.0.0.1'].includes(url.hostname)||url.protocol!=='http:')throw Error('Chỉ hỗ trợ dashboard HTTP localhost');url.searchParams.set('exitOnInput','1');
 const response=await fetch(url);if(!response.ok)throw Error('Dashboard chưa sẵn sàng: HTTP '+response.status);
 const profile=fs.mkdtempSync(path.join(os.tmpdir(),'still-screensaver-'));
 const child=spawn(exe,['--kiosk','about:blank','--edge-kiosk-type=fullscreen','--no-first-run','--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile],{windowsHide:true,stdio:'ignore'});
 let ws;
 try{
 let port;for(let i=0;i<100;i++){try{port=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split('\n')[0];break;}catch{}await sleep(100);}if(!port)throw Error('Không kết nối được trình duyệt riêng');
 const pages=await(await fetch('http://127.0.0.1:'+port+'/json')).json();ws=new WebSocket(pages.find(p=>p.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});
 let id=0;const pending=new Map();function send(method,params={}){return new Promise((resolve,reject)=>{pending.set(++id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));});}
 ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);if(p)m.error?p.reject(m.error):p.resolve(m.result);}if(m.method==='Runtime.bindingCalled'&&m.params.name==='screensaverExit')send('Browser.close').catch(()=>{});};
 await send('Runtime.enable');await send('Runtime.addBinding',{name:'screensaverExit'});await send('Page.navigate',{url:url.href});
 await new Promise(r=>child.once('exit',r));
 }finally{if(ws)ws.close();if(child.exitCode===null)child.kill();/* Profile giữ trong TEMP để tránh xóa khi Edge còn đang thoát. */}
})().catch(e=>{console.error(e.message);process.exitCode=1});
