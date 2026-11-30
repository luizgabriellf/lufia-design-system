#!/usr/bin/env bash
# Claude Code Stop hook: do not let a session end while the TypeScript it
# changed fails to typecheck. Runs only when a tracked .ts/.tsx/.mts file
# differs from HEAD or a new one is untracked; exit 2 hands the errors back to
# the agent. A second stop in the same turn (stop_hook_active) always passes,
# so a pre-existing failure cannot trap the session in a loop.
set -u

input=$(cat)
if printf '%s' "$input" | grep -Eq '"stop_hook_active"[[:space:]]*:[[:space:]]*true'; then
  exit 0
fi

cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

changed=$({
  git diff --name-only HEAD 2>/dev/null
  git ls-files --others --exclude-standard 2>/dev/null
} | grep -E '\.(ts|tsx|mts)$')
[ -z "$changed" ] && exit 0

if ! output=$(npm run -s typecheck 2>&1); then
  {
    echo "npm run typecheck failed. Fix these errors before finishing:"
    printf '%s\n' "$output" | grep -E 'error TS' | head -30
  } >&2
  exit 2
fi
exit 0
