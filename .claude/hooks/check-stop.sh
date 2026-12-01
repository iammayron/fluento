#!/bin/bash
# Stop: type check, then unit tests, once per turn when code changed; repeat a failure only when the report changes.
input=$(cat)
[ "$(jq -r '.stop_hook_active // false' <<<"$input")" = "true" ] && exit 0
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0
mark=.claude/.check-last
[ -z "$(git status --porcelain -- src tsconfig.json vitest.config.mts test package.json 2>/dev/null)" ] && { rm -f "$mark"; exit 0; }

out=$(npx tsc --noEmit --pretty false 2>&1 | grep -v '^npm warn')
if [ -n "$out" ]; then
  out="npm run typecheck failed:
$out"
else
  # Failing tests only: drop the dot line and the run/time lines (they change every run and would defeat the de-dupe).
  if ! res=$(npx vitest run --reporter=dot --silent 2>&1); then
    out="npm test failed:
$(grep -v -e '^npm warn' -e '^[·.x*-]*$' -e '^ *RUN ' -e '^ *Start at' -e '^ *Duration' <<<"$res")"
  fi
fi
if [ -z "$out" ]; then rm -f "$mark"; exit 0; fi
sum=$(shasum <<<"$out" | cut -c1-40)
[ -f "$mark" ] && [ "$(cat "$mark")" = "$sum" ] && exit 0
echo "$sum" >"$mark"
head -n 40 <<<"$out" >&2
exit 2
