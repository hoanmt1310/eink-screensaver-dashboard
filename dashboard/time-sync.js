const dgram=require('node:dgram');const {performance}=require('node:perf_hooks');
const NTP_EPOCH=2208988800;
function queryNtp(host,port=123,timeout=2500){return new Promise((resolve,reject)=>{
 const socket=dgram.createSocket('udp4');const packet=Buffer.alloc(48);packet[0]=0x23;const seconds=Date.now()/1000+NTP_EPOCH;packet.writeUInt32BE(Math.floor(seconds),40);packet.writeUInt32BE(Math.floor((seconds%1)*4294967296),44);let settled=false,started=performance.now();
 const timer=setTimeout(()=>finish(Error('NTP quá thời gian chờ')),timeout);
 function finish(err,value){if(settled)return;settled=true;clearTimeout(timer);socket.close();err?reject(err):resolve(value);}
 socket.on('error',e=>finish(e));socket.on('message',message=>{const elapsed=performance.now()-started;if(message.length<48||(message[0]&7)!==4||(message[0]>>6)===3||message[1]<1||message[1]>15||!message.subarray(24,32).equals(packet.subarray(40,48)))return finish(Error('Phản hồi NTP không hợp lệ'));const epoch=(message.readUInt32BE(40)-NTP_EPOCH)*1000+message.readUInt32BE(44)/4294967296*1000+elapsed/2;if(!Number.isFinite(epoch)||epoch<Date.UTC(2020,0,1))return finish(Error('Mốc giờ NTP không hợp lệ'));finish(null,{epoch,rtt:elapsed,host});});
 socket.connect(port,host,()=>{if(settled)return;started=performance.now();socket.send(packet,e=>{if(e)finish(e);});});
});}
function createClock(){let anchor=null,syncing=null,lastError='Chưa đồng bộ NTP';function snapshot(){return {epochMs:anchor?anchor.epoch+performance.now()-anchor.monotonic:Date.now(),source:anchor?'ntp':'system',server:anchor?.host||null,rttMs:anchor?Math.round(anchor.rtt):null,ageMs:anchor?Math.round(performance.now()-anchor.monotonic):null,error:lastError};}
 async function sync(){if(syncing)return syncing;syncing=(async()=>{for(const host of ['time.cloudflare.com','time.google.com','pool.ntp.org']){try{const result=await queryNtp(host);anchor={...result,monotonic:performance.now()};lastError=null;return snapshot();}catch(e){lastError=e.message;}}return snapshot();})().finally(()=>{syncing=null;});return syncing;}
 return {snapshot,sync};}
module.exports={queryNtp,createClock};
