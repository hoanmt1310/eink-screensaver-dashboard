const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {solarToLunar,matches,normalizeEvents}=require('./public/calendar');
test('Vietnam UTC+7 Tet, leap months and image reference',()=>{for(const [a,b] of [[[29,10,2026],[20,9,2026,false]],[[17,2,2026],[1,1,2026,false]],[[16,2,2026],[29,12,2025,false]],[[10,2,2024],[1,1,2024,false]],[[22,3,2023],[1,2,2023,true]],[[20,4,2023],[1,3,2023,false]],[[23,5,2020],[1,4,2020,true]]]){const l=solarToLunar(...a);assert.deepEqual([l.day,l.month,l.year,l.leap],b);}assert.equal(solarToLunar(29,10,2026).yearName,'Bính Ngọ');});
test('recurrence boundaries and missing dates',()=>{assert.equal(matches({date:'2024-02-29',repeat:'yearly'},2025,2,28),false);assert.equal(matches({date:'2024-02-29',repeat:'yearly'},2028,2,29),true);assert.equal(matches({date:'2026-12-02',repeat:'daily'},2026,12,1),false);assert.equal(matches({date:'2026-12-02',repeat:'weekly'},2026,12,9),true);assert.equal(matches({date:'2026-01-31',repeat:'monthly'},2026,2,28),false);});
test('validates note dates, colors, recurrence and limits',()=>{const e={title:'Sinh nhật',subtitle:'Cả ngày',color:'#ed4455',date:'2026-12-02',repeat:'yearly'};assert.deepEqual(normalizeEvents([e]),[e]);for(const p of [{date:'2026-02-30'},{color:'red'},{repeat:'bad'},{title:''},{date:'',repeat:'daily'}])assert.throws(()=>normalizeEvents([{...e,...p}]));assert.throws(()=>normalizeEvents(Array(101).fill(e)));});
test('notice calendar rendering toggles lunar dates and label on/off',()=>{
 function makeNode(tag){
  const classes=new Set(),props={};
  const node={tagName:tag.toUpperCase(),className:'',hidden:false,children:[],clientWidth:260,clientHeight:240,
   style:{setProperty(k,v){props[k]=String(v);},getPropertyValue(k){return props[k]||'';}},
   classList:{add(c){classes.add(c);},remove(c){classes.delete(c);},contains(c){return classes.has(c);},toggle(c,f){if(f===undefined)f=!classes.has(c);f?classes.add(c):classes.delete(c);return f;}},
   appendChild(ch){this.children.push(ch);return ch;},
   querySelector(sel){return sel==='.lunarLabel'?lunarLabel:sel==='.monthPane'?monthPane:null;}};
  Object.defineProperty(node,'textContent',{get(){return this._text||'';},set(v){this._text=String(v);if(v==='')this.children=[];}});
  return node;
 }
 const ids={noticeWidget:makeNode('section'),calendarMonth:makeNode('h2'),calendarWeek:makeNode('div'),calendarDays:makeNode('div'),calendarAgenda:makeNode('div')};
 const lunarLabel=makeNode('span'),monthPane=makeNode('div');
 const body=makeNode('body');body.classList.add('display50');
 const ctx={window:{addEventListener(){}},document:{body,getElementById:id=>ids[id]||null,createElement:makeNode},VietnamCalendar:{solarToLunar,matches,normalizeEvents,dateKey:(y,m,d)=>y+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0')},Intl,Date,Math,Number,String,Object,Array};
 vm.runInNewContext(fs.readFileSync(path.join(__dirname,'public/notice.js'),'utf8'),ctx);
 const now=new Date('2026-12-02T06:00:00Z');
 const baseNotice={enabled:true,title:'Ghi chú mẫu',body:'Nội dung',events:[]};
 ctx.window.DashboardNotice.configure({...baseNotice,lunarCalendar:true});
 ctx.window.DashboardNotice.tick(now);
 const onDays=ids.calendarDays.children.filter(c=>c.className.includes('calendarDay'));
 assert.equal(onDays.length,31);
 assert.equal(onDays.every(c=>c.children.length===2&&c.children[0].tagName==='STRONG'&&c.children[1].tagName==='SMALL'),true);
 assert.equal(lunarLabel.hidden,false);
 assert.equal(ids.noticeWidget.classList.contains('noLunar'),false);
 const monthTextOn=ids.calendarMonth.textContent,weekCountOn=ids.calendarWeek.children.length,agendaCountOn=ids.calendarAgenda.children.length;
 ctx.window.DashboardNotice.configure({...baseNotice,lunarCalendar:false});
 ctx.window.DashboardNotice.tick(now);
 const offDays=ids.calendarDays.children.filter(c=>c.className.includes('calendarDay'));
 assert.equal(offDays.length,31);
 assert.equal(offDays.every(c=>c.children.length===1&&c.children[0].tagName==='STRONG'),true);
 assert.equal(lunarLabel.hidden,true);
 assert.equal(ids.noticeWidget.classList.contains('noLunar'),true);
 assert.equal(ids.calendarMonth.textContent,monthTextOn);
 assert.equal(ids.calendarWeek.children.length,weekCountOn);
 assert.equal(ids.calendarAgenda.children.length,agendaCountOn);
});
