'use strict';
const allowed=new Set(['https://parvangashtcaspian.ir','https://parvan-gasht.liara.run']);
function allowedPost(headers){
  return allowed.has(headers.origin)&&headers['content-type']==='application/json'&&headers['sec-fetch-site']!=='cross-site';
}
module.exports={allowedPost};
