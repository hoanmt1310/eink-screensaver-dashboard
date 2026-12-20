'use strict';
const {createHash}=require('node:crypto');
const i18n=require('./public/i18n');
const DEFAULT_KUMA={enabled:false,baseUrl:'https://kuma.example.com',apiKey:'',pollIntervalSec:30,maxMonitors:8,importantNames:[],selectedMonitorIds:[],focusMode:true};
class KumaError extends Error{constructor(code,message,key,params){super(message);this.code=code;if(key)this.key=key;if(params)this.params=params;}}
function ke(code,key,lang,params){return new KumaError(code,i18n.t(key,params,lang||'vi'),key,params);}
function normalizeKuma(input={},lang='vi'){
 const value={...DEFAULT_KUMA,...input};
 if(typeof value.enabled!=='boolean'||typeof value.baseUrl!=='string'||typeof value.apiKey!=='string'||value.apiKey.length>4096||/[\x00-\x20\x7f]/.test(value.apiKey)||!Number.isInteger(value.pollIntervalSec)||value.pollIntervalSec<10||value.pollIntervalSec>3600||!Number.isInteger(value.maxMonitors)||value.maxMonitors<1||value.maxMonitors>8||!Array.isArray(value.importantNames)||value.importantNames.length>50||value.importantNames.some(n=>typeof n!=='string'||!n.trim()||n.length>200))throw ke('config','kuma.error.config',lang);
 let url;try{url=new URL(value.baseUrl);}catch{throw ke('config','kuma.error.invalidUrl',lang);}
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash)throw ke('config','kuma.error.httpsOnly',lang);
 if(!Array.isArray(value.selectedMonitorIds)||value.selectedMonitorIds.length>8||value.selectedMonitorIds.some(id=>typeof id!=='string'||!id||id.length>200)||typeof value.focusMode!=='boolean')throw ke('config','kuma.error.maxSelected',lang);
 const pathname=url.pathname.replace(/\/+$/,'').replace(/\/metrics$/,'');
 return {enabled:value.enabled,baseUrl:url.origin+pathname,apiKey:value.apiKey,pollIntervalSec:value.pollIntervalSec,maxMonitors:value.maxMonitors,importantNames:[...new Set(value.importantNames.map(n=>n.trim()))],selectedMonitorIds:[...new Set(value.selectedMonitorIds)],focusMode:value.focusMode};
}
function publicKuma(value,lang='vi'){const c=normalizeKuma(value,lang);return {enabled:c.enabled,baseUrl:c.baseUrl,pollIntervalSec:c.pollIntervalSec,maxMonitors:c.maxMonitors,importantNames:c.importantNames,selectedMonitorIds:c.selectedMonitorIds,focusMode:c.focusMode};}
function settingsKuma(value,lang='vi'){return {...publicKuma(value,lang),hasApiKey:!!value.apiKey};}
function mergeKumaSettings(previous,patch,lang='vi'){
 if(!patch||typeof patch!=='object')throw ke('config','kuma.error.missingSettings',lang);
 if(patch.clearApiKey!==undefined&&typeof patch.clearApiKey!=='boolean')throw ke('config','kuma.error.invalidClearKey',lang);
 if(patch.apiKey!==undefined&&typeof patch.apiKey!=='string')throw ke('config','kuma.error.invalidApiKey',lang);
 const key=patch.apiKey===undefined?'':patch.apiKey.trim();
 if(key&&patch.clearApiKey)throw ke('config','kuma.error.keyConflict',lang);
 const next=normalizeKuma({...publicKuma(previous,lang),...patch,apiKey:patch.clearApiKey?'':key||previous.apiKey},lang);
 if(next.baseUrl!==previous.baseUrl&&previous.apiKey&&!key&&!patch.clearApiKey)throw ke('config','kuma.error.reenterKey',lang);
 return next;
}
// Parse quoted Prometheus labels, including escaped quotes, commas, backslashes and newlines.
function parseLabels(text){
 const labels=Object.create(null);let index=0;
 while(index<text.length){
  while(/[\s,]/.test(text[index]||'')&&index<text.length)index++;
  if(index===text.length)break;
  const name=/^[a-zA-Z_][a-zA-Z0-9_]*/.exec(text.slice(index));if(!name)throw Error('labels');index+=name[0].length;
  while(/\s/.test(text[index]||'')&&index<text.length)index++;
  if(text[index++]!=='=')throw Error('labels');while(/\s/.test(text[index]||'')&&index<text.length)index++;
  if(text[index++]!=='"')throw Error('labels');let value='',closed=false;
  while(index<text.length){const c=text[index++];if(c==='"'){closed=true;break;}if(c==='\\'){const escape=text[index++];if(escape==='n')value+='\n';else if(escape==='"'||escape==='\\')value+=escape;else throw Error('escape');}else value+=c;}
  if(!closed||Object.hasOwn(labels,name[0]))throw Error('labels');labels[name[0]]=value;
  while(/\s/.test(text[index]||'')&&index<text.length)index++;
  if(index<text.length&&text[index]!==',')throw Error('labels');
 }
 return labels;
}
function sample(line){
 const start=/^(monitor_status|monitor_response_time_seconds|monitor_response_time)(?=\{|\s)/.exec(line);if(!start)return null;
 let index=start[0].length,labels=Object.create(null);
 if(line[index]==='{'){
  const begin=++index;let quoted=false,escaped=false;
  for(;index<line.length;index++){const c=line[index];if(escaped){escaped=false;continue;}if(c==='\\'&&quoted){escaped=true;continue;}if(c==='"')quoted=!quoted;if(c==='}'&&!quoted)break;}
  if(index===line.length)throw Error('labels');labels=parseLabels(line.slice(begin,index));index++;
 }
 const raw=/^\s+([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?|[+-]?Inf|NaN)(?:\s+\d+)?\s*(?:#.*)?$/.exec(line.slice(index));if(!raw)throw Error('sample');
 return {metric:start[1],labels,value:Number(raw[1])};
}
function parseMetrics(text,lang='vi'){
 if(typeof text!=='string'||text.length>4*1024*1024)throw ke('format','kuma.error.tooLargeOrBad',lang);
 const entries=new Map();let recognized=false;
 for(const raw of text.split(/\r?\n/)){
  const line=raw.trim();if(!line)continue;
  if(line[0]==='#'){if(/^#\s+(?:HELP|TYPE)\s+monitor_(?:status|response_time)(?:\s|_)/.test(line))recognized=true;continue;}
  let row;try{row=sample(line);}catch{continue;}if(!row)continue;recognized=true;
  const labels=row.labels;if(!labels.monitor_name&&!labels.monitor_id)continue;
  const identity=labels.monitor_id?'id:'+labels.monitor_id:JSON.stringify(['monitor_name','monitor_type','monitor_url','monitor_hostname','monitor_port'].map(k=>labels[k]||''));
  let entry=entries.get(identity);if(!entry){entry={id:labels.monitor_id||'monitor-'+createHash('sha256').update(identity).digest('hex').slice(0,16),name:(labels.monitor_name||'Monitor '+labels.monitor_id).slice(0,200),type:(labels.monitor_type||'other').slice(0,50),status:'unknown',responseTimeMs:null,_instant:false};entries.set(identity,entry);}
  if(row.metric==='monitor_status')entry.status=({0:'down',1:'up',2:'pending',3:'maintenance'})[row.value]||'unknown';
  else if(Number.isFinite(row.value)&&row.value>=0){if(row.metric==='monitor_response_time'){entry.responseTimeMs=row.value;entry._instant=true;}else if(!entry._instant)entry.responseTimeMs=row.value*1000;}
  if(entries.size>5000)throw ke('format','kuma.error.tooManyMonitors',lang);
 }
 if(!recognized)throw ke('format','kuma.error.notFoundMetrics',lang);
 const monitors=[...entries.values()].map(({_instant,...entry})=>entry);
 const summary={total:monitors.length,up:0,down:0,pending:0,maintenance:0,unknown:0};for(const m of monitors)summary[m.status]++;
 return {summary,monitors};
}
function safeError(error,lang='vi'){
 if(error?.code==='history')return {code:'history',key:'kuma.error.history',message:i18n.t('kuma.error.history',null,lang)};
 if(error instanceof KumaError)return {code:error.code,...(error.key?{key:error.key}:{}),...(error.params?{params:error.params}:{}),message:error.key?i18n.t(error.key,error.params,lang):error.message};
 if(error?.name==='AbortError'||error?.name==='TimeoutError')return {code:'timeout',key:'kuma.error.timeout',message:i18n.t('kuma.error.timeout',null,lang)};
 const code=error?.cause?.code||error?.code||'';
 if(/CERT|TLS|SSL|SELF_SIGNED/.test(code))return {code:'tls',key:'kuma.error.tls',message:i18n.t('kuma.error.tls',null,lang)};
 return {code:'network',key:'kuma.error.network',message:i18n.t('kuma.error.network',null,lang)};
}
async function fetchMetrics(input,{fetchImpl=fetch,signal,timeoutMs=8000,lang='vi'}={}){
 const settings=normalizeKuma(input,lang);if(!settings.apiKey)throw ke('needs_key','kuma.error.needsKey',lang);
 const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),timeoutMs);const abort=()=>controller.abort();if(signal){if(signal.aborted)controller.abort();else signal.addEventListener('abort',abort,{once:true});}
 try{
  const response=await fetchImpl(settings.baseUrl+'/metrics',{headers:{Authorization:'Basic '+Buffer.from(':'+settings.apiKey,'utf8').toString('base64'),Accept:'text/plain; version=0.0.4'},redirect:'manual',signal:controller.signal});
  if(!response.ok){await response.body?.cancel();const status=response.status;if(status===401||status===403)throw ke('auth','kuma.error.auth',lang,{status});if(status>=300&&status<400)throw ke('redirect','kuma.error.redirect',lang);if(status===404)throw ke('not_found','kuma.error.notFound',lang);throw ke('http','kuma.error.http',lang,{status});}
  const reader=response.body?.getReader();if(!reader)throw ke('format','kuma.error.empty',lang);
  const chunks=[];let bytes=0;while(true){const part=await reader.read();if(part.done)break;bytes+=part.value.byteLength;if(bytes>4*1024*1024){await reader.cancel();throw ke('format','kuma.error.limit4mb',lang);}chunks.push(Buffer.from(part.value));}
  const result=parseMetrics(Buffer.concat(chunks).toString('utf8'),lang);
  // Only allowlisted monitor fields leave the backend; never return URLs/labels/raw metrics.
  for(const m of result.monitors){for(const field of ['id','name','type'])m[field]=m[field].split(settings.apiKey).join('[redacted]');}
  return result;
 }finally{clearTimeout(timeout);signal?.removeEventListener('abort',abort);}
}
function createPoller({getSettings,getLang=()=>'vi',onUpdate=()=>{},fetcher=fetchMetrics,now=()=>Date.now(),history=require('./kuma-history').createHistory()}={}){
 let state={connection:'disabled',error:null,lastUpdatedAt:null,lastAttemptAt:null,data:null},timer=null,active=null,generation=0,stopped=false;
 function formatError(err,lang){if(!err)return null;return err.key?{...err,message:i18n.t(err.key,err.params,lang)}:err;}
 function snapshot(){const c=getSettings(),lang=getLang();const wanted=c.importantNames,selected=c.selectedMonitorIds||[];let monitors=state.data?.monitors||[];if(selected.length)monitors=monitors.filter(m=>selected.includes(m.id));else if(wanted.length)monitors=monitors.filter(m=>wanted.includes(m.name));const rank={down:0,pending:1,unknown:2,maintenance:3,up:4};monitors=[...monitors].sort((a,b)=>(selected.length?selected.indexOf(a.id)-selected.indexOf(b.id):rank[a.status]-rank[b.status])||(wanted.length?wanted.indexOf(a.name)-wanted.indexOf(b.name):a.name.localeCompare(b.name,i18n.locale(lang))));return {enabled:c.enabled,baseUrl:c.baseUrl,connection:state.connection,error:c.enabled?formatError(state.error,lang):null,lastUpdatedAt:state.lastUpdatedAt,lastAttemptAt:state.lastAttemptAt,stale:c.enabled&&!!state.data&&(state.connection!=='ok'||now()-state.lastUpdatedAt>c.pollIntervalSec*2000),summary:state.data?.summary||null,allMonitors:state.data?.monitors||[],monitors:monitors.slice(0,c.maxMonitors),hiddenCount:Math.max(0,monitors.length-c.maxMonitors)};}
 function publish(){onUpdate(snapshot());}
 async function poll(){const token=generation,c=getSettings(),lang=getLang(),started=now();active=new AbortController();try{const data=await fetcher(c,{signal:active.signal,lang});if(token!==generation||stopped)return;data.monitors=await history.record(c.baseUrl,data.monitors,now());if(token!==generation||stopped)return;state={connection:'ok',error:null,lastAttemptAt:now(),lastUpdatedAt:now(),data};}catch(e){if(token!==generation||stopped)return;const error=safeError(e,getLang());state={...state,connection:error.code==='needs_key'?'needs_key':'error',error,lastAttemptAt:now()};}finally{if(token===generation&&!stopped){active=null;publish();if(c.enabled&&c.apiKey){timer=setTimeout(poll,Math.max(1000,c.pollIntervalSec*1000-(now()-started)));timer.unref?.();}}}}
 function configure({clear=false}={}){stopped=false;generation++;clearTimeout(timer);active?.abort();active=null;const c=getSettings(),lang=getLang();state={...state,...(clear?{data:null,lastUpdatedAt:null}:{}),connection:!c.enabled?'disabled':!c.apiKey?'needs_key':'loading',error:!c.apiKey&&c.enabled?{code:'needs_key',key:'kuma.error.needsKeyAdmin',message:i18n.t('kuma.error.needsKeyAdmin',null,lang)}:null};publish();if(c.enabled&&c.apiKey)poll();}
 function stop(){stopped=true;generation++;clearTimeout(timer);active?.abort();}
 return {snapshot,configure,stop,catalog:()=> (state.data?.monitors||[]).map(({id,name,status})=>({id,name,status}))};
}
module.exports={DEFAULT_KUMA,KumaError,normalizeKuma,publicKuma,settingsKuma,mergeKumaSettings,parseLabels,parseMetrics,fetchMetrics,safeError,createPoller};
