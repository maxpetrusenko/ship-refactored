#!/usr/bin/env bash
set -euo pipefail

repo="/Users/maxpetrusenko/Desktop/Gauntlet/ship-refactored"

cd "$repo"

# Reset the tiny target used for memory/retry checks.
git restore --source=HEAD -- \
  shared/src/string-utils.ts \
  shared/src/string-utils.test.ts

# Show clean/dirty state for quick confirmation.
git status --short -- \
  shared/src/string-utils.ts \
  shared/src/string-utils.test.ts
