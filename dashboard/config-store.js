'use strict';
const fs=require('node:fs/promises');
const {publicKuma}=require('./uptime-kuma');
function redactConfig(config){return {...config,uptimeKuma:publicKuma(config.uptimeKuma)};}
function preserveKumaOnGeneralUpdate(incoming,current){return {...incoming,uptimeKuma:current.uptimeKuma};}
async function persistConfig(file,config){await fs.writeFile(file+'.tmp',JSON.stringify(config,null,2)+'\n',{mode:0o600});await fs.rename(file+'.tmp',file);}
module.exports={redactConfig,preserveKumaOnGeneralUpdate,persistConfig};
