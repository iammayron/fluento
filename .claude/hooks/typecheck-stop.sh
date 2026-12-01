#!/bin/bash
# Stop: type check once per turn when src/ has changes; repeat a failure only when the report changes.
input=$(cat)
[ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ] && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
mark=.claude/.typecheck-last
[ -z "$(git status --porcelain -- src tsconfig.json 2>/dev/null)" ] && { rm -f "$mark"; exit 0; }

out=$(npx tsc --noEmit --pretty false 2>&1 | grep -v '^npm warn')
if [ -z "$out" ]; then rm -f "$mark"; exit 0; fi
sum=$(shasum <<<"$out" | cut -c1-40)
[ -f "$mark" ] && [ "$(cat "$mark")" = "$sum" ] && exit 0
echo "$sum" >"$mark"
{ echo "npm run typecheck failed:"; head -n 30 <<<"$out"; } >&2
exit 2
