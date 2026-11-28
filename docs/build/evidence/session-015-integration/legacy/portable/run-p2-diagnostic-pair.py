import subprocess,json,re,time
from pathlib import Path
# Keep runtime comparisons sequential; wait only on our own bounded supervisor.
while subprocess.run(['systemctl','--user','is-active','--quiet','blackboard-integration-legacy-matrix-04.service']).returncode == 0:
 time.sleep(5)
root=Path('/tmp/blackboard-integration/p2-diagnostic');root.mkdir(exist_ok=True);rows=[]
for label,ref in [('baseline','4279278ae5d03a42635c2bf50b61b3626df51c96'),('candidate','candidate')]:
 log=root/(label+'.log')
 with log.open('w') as f:
  result=subprocess.run(['/usr/bin/bash','/tmp/blackboard-integration/p2-diagnostic-export.sh','p2-ready-'+label,'legacy:p2',ref],stdout=f,stderr=subprocess.STDOUT,timeout=650)
 match=re.search(r'Evidence: (\S+)',log.read_text());ev=Path(match.group(1)) if match else None
 summary=json.loads((ev/'summary.json').read_text()) if ev and (ev/'summary.json').exists() else {'ok':False,'abort':'missing summary'}
 rows.append({'label':label,'exit':result.returncode,'evidence':str(ev),'summary':summary});(root/'summary.json').write_text(json.dumps(rows,indent=2))
 print(label,result.returncode,summary.get('ok'),flush=True)
raise SystemExit(0 if all(r['exit']==0 and r['summary'].get('ok') for r in rows) else 1)
