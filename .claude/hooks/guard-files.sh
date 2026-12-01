#!/bin/bash
# PreToolUse (Edit|Write|MultiEdit): block runtime folders and storage-key renames.
input=$(cat)
file=$(jq -r '.tool_input.file_path // empty' <<<"$input")
rel=${file#"$CLAUDE_PROJECT_DIR"/}
[ -z "$CLAUDE_PROJECT_DIR" ] && rel=${file#"$PWD"/}

case "$rel" in
  data/*|models/*)
    echo "Blocked: $rel is runtime data (written by the app, git-ignored). Edit src/config/seed-teachers.json or public/avatars/ instead." >&2
    exit 2 ;;
esac

# A storage key present in what is removed but not in what replaces it = rename/delete. Write: compare with the file on disk.
old=$(jq -r '[.tool_input.old_string // empty, (.tool_input.edits // [] | .[].old_string)] | join("\n")' <<<"$input")
new=$(jq -r '[.tool_input.new_string // empty, (.tool_input.edits // [] | .[].new_string), .tool_input.content // empty] | join("\n")' <<<"$input")
if [ -n "$(jq -r '.tool_input.content // empty' <<<"$input")" ] && [ -f "$file" ]; then old=$(cat "$file"); fi
for key in fala-ai-settings fala-ai-audio fala-ai-assistant-lang fala-lang; do
  if grep -q -- "$key" <<<"$old" && ! grep -q -- "$key" <<<"$new"; then
    echo "Blocked: this edit removes the storage key '$key'. Renaming it wipes users' saved settings/history/recordings (see CLAUDE.md). Keep the key." >&2
    exit 2
  fi
done
exit 0
