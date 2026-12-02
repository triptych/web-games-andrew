#!/bin/bash
# Submit a text-to-3d preview for every prompt in prompts.json that has no task yet. Records ids in tasks.json.
cd "$(dirname "$0")"
M="npm exec --yes --package=meshy-cli@0.4.0 -- meshy"
STYLE="Hand-painted tabletop fantasy miniature figurine, stylized storybook proportions, clean readable silhouette, single subject, full body, no base, no ground."
[ -f tasks.json ] || echo '{}' > tasks.json
for k in $(node -e "const p=require('./prompts.json'),t=require('./tasks.json');console.log(Object.keys(p).filter(k=>!t[k]).join(' '))"); do
  prompt="$(node -e "console.log(require('./prompts.json')['$k'])"). $STYLE"
  out=$($M text-to-3d create --mode preview --prompt "$prompt" --target-formats glb --async --output-schema v1 --format json --no-update-check 2>/dev/null)
  id=$(echo "$out" | node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>{try{const j=JSON.parse(s);console.log(j.result.submission.task_id)}catch{console.log('')}})")
  if [ -n "$id" ]; then node -e "const f='./tasks.json',t=require(f);t['$k']={preview:'$id'};require('fs').writeFileSync(f,JSON.stringify(t,null,1))"; echo "$k $id"; else echo "$k FAILED: $(echo "$out" | head -c 300)"; fi
done
