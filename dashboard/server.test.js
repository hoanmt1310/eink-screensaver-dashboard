const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs/promises'),path=require('node:path');
test('config persistence, note CRUD, SSE, validation, revision and route isolation',async()=>{
 const dir=await fs.mkdtemp(path.join(__dirname,'.test-run-'));let server,reader;
 try{for(const n of ['ai-agents.js','server.js','time-sync.js','config.default.json','uptime-kuma.js','config-store.js','kuma-history.js'])await fs.copyFile(path.join(__dirname,n),path.join(dir,n));await fs.cp(path.join(__dirname,'public'),path.join(dir,'public'),{recursive:true});const legacy=JSON.parse(await fs.readFile(path.join(dir,'config.default.json'),'utf8'));delete legacy.hourlyWeather;delete legacy.notice.lunarCalendar;legacy.serviceStatus={enabled:true};await fs.writeFile(path.join(dir,'config.json'),JSON.stringify(legacy));process.env.PORT='0';process.env.DISABLE_NTP='1';server=await require(path.join(dir,'server.js')).start();const base='http://127.0.0.1:'+server.address().port;
 for(const route of ['/','/admin','/screensaver','/screensaver.css','/screensaver.js','/calendar.js','/notice.js','/style.css'])assert.equal((await fetch(base+route)).status,200);
 assert.equal((await fetch(base+'/api/ai-agents')).status,200);assert.equal((await fetch(base+'/api/ai-agents/test',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({endpointUrl:'file:///invalid'})})).status,400);
 let state=await (await fetch(base+'/api/config')).json();assert.equal(state.config.music,undefined);assert.equal(state.config.hourlyWeather.enabled,true);assert.equal(state.config.notice.lunarCalendar,true);assert.equal((await fetch(base+'/api/services')).status,404);assert.equal(state.config.clock.enabled,true);assert.equal(state.config.weather.enabled,true);assert.equal(state.config.uptimeKuma.enabled,false);assert.equal(state.config.uptimeKuma.apiKey,undefined);
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'config.json'),'utf8')),JSON.parse(await fs.readFile(path.join(dir,'config.default.json'),'utf8')));
 assert.equal(state.config.serviceStatus,undefined);
 const stream=await fetch(base+'/api/events');reader=stream.body.getReader();assert.match(new TextDecoder().decode((await reader.read()).value),/event: config/);
 async function put(c,revision=state.revision){return fetch(base+'/api/config',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify({config:c,revision})});}
 let c=structuredClone(state.config);c.notice.events=[{title:'Sinh nhật <script>',subtitle:'08:30',date:'2026-12-02',repeat:'yearly',color:'#ee4455'}];c.rotation=90;let r=await put(c);assert.equal(r.status,200);state=await r.json();assert.match(new TextDecoder().decode((await reader.read()).value),/Sinh nhật/);assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'config.json'),'utf8')).notice.events,c.notice.events);assert.deepEqual((await (await fetch(base+'/api/config')).json()).config.notice.events,c.notice.events);
 assert.equal((await fetch(base+'/api/device/telemetry')).status,404);assert.equal((await fetch(base+'/api/phone-action',{method:'POST'})).status,404);
 assert.equal((await put(c,0)).status,409);for(const mutate of [x=>x.hourlyWeather.hours=0,x=>x.hourlyWeather.enabled='invalid',x=>x.notice.lunarCalendar='false',x=>x.notice.lunarCalendar=0,x=>x.notice.lunarCalendar=null,x=>x.dimmer=100,x=>x.theme='invalid',x=>x.notice.events[0].date='2026-02-30']){let bad=structuredClone(c);mutate(bad);assert.equal((await put(bad)).status,400);}
 c.notice.lunarCalendar=false;r=await put(c);assert.equal(r.status,200);state=await r.json();assert.match(new TextDecoder().decode((await reader.read()).value),/"lunarCalendar":false/);assert.equal(JSON.parse(await fs.readFile(path.join(dir,'config.json'),'utf8')).notice.lunarCalendar,false);
 c.notice.lunarCalendar=true;r=await put(c);assert.equal(r.status,200);state=await r.json();assert.match(new TextDecoder().decode((await reader.read()).value),/"lunarCalendar":true/);assert.equal(JSON.parse(await fs.readFile(path.join(dir,'config.json'),'utf8')).notice.lunarCalendar,true);
 c.screensaver.palette={enabled:true,background:'#101c23',text:'#f0f8fc',muted:'#b0c5d1',accent:'#4de4dc'};
 r=await put(c);assert.equal(r.status,200);state=await r.json();assert.match(new TextDecoder().decode((await reader.read()).value),/#4de4dc/);assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'config.json'),'utf8')).screensaver.palette,c.screensaver.palette);
 for(const value of ['red','#fff','url(x)',null]){const bad=structuredClone(c);bad.screensaver.palette.background=value;assert.equal((await put(bad)).status,400);}
 // All combinations persist independently, including simultaneous calendar and service summary.
 for(const notice of [false,true])for(const services of [false,true])for(const weather of [false,true]){c.notice.enabled=notice;c.hourlyWeather.enabled=services;c.weather.enabled=weather;const response=await put(c);assert.equal(response.status,200);state=await response.json();await reader.read();assert.equal(state.config.notice.enabled,notice);assert.equal(state.config.hourlyWeather.enabled,services);assert.equal(state.config.weather.enabled,weather);}
 c.tasks.enabled=true;r=await put(c);assert.equal(r.status,200);state=await r.json();await reader.read();assert.equal(state.config.tasks.enabled,true);assert.equal(state.config.notice.enabled,c.notice.enabled);
 c.tasks.enabled=false;r=await put(c);assert.equal(r.status,200);state=await r.json();await reader.read();assert.equal(state.config.tasks.enabled,false);assert.equal(state.config.notice.enabled,c.notice.enabled);
 c.notice.events[0].subtitle='Cả ngày';r=await put(c);assert.equal(r.status,200);state=await r.json();await reader.read();c.notice.events=[];r=await put(c);assert.equal(r.status,200);state=await r.json();await reader.read();assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'config.json'),'utf8')).notice.events,[]);
 for(const theme of ['eink-light','eink-dark','midnight','eink-mono-dark','eink-mono-light','eink-color',undefined]){const next=structuredClone(state.config);if(theme===undefined)delete next.theme;else next.theme=theme;const r=await put(next);assert.equal(r.status,200);state=await r.json();await reader.read();assert.equal(state.config.theme,theme||'midnight');assert.deepEqual(state.config.tasks,next.tasks);}
 assert.equal((await fetch(base+'/api/reload',{method:'POST',headers:{Origin:'https://evil.example'}})).status,403);await fetch(base+'/api/reload',{method:'POST'});assert.match(new TextDecoder().decode((await reader.read()).value),/event: reload/);assert.equal((await fetch(base+'/config.json')).status,404);assert.equal((await fetch(base+'/api/launch',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'})).status,404);
 const realFetch=global.fetch;let forecastCalls=0;global.fetch=async(url,options)=>{if(String(url).startsWith('https://')){const u=new URL(url);if(u.hostname==='api.open-meteo.com'){forecastCalls++;assert.equal(u.searchParams.get('timezone'),c.timezone);assert.match(u.searchParams.get('hourly'),/temperature_2m,weather_code,precipitation_probability/);return {ok:true,json:async()=>({current:{temperature_2m:27},hourly:{time:[1800000000,1800003600],temperature_2m:[27,null],weather_code:[3,null],precipitation_probability:[10,null]}})};}return {ok:true,json:async()=>({current:{us_aqi:42,uv_index:2}})};}return realFetch(url,options);};
 try{const w=await (await fetch(base+'/api/weather')).json();assert.deepEqual(w.hourly[0],{time:1800000000000,temperature:27,code:3,rain:10});assert.equal(w.hourly[1].temperature,null);await fetch(base+'/api/weather');assert.equal(forecastCalls,1);}finally{global.fetch=realFetch;}
 }finally{if(reader)await reader.cancel();if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await fs.rm(dir,{recursive:true,force:true});}
});
test('existing config without notice.lunarCalendar loads as true without overwriting user values',async()=>{
 const dir=await fs.mkdtemp(path.join(__dirname,'test-lunar-mig-'));let server;
 try{
  for(const n of ['ai-agents.js','server.js','time-sync.js','config.default.json','uptime-kuma.js','config-store.js','kuma-history.js'])await fs.copyFile(path.join(__dirname,n),path.join(dir,n));
  await fs.cp(path.join(__dirname,'public'),path.join(dir,'public'),{recursive:true});
  const existing=JSON.parse(await fs.readFile(path.join(dir,'config.default.json'),'utf8'));
  delete existing.notice.lunarCalendar;existing.notice.title='Custom Title';existing.weather.city='Da Nang';
  const raw=JSON.stringify(existing);await fs.writeFile(path.join(dir,'config.json'),raw);
  process.env.PORT='0';process.env.DISABLE_NTP='1';
  server=await require(path.join(dir,'server.js')).start();
  const base='http://127.0.0.1:'+server.address().port;
  const state=await (await fetch(base+'/api/config')).json();
  assert.equal(state.config.notice.lunarCalendar,true);
  assert.equal(state.config.notice.title,'Custom Title');
  assert.equal(state.config.weather.city,'Da Nang');
  assert.equal(await fs.readFile(path.join(dir,'config.json'),'utf8'),raw);
 }finally{if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await fs.rm(dir,{recursive:true,force:true});}
});
test('Kuma disabled state stays idle without external fetch and exposes optional UI assets',async()=>{
 const dir=await fs.mkdtemp(path.join(__dirname,'test-kuma-off-'));let server;
 const realFetch=global.fetch;let externalCalls=0;
 try{
  for(const n of ['ai-agents.js','server.js','time-sync.js','config.default.json','uptime-kuma.js','config-store.js','kuma-history.js'])await fs.copyFile(path.join(__dirname,n),path.join(dir,n));
  await fs.cp(path.join(__dirname,'public'),path.join(dir,'public'),{recursive:true});
  const cfg=JSON.parse(await fs.readFile(path.join(dir,'config.default.json'),'utf8'));
  cfg.uptimeKuma.enabled=false;cfg.uptimeKuma.apiKey='test-key';
  await fs.writeFile(path.join(dir,'config.json'),JSON.stringify(cfg));
  global.fetch=async(url,options)=>{if(String(url).startsWith('https://')){externalCalls++;throw Error('unexpected external fetch');}return realFetch(url,options);};
  process.env.PORT='0';process.env.DISABLE_NTP='1';
  server=await require(path.join(dir,'server.js')).start();
  const base='http://127.0.0.1:'+server.address().port;
  await new Promise(r=>setTimeout(r,50));
  assert.equal(externalCalls,0);
  const kuma=await (await fetch(base+'/api/kuma')).json();
  assert.equal(kuma.enabled,false);assert.equal(kuma.connection,'disabled');assert.equal(kuma.error,null);assert.equal(kuma.stale,false);
  const css=await (await fetch(base+'/screensaver.css')).text();
  assert.match(css,/:not\(\.hasKuma\)\s+#weatherWidget\{grid-area:2\/6\/4\/9/);
  assert.match(css,/:not\(\.hasKuma\)\s+#hourlyWeatherWidget\{grid-area:2\/9\/4\/13/);
  const adminHtml=await (await fetch(base+'/admin')).text();
  assert.match(adminHtml,/Uptime Kuma \(optional\)/);
  assert.match(adminHtml,/id="kumaSetupFields"[^>]*hidden/);
 }finally{global.fetch=realFetch;if(server){server.closeAllConnections();await new Promise(r=>server.close(r));}await fs.rm(dir,{recursive:true,force:true});}
});
test('public fresh start defaults to en while legacy config without language loads as vi',async()=>{
 const dirFresh=await fs.mkdtemp(path.join(__dirname,'test-lang-fresh-'));
 const dirMig=await fs.mkdtemp(path.join(__dirname,'test-lang-mig-'));
 let serverFresh,serverMig;
 try{
  for(const dir of [dirFresh,dirMig]){
   for(const n of ['ai-agents.js','server.js','time-sync.js','config.default.json','uptime-kuma.js','config-store.js','kuma-history.js'])await fs.copyFile(path.join(__dirname,n),path.join(dir,n));
   await fs.cp(path.join(__dirname,'public'),path.join(dir,'public'),{recursive:true});
  }
  process.env.PORT='0';process.env.DISABLE_NTP='1';
  serverFresh=await require(path.join(dirFresh,'server.js')).start();
  const baseFresh='http://127.0.0.1:'+serverFresh.address().port;
  const freshState=await (await fetch(baseFresh+'/api/config')).json();
  assert.equal(freshState.config.language,'en');
  assert.equal(freshState.config.weather.city,'Hanoi');
  const existing=JSON.parse(await fs.readFile(path.join(dirMig,'config.default.json'),'utf8'));
  delete existing.language;existing.notice.title='Legacy User';
  const raw=JSON.stringify(existing);await fs.writeFile(path.join(dirMig,'config.json'),raw);
  serverMig=await require(path.join(dirMig,'server.js')).start();
  const baseMig='http://127.0.0.1:'+serverMig.address().port;
  const migState=await (await fetch(baseMig+'/api/config')).json();
  assert.equal(migState.config.language,'vi');
  assert.equal(migState.config.notice.title,'Legacy User');
  assert.equal(await fs.readFile(path.join(dirMig,'config.json'),'utf8'),raw);
 }finally{
  if(serverFresh){serverFresh.closeAllConnections();await new Promise(r=>serverFresh.close(r));}
  if(serverMig){serverMig.closeAllConnections();await new Promise(r=>serverMig.close(r));}
  await fs.rm(dirFresh,{recursive:true,force:true});
  await fs.rm(dirMig,{recursive:true,force:true});
 }
});
