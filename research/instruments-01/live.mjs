import fs from 'node:fs'
import vm from 'node:vm'
const questions=fs.readFileSync('questions.txt','utf8').trim().split('\n')
const Core=vm.runInNewContext(fs.readFileSync('index.html','utf8').split('<script id="core">')[1].split('</script>')[0]+';Core')
const origin='http://127.0.0.1:43864'
let history=[],board=null
for (const [i,message] of questions.entries()){
  if(i>=3){history=[];board=null}
  const res=await fetch(origin+'/turn',{method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify({message,history,board})})
  const r=await res.json()
  console.log(i+1,res.status,JSON.stringify(r))
  if(!res.ok)continue
  const instrument=r.instrument
  const state=Core.proposal(r,message,board?.instrument===instrument?board.state:null)
  board=state?{instrument,state,result:Core.I[instrument].headline(state)}:null
  history.push({role:'user',text:message},{role:'bot',text:r.reply})
}
