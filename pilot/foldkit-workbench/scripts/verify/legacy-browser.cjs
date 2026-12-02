'use strict'
const guard=require('./legacy-guard.cjs')
// Used by the exact disposable CDP-driver overlay and the browser negative test.
exports.paused = async (p, send, origin, role='app') => {
 try {
  const owner=guard.verifyURL(p.request.url)
  if(owner.role!==role||new URL(p.request.url).origin!==origin)throw guard.error('browser requested non-app origin',true)
  if(p.responseStatusCode){
   const headers=(p.responseHeaders||[]).filter(h=>h.name.toLowerCase()!=='content-security-policy')
   headers.push({name:'Content-Security-Policy',value:"default-src 'self' 'unsafe-inline' data:; connect-src 'self'; frame-src 'none'; form-action 'self'; base-uri 'self'; object-src 'none'"})
   return send('Fetch.continueResponse',{requestId:p.requestId,responseCode:p.responseStatusCode,responsePhrase:p.responseStatusText,responseHeaders:headers})
  }
  return send('Fetch.continueRequest',{requestId:p.requestId})
 } catch(e) { require('node:fs').appendFileSync(guard.dir+'/browser-blocked.jsonl',JSON.stringify({url:p.request.url,error:e.message})+'\n'); return send('Fetch.failRequest',{requestId:p.requestId,errorReason:'BlockedByClient'}) }
}
exports.install = send => send('Fetch.enable',{patterns:[{urlPattern:'*',requestStage:'Request'},{urlPattern:'*',requestStage:'Response'}]})
