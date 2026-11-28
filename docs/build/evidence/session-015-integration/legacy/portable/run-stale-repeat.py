import subprocess,time,json,re
from pathlib import Path
while subprocess.run(['systemctl','--user','is-active','--quiet','blackboard-integration-p2-diagnostic.service']).returncode == 0:
 time.sleep(5)
original=json.loads(Path('/tmp/blackboard-integration/legacy-matrix-04/summary.json').read_text())
cases=sorted({r['case'] for r in original if 'stale owner' in str(r.get('summary',{}).get('fatal'))})
if len(cases)>4:raise SystemExit('More than four stale-owner cases; review scope instead of expanding reruns')
root=Path('/tmp/blackboard-integration/stale-repeat');root.mkdir(exist_ok=True);rows=[]
for case in cases:
 for label,ref in [('baseline','4279278ae5d03a42635c2bf50b61b3626df51c96'),('candidate','candidate')]:
  slug=label+'-'+case.replace('.','-');log=root/(slug+'.log')
  with log.open('w') as f:
   result=subprocess.run(['/usr/bin/bash','/tmp/blackboard-integration/mobile-export.sh','stale-repeat-'+slug,'legacy:'+case,ref],stdout=f,stderr=subprocess.STDOUT,timeout=650)
  match=re.search(r'Evidence: (\S+)',log.read_text());ev=Path(match.group(1)) if match else None
  summary=json.loads((ev/'summary.json').read_text()) if ev and (ev/'summary.json').exists() else {'ok':False,'abort':'missing summary'}
  rows.append({'case':case,'label':label,'exit':result.returncode,'evidence':str(ev),'log':str(log),'summary':summary});(root/'summary.json').write_text(json.dumps(rows,indent=2))
  print(label,case,result.returncode,summary.get('ok'),flush=True)
raise SystemExit(0 if all(r['exit']==0 and r['summary'].get('ok') for r in rows) else 1)
