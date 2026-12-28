#!/usr/bin/env bash
set -uo pipefail
cd "$(dirname "$0")/../.." || exit 1
python3 - <<'PY'
import json,os,re,subprocess,sys
p='.claude/settings.json'; d=json.load(open(p)); refs=[]; hooks=d['hooks']
for ev,groups in hooks.items():
 for g in groups:
  for h in g['hooks']:
   c=h['command']; m=re.search(r'/\.claude/hooks/([^" ]+)',c)
   if not m: raise SystemExit('FAIL command is not a hook script reference')
   name=m.group(1); refs.append(name)
   if not os.path.isfile('.claude/hooks/'+name): raise SystemExit('FAIL missing '+name)
   if not c.startswith('hook="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}/.claude/hooks/'+name+'"; if [ -f "$hook" ]; then bash "$hook"; else echo "{}"; fi'): raise SystemExit('FAIL malformed wrapper '+name)
   if h.get('timeout') != (180 if name=='npm-gate.sh' else 15): raise SystemExit('FAIL timeout '+name)
files=sorted(x for x in os.listdir('.claude/hooks') if x.endswith('.sh') and not x.endswith('.test.sh'))
missing=sorted(set(files)-set(refs))
if missing: raise SystemExit('FAIL unreferenced hooks '+repr(missing))
assert refs==['bulk-add-guard.sh','git-restore-guard.sh','proc-kill-guard.sh','unquoted-heredoc-backtick-guard.sh','worktree-branch-guard.sh','commit-sanity.sh','npm-gate.sh']
if 'PostToolUse' in hooks: raise SystemExit('FAIL PostToolUse must be absent')
blob=json.dumps({'tool_input':{'command':'echo safe','file_path':'/tmp/probe.ts'},'tool_response':{'filePath':'/tmp/probe.ts'}})
for name in refs:
 c=next(h['command'] for gs in hooks.values() for g in gs for h in g['hooks'] if name in h['command'])
 r=subprocess.run(['bash','-c',c],input=blob,text=True,capture_output=True,timeout=15)
 if r.returncode: raise SystemExit('FAIL '+name+' exit '+str(r.returncode))
 try: json.loads(r.stdout)
 except Exception: raise SystemExit('FAIL '+name+' invalid JSON '+repr(r.stdout))
print('settings: JSON, '+str(len(refs))+' references, '+str(len(files))+' scripts, payloads OK')
PY
