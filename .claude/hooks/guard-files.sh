#!/bin/bash
# PreToolUse (Edit|Write|MultiEdit): block runtime folders.
input=$(cat)
file=$(jq -r '.tool_input.file_path // empty' <<<"$input")
rel=${file#"$CLAUDE_PROJECT_DIR"/}
[ -z "$CLAUDE_PROJECT_DIR" ] && rel=${file#"$PWD"/}

case "$rel" in
  data/*|models/*)
    echo "Blocked: $rel is runtime data (written by the app, git-ignored). Shipped teachers: src/config/seed-teachers.json / public/avatars/." >&2
    exit 2 ;;
esac
exit 0
