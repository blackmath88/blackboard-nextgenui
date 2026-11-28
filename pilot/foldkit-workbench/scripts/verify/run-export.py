#!/usr/bin/env python3
"""Export a committed revision and invoke the fail-closed sandbox. Never starts a host server.

Run under an external supervisor (README); this wrapper also inherits sandbox.sh's hard limit.
Example: run-export.py studio --node-modules /path/to/node_modules -- --stages check,prod
Baseline comparison: same verification code, replace ONLY pilot/app with --legacy-baseline SHA.
"""
import argparse, hashlib, io, json, subprocess, sys, tarfile, tempfile, shutil
from pathlib import Path
from datetime import datetime, timezone

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('mode', choices=['studio', 'legacy'])
parser.add_argument('--node-modules', required=True, type=Path)
parser.add_argument('--npm-root', type=Path, help='Installed npm package root, copied into private export for legacy only')
parser.add_argument('--revision', default='HEAD')
parser.add_argument('--legacy-baseline')
# Separate runner args explicitly, so an unknown wrapper flag never becomes a runtime option.
argv = sys.argv[1:]
cut = argv.index('--') if '--' in argv else len(argv)
args = parser.parse_args(argv[:cut])
runner_args = argv[cut + 1:]
repo = Path(__file__).resolve().parents[4]

def git(*cmd):
    return subprocess.check_output(['git', '-C', str(repo), *cmd])

def revision(ref):
    return git('rev-parse', '--verify', '--end-of-options', ref + '^{commit}').decode().strip()

head = revision(args.revision)
baseline = revision(args.legacy_baseline) if args.legacy_baseline else None
if baseline and args.mode != 'legacy':
    parser.error('--legacy-baseline is only for legacy mode')
work = Path(tempfile.mkdtemp(prefix='bb-export-src.', dir='/tmp'))
evidence = Path(tempfile.mkdtemp(prefix='bb-export-evidence.', dir='/tmp'))

def export(ref, paths):
    with tarfile.open(fileobj=io.BytesIO(git('archive', ref, *paths))) as archive:
        for item in archive:
            if item.isdir():
                continue
            if not item.isfile() or item.name.startswith('/') or '..' in Path(item.name).parts:
                raise RuntimeError('Refusing non-regular or unsafe archive member: ' + item.name)
            target = work / item.name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(archive.extractfile(item).read())
            target.chmod(0o700 if item.mode & 0o111 else 0o600)

export(head, ['pilot/foldkit-workbench', 'pilot/app'])
# Synthetic, committed test fixture required by the offline Session02 evaluator.
eval_set = 'docs/build/evidence/session-02/eval-set.json'
if subprocess.run(['git', '-C', str(repo), 'cat-file', '-e', head + ':' + eval_set], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL).returncode == 0:
    export(head, [eval_set])
if baseline:
    # The documented comparison only accepts identical legacy trees; otherwise review scope first.
    candidate_tree = git('rev-parse', head + ':pilot/app').strip()
    baseline_tree = git('rev-parse', baseline + ':pilot/app').strip()
    if candidate_tree != baseline_tree:
        raise RuntimeError('Legacy trees differ; stop and review comparison scope')
    export(baseline, ['pilot/app'])
if args.mode == 'legacy':
    schema = 'pilot/cli-pilot-v1/schemas/state.schema.json'
    if baseline and git('rev-parse', head + ':' + schema).strip() != git('rev-parse', baseline + ':' + schema).strip():
        raise RuntimeError('Legacy CLI schema differs; stop and review comparison scope')
    export(baseline or head, [schema])
    if not args.npm_root or not (args.npm_root / 'bin/npm-cli.js').is_file():
        parser.error('Legacy verification requires --npm-root pointing to an installed npm package')
    npm = args.npm_root.resolve(strict=True)
    for p in npm.rglob('*'):
        if p.is_symlink() and not p.resolve(strict=True).is_relative_to(npm):
            raise RuntimeError('npm symlink escapes installed package: ' + str(p))
    shutil.copytree(npm, work / 'verification-tools/npm', symlinks=False)
manifest = {str(p.relative_to(work)): hashlib.sha256(p.read_bytes()).hexdigest()
            for p in work.rglob('*') if p.is_file()}
receipt = evidence.with_name(evidence.name + '.source.json')
receipt.write_text(json.dumps({'revision': head, 'legacyBaseline': baseline, 'source': str(work),
                               'evidence': str(evidence), 'files': manifest}, indent=2))
print('Source:', work, '\nEvidence:', evidence, '\nReceipt:', receipt, flush=True)
# The outer wrapper must stay outside its disposable export (sandbox overlap checks).
exported_wrapper = work / 'pilot/foldkit-workbench/scripts/verify/sandbox.sh'
wrapper = Path(__file__).with_name('sandbox.sh')
if wrapper.read_bytes() != exported_wrapper.read_bytes():
    raise RuntimeError('Checkout sandbox wrapper differs from requested revision; use its matching checkout')
# Bash reads incrementally: freeze the validated wrapper outside the disposable export.
wrapper_root = Path(tempfile.mkdtemp(prefix='bb-export-wrapper.', dir='/tmp'))
frozen_wrapper = wrapper_root / 'pilot/foldkit-workbench/scripts/verify/sandbox.sh'
frozen_wrapper.parent.mkdir(parents=True)
frozen_wrapper.write_bytes(exported_wrapper.read_bytes())
result = subprocess.run(['/usr/bin/bash', str(frozen_wrapper), args.mode, str(work),
                         str(args.node_modules.resolve(strict=True)), str(evidence), *runner_args])
outer = evidence.with_name(evidence.name + '.outer.json')
outer.write_text(json.dumps({'revision': head, 'legacyBaseline': baseline, 'mode': args.mode,
                            'runnerArgs': runner_args, 'exit': result.returncode,
                            'sourceReceipt': str(receipt), 'finishedAt': datetime.now(timezone.utc).isoformat()}, indent=2))
print('Outer receipt:', outer, flush=True)
raise SystemExit(result.returncode)
