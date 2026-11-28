import subprocess,json,re
from pathlib import Path
root=Path('/tmp/blackboard-integration/portable-matrix');root.mkdir(exist_ok=True);rows=[]
wrapper='/home/nuc/Projects/mcp/.lab/blackboard-studio-integration-01/pilot/foldkit-workbench/scripts/verify/run-export.py'
for case in ['v0.9-portable','v0.10-portable','v0.11-portable','v0.12-portable']:
 for label in ['baseline','candidate']:
  log=root/(label+'-'+case+'.log')
  cmd=['/usr/bin/python3',wrapper,'legacy','--revision','5088096','--node-modules','/home/nuc/Projects/mcp/.lab/blackboard-studio-ux-polish-01/pilot/foldkit-workbench/node_modules','--npm-root','/home/nuc/.local/share/mise/installs/node/latest/lib/node_modules/npm']
  if label=='baseline':cmd+=['--legacy-baseline','4279278ae5d03a42635c2bf50b61b3626df51c96']
  cmd+=['--',case]
  with log.open('w') as f:r=subprocess.run(cmd,stdout=f,stderr=subprocess.STDOUT,timeout=650)
  match=re.search(r'Evidence: (\S+)',log.read_text());ev=Path(match.group(1)) if match else None
  summary=json.loads((ev/'summary.json').read_text()) if ev and (ev/'summary.json').exists() else {'ok':False,'abort':'missing summary'}
  outer=ev.with_name(ev.name+'.outer.json') if ev else None
  receipt=json.loads(outer.read_text()) if outer and outer.exists() else None
  row={'case':case,'label':label,'exit':r.returncode,'evidence':str(ev),'log':str(log),'outer':receipt,'summary':summary};rows.append(row);(root/'summary.json').write_text(json.dumps(rows,indent=2))
  print(label,case,r.returncode,summary.get('ok'),'outer',receipt and receipt['exit'],flush=True)
print('PORTABLE MATRIX COMPLETE',len(rows),flush=True)
raise SystemExit(0 if len(rows)==8 and all(r['exit']==0 and r['summary'].get('ok') and r['outer'] and r['outer']['exit']==0 for r in rows) else 1)
