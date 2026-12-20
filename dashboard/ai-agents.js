'use strict';
function normalize(s={}) {
 const a={enabled:false,endpointUrl:'',rotateSeconds:20,agents:[],...s};
 if(typeof a.enabled!=='boolean'||typeof a.endpointUrl!=='string'||a.endpointUrl.length>2048||!Number.isInteger(a.rotateSeconds)||a.rotateSeconds<5||a.rotateSeconds>300||!Array.isArray(a.agents)||a.agents.length>30)throw Error('Invalid AI agents configuration');
 if(a.endpointUrl){let u;try{u=new URL(a.endpointUrl);}catch{throw Error('Invalid AI endpoint');}if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.hash)throw Error('Invalid AI endpoint');}
 if(a.enabled&&!a.endpointUrl)throw Error('Missing AI endpoint');
 if(a.agents.some(x=>!x||typeof x.id!=='string'||!x.id||x.id.length>80||typeof x.label!=='string'||x.label.length>100))throw Error('Invalid AI labels');
 return a;
}
function trim(raw){
 if(!raw||!Array.isArray(raw.agents))throw Error('Invalid AI response');
 const text=(v,n)=>typeof v==='string'?v.slice(0,n):'';
 const slot=v=>({remaining:Number.isFinite(v?.remaining)?Math.max(0,Math.min(100,v.remaining)):null,reset:text(v?.reset,100)});
 return {agents:raw.agents.slice(0,30).filter(a=>a&&typeof a.id==='string'&&/^[\w.-]{1,80}$/.test(a.id)&&a.quota&&[a.quota.h5?.remaining,a.quota.week?.remaining].some(Number.isFinite)).map(a=>({id:a.id,label:text(a.label,100)||a.id,busy:a.busy===true,quota:{h5:slot(a.quota.h5),week:slot(a.quota.week)},note:text(a.note,200)}))};
}
function createSource({fetcher=(...a)=>fetch(...a),now=Date.now,ttl=30000}={}){
 let key='',good=null,at=-Infinity,pending=null,failed=false;
 return async function(settings){
 const s=normalize(settings);
 if(!s.enabled)return {agents:[],stale:false,updated_at:null};
 if(key!==s.endpointUrl){key=s.endpointUrl;good=null;at=-Infinity;pending=null;failed=false;}
 const currentKey=key;
 if(now()-at<ttl)return {...(good||{agents:[],updated_at:null}),stale:failed||!good};
 if(pending)return pending;
 const request=(async()=>{try{
 const r=await fetcher(currentKey,{signal:AbortSignal.timeout(5000),redirect:'error'});
 if(!r.ok)throw Error();const body=await r.text();if(body.length>262144)throw Error();
 const data={...trim(JSON.parse(body)),updated_at:new Date(now()).toISOString()};
 if(key===currentKey){good=data;at=now();failed=false;}return {...data,stale:false};
 }catch{if(key===currentKey){at=now();failed=true;}return {...(key===currentKey&&good||{agents:[],updated_at:null}),stale:true};}
 finally{if(key===currentKey)pending=null;}})();pending=request;return request;
 };
}
module.exports={normalize,trim,createSource};
