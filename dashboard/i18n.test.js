'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const i18n=require('./public/i18n');

// Regex detecting Vietnamese-specific diacritic letters.
const VI_DIACRITICS=/[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđÀÁẠẢÃÂẦẤẬẨẪĂẰẮẶẲẴÈÉẸẺẼÊỀẾỆỂỄÌÍỊỈĨÒÓỌỎÕÔỒỐỘỔỖƠỜỚỢỞỠÙÚỤỦŨƯỪỨỰỬỮỲÝỴỶỸĐ]/;

test('i18n dictionary has exact key parity between vi and en with non-empty strings',()=>{
 const viKeys=Object.keys(i18n.DICT.vi).sort();
 const enKeys=Object.keys(i18n.DICT.en).sort();
 assert.ok(viKeys.length>=100,'expected full UI dictionary');
 assert.deepEqual(enKeys,viKeys,'vi and en must have identical key sets');
 for(const k of viKeys){
  assert.equal(typeof i18n.DICT.vi[k],'string',`vi[${k}] must be string`);
  assert.equal(typeof i18n.DICT.en[k],'string',`en[${k}] must be string`);
  assert.ok(i18n.DICT.vi[k].length>0,`vi[${k}] non-empty`);
  assert.ok(i18n.DICT.en[k].length>0,`en[${k}] non-empty`);
 }
});

test('i18n en dictionary contains no Vietnamese diacritics except bilingual language selector',()=>{
 const allowedBilingual=new Set(['admin.display.language']);
 const leaks=[];
 for(const [k,v] of Object.entries(i18n.DICT.en)){
  if(allowedBilingual.has(k))continue;
  if(VI_DIACRITICS.test(v))leaks.push(`${k}=${v}`);
 }
 assert.deepEqual(leaks,[],'EN dictionary must not contain Vietnamese text');
 assert.equal(i18n.DICT.en['admin.display.language'],'Ngôn ngữ / Language');
 assert.equal(i18n.DICT.vi['admin.display.language'],'Ngôn ngữ / Language');
});

test('i18n fallback, interpolation, and formatters work for vi and en',()=>{
 assert.equal(i18n.t('missing.key.xyz',null,'en'),'missing.key.xyz');
 i18n.DICT.vi.__testOnlyFallback='Chỉ có VI';
 try{
  assert.equal(i18n.t('__testOnlyFallback',null,'en'),'Chỉ có VI');
 }finally{
  delete i18n.DICT.vi.__testOnlyFallback;
 }
 assert.equal(i18n.t('weather.humidity',{value:75},'en'),'Humidity 75%');
 assert.equal(i18n.t('weather.humidity',{value:75},'vi'),'Độ ẩm 75%');
 const sampleDate=new Date('2026-12-02T06:13:23Z');
 assert.equal(i18n.formatDateShort(sampleDate,'Asia/Ho_Chi_Minh','en'),'Wed, Dec 2, 2026');
 assert.equal(i18n.formatDateShort(sampleDate,'Asia/Ho_Chi_Minh','vi'),'T4 | 02/12/26');
 assert.equal(i18n.formatCalendarHeading(2026,12,2,true,'en'),'Wed, Dec 2, 2026');
 assert.equal(i18n.formatCalendarHeading(2026,12,2,true,'vi'),'T4, 02 tháng 12, 2026');
 assert.equal(i18n.formatCalendarHeading(2026,12,2,false,'en'),'December 2026');
 assert.deepEqual(i18n.weekdays('en'),['Mon','Tue','Wed','Thu','Fri','Sat','Sun']);
 assert.deepEqual(i18n.weekdays('vi'),['T2','T3','T4','T5','T6','T7','CN']);
 assert.equal(i18n.formatAgendaDate(12,2,'en'),'Dec 2');
 assert.equal(i18n.formatAgendaDate(12,2,'vi'),'02/12');
 for(const code of [0,2,45,55,63,73,80,85,95]){
  const enCond=i18n.formatCondition(code,'en');
  assert.ok(enCond&&!VI_DIACRITICS.test(enCond),`EN condition for ${code}: ${enCond}`);
 }
 for(const aq of [20,75,120,180]){
  const enAqi=i18n.formatAqiLevel(aq,'en');
  assert.ok(enAqi&&!VI_DIACRITICS.test(enAqi),`EN AQI for ${aq}: ${enAqi}`);
 }
});

test('all HTML data-i18n attributes reference valid dictionary keys in both languages',()=>{
 for(const file of ['index.html','screensaver.html','admin.html']){
  const html=fs.readFileSync(path.join(__dirname,'public',file),'utf8');
  const matches=[...html.matchAll(/data-i18n(?:-(?:aria|title|placeholder))?="([^"]+)"/g)].map(m=>m[1]);
  assert.ok(matches.length>5,`${file} should have data-i18n attributes`);
  for(const key of matches){
   assert.ok(Object.prototype.hasOwnProperty.call(i18n.DICT.vi,key),`${file} missing vi key: ${key}`);
   assert.ok(Object.prototype.hasOwnProperty.call(i18n.DICT.en,key),`${file} missing en key: ${key}`);
  }
 }
});
