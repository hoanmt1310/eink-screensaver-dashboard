const express = require('express');
const fs = require('node:fs/promises');
const path = require('node:path');
const i18n=require('./public/i18n');
const kuma=require('./uptime-kuma');
const {redactConfig,preserveKumaOnGeneralUpdate,persistConfig}=require('./config-store');
const clock=require('./time-sync').createClock();
const app = express(), port = Number(process.env.PORT || 3001);
const file = path.join(__dirname,'config.json');
let config, revision=0, saving=Promise.resolve();
const clients = new Set();
let kumaVersion=0;
function currentLang(){return config&&['vi','en'].includes(config.language)?config.language:'en';}
const kumaPoller=kuma.createPoller({history:require('./kuma-history').createHistory(path.join(__dirname,'kuma-history.json')),getSettings:()=>config.uptimeKuma,getLang:currentLang,onUpdate:data=>{emit('kuma',data);},now:()=>clock.snapshot().epochMs});
function publicState(){return {config:redactConfig(config),revision};}
function validate(c,lang) {
 const errLang=lang||(c&&['vi','en'].includes(c.language)?c.language:currentLang());
 const fail=()=>{throw Error(i18n.t('error.invalidConfig',null,errLang));};
 if(!c || ![0,90,180,270].includes(c.rotation) || !Number.isFinite(c.fontScale) || c.fontScale<0.6 || c.fontScale>2 || !Number.isFinite(c.dimmer) || c.dimmer<0 || c.dimmer>80 || !/^#[0-9a-f]{6}$/i.test(c.accent)) fail();
 if(c.language===undefined)c.language='vi';
 if(!['vi','en'].includes(c.language))fail();
 if(c.theme===undefined)c.theme='midnight';
 if(!['midnight','eink-light','eink-dark','eink-mono-dark','eink-mono-light','eink-color'].includes(c.theme))fail();
 if(c.orientation!==undefined&&!['auto','landscape','portrait'].includes(c.orientation))fail();
 try {new Intl.DateTimeFormat('vi-VN',{timeZone:c.timezone}).format();} catch {fail();}
 for(const k of ['clock','weather','notice','tasks','metric']) if(!c[k] || typeof c[k].enabled!=='boolean') fail();
 for(const v of [c.pixelShift,c.clock.hour12,c.clock.seconds,c.notice.ticker]) if(typeof v!=='boolean') fail();
 if(c.notice.lunarCalendar===undefined)c.notice.lunarCalendar=true;
 if(typeof c.notice.lunarCalendar!=='boolean')fail();
 for(const v of [c.weather.city,c.notice.title,c.notice.body,c.metric.label,c.metric.value,c.metric.target,c.metric.url]) if(typeof v!=='string'||v.length>5000) fail();
 if(!Number.isFinite(c.weather.latitude)||Math.abs(c.weather.latitude)>90||!Number.isFinite(c.weather.longitude)||Math.abs(c.weather.longitude)>180) fail();
 if(!Array.isArray(c.tasks.items)||c.tasks.items.length>50||c.tasks.items.some(i=>typeof i.text!=='string'||i.text.length>300||typeof i.done!=='boolean')) fail();
 if(!['manual','countdown','url'].includes(c.metric.mode)) fail();
 if(c.metric.mode==='countdown'&&!Number.isFinite(Date.parse(c.metric.target))) fail();
 if(c.metric.mode==='url'){const u=new URL(c.metric.url); if(!['http:','https:'].includes(u.protocol)||u.username||u.password) fail();}
 c.notice.events=require('./public/calendar').normalizeEvents(c.notice.events,errLang);
 delete c.music;
 delete c.serviceStatus;
 try{c.aiAgents=require('./ai-agents').normalize(c.aiAgents);}catch{fail();}
 c.hourlyWeather ??= {enabled:true,hours:6};
 if(typeof c.hourlyWeather.enabled!=='boolean'||![4,5,6].includes(c.hourlyWeather.hours))fail();
 if(c.screensaver===undefined)c.screensaver={nightDim:true};
 if(typeof c.screensaver.nightDim!=='boolean')fail();
 if(c.screensaver.palette!==undefined){const p=c.screensaver.palette;if(!p||typeof p.enabled!=='boolean'||['background','text','muted','accent'].some(k=>typeof p[k]!=='string'||!/^#[0-9a-f]{6}$/i.test(p[k])))fail();}
 c.clock.enabled=true;
 c.uptimeKuma=kuma.normalizeKuma({...c.uptimeKuma,focusMode:false},errLang);
 return c;
}
function emit(event,data){for(const res of clients) res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);}
app.disable('x-powered-by'); app.use(express.json({limit:'64kb'}));
app.use((req,res,next)=>{res.set('Cache-Control','no-store'); if(req.method!=='GET' && req.headers.origin && req.headers.origin!==`${req.protocol}://${req.get('host')}`) return res.status(403).json({error:i18n.t('error.crossOrigin',null,currentLang())}); next();});
app.get('/api/time',(req,res)=>res.json(clock.snapshot()));
let lastTimeRequest=0;app.post('/api/time/sync',async(req,res)=>{if(Date.now()-lastTimeRequest<30000)return res.json(clock.snapshot());lastTimeRequest=Date.now();res.json(await clock.sync());});
app.get('/api/config',(req,res)=>res.json(publicState()));
app.put('/api/config',(req,res,next)=>{const operation=saving.then(async()=>{const prevLang=currentLang();const nextConfig=validate(preserveKumaOnGeneralUpdate(req.body.config,config),prevLang); if(req.body.revision!==revision) return res.status(409).json({error:i18n.t('error.configConflict',null,prevLang)}); await persistConfig(file,nextConfig); config=nextConfig; revision++; emit('config',publicState()); if(prevLang!==config.language)emit('kuma',kumaPoller.snapshot()); res.json(publicState());}); saving=operation.catch(()=>{}); operation.catch(next);});
app.get('/api/events',(req,res)=>{res.set({'Content-Type':'text/event-stream','Connection':'keep-alive','X-Accel-Buffering':'no'});res.flushHeaders();clients.add(res);res.write(`event: config\ndata: ${JSON.stringify(publicState())}\n\n`);res.write(`event: kuma\ndata: ${JSON.stringify(kumaPoller.snapshot())}\n\n`);const timer=setInterval(()=>res.write('event: heartbeat\ndata: {}\n\n'),15000);req.on('close',()=>{clearInterval(timer);clients.delete(res);});});
function localKumaAdmin(req,res,next){if(!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress)||!['localhost','127.0.0.1','::1','[::1]'].includes(req.hostname))return res.status(403).json({error:i18n.t('error.localKumaOnly',null,currentLang())});next();}
app.get('/api/kuma',(req,res)=>res.json(kumaPoller.snapshot()));
app.get('/api/kuma/monitors',localKumaAdmin,(req,res)=>res.json(kumaPoller.catalog()));
app.get('/api/kuma/settings',localKumaAdmin,(req,res)=>res.json({settings:kuma.settingsKuma(config.uptimeKuma,currentLang()),version:kumaVersion}));
app.post('/api/kuma/test',localKumaAdmin,async(req,res)=>{const lang=currentLang();try{const settings=kuma.mergeKumaSettings(config.uptimeKuma,req.body?.settings,lang);const data=await kuma.fetchMetrics(settings,{lang});res.json({ok:true,summary:data.summary,message:i18n.t('kuma.testSuccess',data.summary,lang)});}catch(error){const safe=kuma.safeError(error,lang);res.status(400).json({ok:false,error:safe.message,code:safe.code});}});
app.put('/api/kuma/settings',localKumaAdmin,(req,res,next)=>{
 const operation=saving.then(async()=>{
  const lang=currentLang();
  if(req.body?.version!==kumaVersion)return res.status(409).json({error:i18n.t('error.kumaConflict',null,lang)});
  const previous=config.uptimeKuma;
  let settings;try{settings=kuma.mergeKumaSettings(previous,{...req.body.settings,focusMode:false},lang);}catch(error){const safe=kuma.safeError(error,lang);return res.status(400).json({error:safe.message,code:safe.code});}
  const nextConfig={...config,uptimeKuma:settings};await persistConfig(file,nextConfig);config=nextConfig;revision++;kumaVersion++;
  emit('config',publicState());kumaPoller.configure({clear:previous.baseUrl!==settings.baseUrl||previous.apiKey!==settings.apiKey});
  res.json({ok:true,settings:kuma.settingsKuma(settings,lang),version:kumaVersion,revision});
 });saving=operation.catch(()=>{});operation.catch(()=>res.status(500).json({error:i18n.t('error.kumaSaveFailed',null,currentLang())}));
});
app.post('/api/reload',(req,res)=>{emit('reload',{});res.json({ok:true});});
const aiSource=require('./ai-agents').createSource();
app.get('/api/ai-agents',async(req,res)=>res.json(await aiSource(config.aiAgents)));
app.post('/api/ai-agents/test',localKumaAdmin,async(req,res)=>{try{const settings=require('./ai-agents').normalize({...req.body,enabled:true});const data=await require('./ai-agents').createSource()(settings);res.status(data.stale?502:200).json({ok:!data.stale,count:data.agents.length});}catch{res.status(400).json({ok:false,count:0});}});
let weatherCache=null;
app.get('/api/weather',async(req,res)=>{const key=`${config.weather.latitude},${config.weather.longitude},${config.timezone}`;if(weatherCache?.key===key&&Date.now()-weatherCache.time<600000)return res.json(weatherCache.data);try{const u=new URL('https://api.open-meteo.com/v1/forecast');u.search=new URLSearchParams({latitude:config.weather.latitude,longitude:config.weather.longitude,current:'temperature_2m,relative_humidity_2m,weather_code',hourly:'temperature_2m,weather_code,precipitation_probability',timezone:config.timezone,timeformat:'unixtime',forecast_hours:8});const r=await fetch(u,{signal:AbortSignal.timeout(8000)});if(!r.ok)throw Error();const forecast=await r.json();const data={...forecast.current,precipitation_probability:forecast.hourly?.precipitation_probability?.[0]??null,hourly:(forecast.hourly?.time||[]).map((time,i)=>({time:time*1000,temperature:forecast.hourly.temperature_2m?.[i]??null,code:forecast.hourly.weather_code?.[i]??null,rain:forecast.hourly.precipitation_probability?.[i]??null}))};try{const air=new URL('https://air-quality-api.open-meteo.com/v1/air-quality');air.search=new URLSearchParams({latitude:config.weather.latitude,longitude:config.weather.longitude,current:'us_aqi,uv_index'});const ar=await fetch(air,{signal:AbortSignal.timeout(8000)});if(ar.ok){const a=(await ar.json()).current;data.us_aqi=a?.us_aqi??null;data.uv_index=a?.uv_index??null;}}catch{} weatherCache={key,time:Date.now(),data};res.json(data);}catch{res.status(502).json({error:i18n.t('error.weatherFailed',null,currentLang())});}});
app.get('/api/metric',async(req,res)=>{const lang=currentLang();if(config.metric.mode!=='url')return res.json({value:config.metric.value});try{const r=await fetch(config.metric.url,{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(5000)});res.json({value:r.ok?i18n.t('metric.online',null,lang):`HTTP ${r.status}`});}catch{res.json({value:i18n.t('metric.unreachable',null,lang)});}});
app.get('/screensaver',(req,res)=>res.sendFile(path.join(__dirname,'public/screensaver.html'), {dotfiles:'allow'}));
app.get('/',(req,res)=>res.sendFile(path.join(__dirname,'public/index.html'), {dotfiles:'allow'}));
app.get('/admin',(req,res)=>res.sendFile(path.join(__dirname,'public/admin.html'), {dotfiles:'allow'}));
app.use(express.static(path.join(__dirname,'public')));
app.use((err,req,res,next)=>{const lang=currentLang();res.status(err.type==='entity.too.large'?413:400).json({error:err.type==='entity.parse.failed'?i18n.t('error.invalidJson',null,lang):err.type==='entity.too.large'?i18n.t('error.payloadTooLarge',null,lang):err.message||i18n.t('error.requestFailed',null,lang)});});
async function start(){let source;try{source=await fs.readFile(file,'utf8');}catch(error){if(error.code!=='ENOENT')throw error;source=await fs.readFile(path.join(__dirname,'config.default.json'),'utf8');await fs.writeFile(file,source,{flag:'wx'});}const loaded=JSON.parse(source),migrateKuma=!Object.hasOwn(loaded,'uptimeKuma')||Object.hasOwn(loaded,'music')||Object.hasOwn(loaded,'serviceStatus')||!loaded.hourlyWeather;config=validate(loaded);if(migrateKuma)await persistConfig(file,config);if(process.env.DISABLE_NTP!=='1')await clock.sync();return new Promise((resolve,reject)=>{const server=app.listen(port,'127.0.0.1',()=>{ if(process.env.DISABLE_NTP!=='1'){const timeTimer=setInterval(()=>clock.sync(),600000);timeTimer.unref();server.on('close',()=>clearInterval(timeTimer));}kumaPoller.configure();server.on('close',()=>{kumaPoller.stop();});resolve(server);console.log(`PC Admin: http://localhost:${port}/admin`);});server.on('error',reject);});}
if(require.main===module)start().catch(e=>{console.error(e);process.exitCode=1;});
module.exports={app,start,validate};
