'use strict';
const destinations=Object.freeze(['mashhad','kish','van','istanbul','armenia','kusadasi']);
const maxBytes=250000;
function slot(v){return Number.isInteger(v)&&v>=1&&v<=17;}
function metadata(v){if(!v||!slot(v.slot)||!destinations.includes(v.destination)||typeof v.caption!=='string')return null;if(v.slot>=7&&v.destination!=='mashhad')return null;const caption=v.caption.trim();if(!caption||caption.length>90||/[<>\u0000-\u001f\u007f]/.test(caption))return null;return {slot:v.slot,destination:v.destination,caption};}
function jpeg(bytes){
 if(!bytes||bytes.length<30||bytes.length>maxBytes||bytes[0]!==255||bytes[1]!==216||bytes[bytes.length-2]!==255||bytes[bytes.length-1]!==217)return false;
 let i=2,found=false;
 while(i+4<bytes.length){
  if(bytes[i++]!==255)return false;
  while(bytes[i]===255)i++;
  const marker=bytes[i++];
  if(marker===218)return found;
  if(marker===217||marker===216||marker===0||i+1>=bytes.length)return false;
  const length=bytes[i]*256+bytes[i+1];
  if(length<2||i+length>bytes.length-2)return false;
  if([192,193,194].includes(marker)){
   if(length<8||found)return false;
   const h=bytes[i+3]*256+bytes[i+4],w=bytes[i+5]*256+bytes[i+6];
   if(!w||!h||w>1400||h>1400||w*h>1960000)return false;found=true;
  }
  i+=length;
 }
 return false;
}
module.exports={destinations,maxBytes,slot,metadata,jpeg};
