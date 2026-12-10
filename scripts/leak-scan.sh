#!/usr/bin/env bash
# Leak scan: fails if tracked files, the build output or (with --history) git history
# contain identifier-like values that should never be public.
#
# Usage:
#   bash scripts/leak-scan.sh            # working tree + dist/
#   bash scripts/leak-scan.sh --history [REV...]  # also commit content and metadata (default: --all)
#
# Extra private patterns (one extended regex per line) can be supplied in a file that is
# NOT committed: set LEAK_PATTERNS_FILE, or create .leak-patterns.local (gitignored).
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

patterns=(
  '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}'  # UUIDs
  '(^|[^0-9a-f])[0-9a-f]{32}([^0-9a-f]|$)'                                      # 32-hex workspace-style IDs
  'collection://'                                                               # database URLs
  'notion\.(so|site)/'                                                          # workspace links
  '\b(trig|session|cse)_[A-Za-z0-9]{6,}'                                        # task / session IDs
  '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'                              # email addresses
  '(api[_-]?key|secret|token|passw(or)?d|bearer)["'"'"']?\s*[:=]\s*["'"'"']?[A-Za-z0-9_\-\.]{12,}'  # credential assignments
  '(sk-ant-|ghp_|github_pat_|xox[bp]-|AKIA)[A-Za-z0-9_\-]{8,}'                 # common token prefixes
  '/home/[a-z]+/|/Users/[A-Za-z]+/|C:\\Users\\'                                 # local paths
)
pf="${LEAK_PATTERNS_FILE:-.leak-patterns.local}"
if [[ -f "$pf" ]]; then
  while IFS= read -r p; do [[ -n "$p" && "$p" != \#* ]] && patterns+=("$p"); done < "$pf"
fi
# Values that legitimately match a generic pattern.
allow='noreply@github\.com|noreply@anthropic\.com|users\.noreply\.github\.com|integrity"|"resolved"|sha512-'

mapfile -t files < <(git ls-files --cached --others --exclude-standard | grep -v -e '^scripts/leak-scan.sh$' -e '\.png$')
[[ -d dist ]] && mapfile -t -O "${#files[@]}" files < <(find dist -type f -not -name '*.png')

fail=0
for p in "${patterns[@]}"; do
  for f in "${files[@]}"; do
    [[ -f "$f" ]] || continue
    hits=$(grep -nEI -- "$p" "$f" 2>/dev/null | grep -vE -- "$allow" || true)
    if [[ -n "$hits" ]]; then
      echo "LEAK  pattern: $p"; echo "$hits" | sed "s|^|      $f:|" | cut -c1-200; fail=1
    fi
  done
done

if [[ "${1:-}" == "--history" ]]; then
  shift; revs=("$@"); [[ ${#revs[@]} -eq 0 ]] && revs=(--all)
  log=$(git log "${revs[@]}" -p --format='COMMIT %H%nAUTHOR %an <%ae>%nCOMMITTER %cn <%ce>%n%B' -- . ':(exclude)scripts/leak-scan.sh' ':(exclude)package-lock.json')
  for p in "${patterns[@]}"; do
    hits=$(grep -nEI -- "$p" <<<"$log" | grep -vE -- "$allow" || true)
    if [[ -n "$hits" ]]; then echo "HISTORY LEAK  pattern: $p"; echo "$hits" | cut -c1-200 | sed 's/^/      /'; fail=1; fi
  done
fi

if [[ $fail -eq 0 ]]; then echo "leak-scan: clean"; else echo "leak-scan: FAILED. Remove the values above before publishing."; exit 1; fi
