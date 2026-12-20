(function(){'use strict';
var settings={enabled:false},hourly={},data=null,start=Date.now(),generation=0,timer;
var box=document.getElementById('hourlyWeatherWidget'),view=document.createElement('div');view.id='aiQuotaView';view.hidden=true;box.append(view);
function render(){view.textContent='';var title=document.createElement('div');title.className='eyebrow';title.textContent=DashboardI18n.t('ai.title')+' · ● ○';view.append(title);
(data.agents||[]).slice(0,6).forEach(function(a){var row=document.createElement('div');row.className='aiQuotaRow';var label=(settings.agents||[]).find(function(x){return x.id===a.id;});row.textContent=DashboardI18n.t('ai.row',{label:(label?label.label:a.label)+' '+(a.busy?'●':'○'),h5:pct(a.quota.h5.remaining),week:pct(a.quota.week.remaining)});view.append(row);});
var age=document.createElement('small');age.textContent=(data.stale?DashboardI18n.t('ai.stale')+' · ':'')+(data.updated_at?new Date(data.updated_at).toLocaleTimeString(DashboardI18n.locale()):'');view.append(age);}
function pct(v){return Number.isFinite(v)?Math.round(v)+'%':'—';}
function refresh(){var available=settings.enabled&&data&&data.agents.length,show=!!available&&(!hourly.enabled||(Date.now()-start)%((settings.rotateSeconds+10)*1000)<settings.rotateSeconds*1000);view.hidden=!show;box.classList.toggle('showAiQuota',show);if(settings.enabled)box.hidden=!available&&!hourly.enabled;}
async function poll(){if(!settings.enabled)return;var gen=generation;try{var r=await fetch('/api/ai-agents');if(!r.ok)throw Error();var next=await r.json();if(gen!==generation)return;data=next;render();}catch{if(gen===generation&&data){data.stale=true;render();}}refresh();}
window.AIQuota={configure:function(s,h){var changed=JSON.stringify(settings)!==JSON.stringify(s);settings=s||{enabled:false};hourly=h; if(changed){generation++;data=null;start=Date.now();clearInterval(timer);if(settings.enabled){poll();timer=setInterval(poll,30000);}}refresh();}};
DashboardI18n.onChange(function(){if(data)render();});setInterval(refresh,250);
})();
