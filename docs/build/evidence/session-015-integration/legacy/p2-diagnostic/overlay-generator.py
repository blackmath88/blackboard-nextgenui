import sys,hashlib,json
from pathlib import Path
work=Path(sys.argv[1]);ev=Path(sys.argv[2]);p=work/'pilot/app/dev/verify-p2.sh';s=p.read_text();sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(p.read_bytes())=='4e3be2ed0367e493153d7d538067d05cc0cd6caec5a6c2fa3cfd2843beb8688f'
anchor='check "rules.json seeded verbatim from rules.example.json" "$(cmp -s .pilot/rules.json rules.example.json && echo true)"'
assert s.count(anchor)==1
helper=work/'pilot/foldkit-workbench/scripts/verify/p2-readiness-diagnostic.cjs'
helper.write_text('''const fs=require('node:fs'),crypto=require('node:crypto'),guard=require('./legacy-guard.cjs');
const facts=()=>['.pilot/rules.json','rules.example.json'].map(path=>{try{const b=fs.readFileSync(path);return{path,exists:true,size:b.length,sha256:crypto.createHash('sha256').update(b).digest('hex')}}catch(e){return{path,exists:false,error:e.code}}});
const record=(phase,proof)=>fs.appendFileSync('/evidence/p2-readiness.jsonl',JSON.stringify({phase,files:facts(),proof})+'\\n');
(async()=>{record(process.argv[2]+'-before');if(process.argv[2]==='wait'){const proof=await guard.waitOwned(4747,'app');if(proof.pid!==Number(process.argv[3]))throw Error('Unexpected app PID');record('owned-ready',proof)}else record('comparison-failure')})().catch(e=>{console.error(e);process.exit(97)});
''')
call='/usr/bin/node /work/pilot/foldkit-workbench/scripts/verify/p2-readiness-diagnostic.cjs'
s=s.replace(anchor,'/usr/bin/timeout -k 1 10 '+call+' wait "$SERVER" || exit 97\n'+anchor+'\n[ "$FAILS" -eq 0 ] || '+call+' failure "$SERVER"')
p.write_text(s)
receipt={'kind':'test-only readiness-controlled P2 diagnostic','original':'4e3be2ed0367e493153d7d538067d05cc0cd6caec5a6c2fa3cfd2843beb8688f','overlay':sha(p.read_bytes()),'helper':sha(helper.read_bytes()),'originalAssertionPreserved':anchor in s}
for name in ['legacy-guard.cjs','legacy-runner.mjs','sandbox.sh']:
 receipt[name]=sha((helper.parent/name).read_bytes())
(ev.parent/(ev.name+'.p2-overlay.json')).write_text(json.dumps(receipt,indent=2))
