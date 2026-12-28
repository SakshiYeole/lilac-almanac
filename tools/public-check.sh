#!/bin/bash
# Looks for anything private in the files and in every earlier version of them.
# Run it before every push: bash tools/public-check.sh
cd "$(dirname "$0")/.." || exit 1
bad=0
fail() { echo "✗ $1"; echo "$2" | head -10 | cut -c1-200 | sed 's/^/    /'; bad=1; }

# every version of every file, except Firebase's own files and the font licences
search() { git rev-list --all | while read -r c; do git grep -I -n -i -E "$1" "$c" -- . ':!web/vendor' ':!web/fonts' ':!tools/public-check.sh' ':!package-lock.json'; done | sort -u; }

allowed='^(\.gitignore|README\.md|LICENSE|package\.json|package-lock\.json|firebase\.json|firestore\.rules|firestore\.indexes\.json|web/|tests/web/|tools/foods/|tools/stamp\.mjs|tools/public-check\.sh)'
x=$(git log --all --name-only --format= | sort -u | grep -v -E "$allowed" | grep .); [ -n "$x" ] && fail 'Files that don’t belong here' "$x"
x=$(git log --all --name-only --format= | sort -u | grep -i -E '\.(png|jpe?g|gif|webp|heic|avif|pdf|mov|mp4|json)$' | grep -v -E '^(web/icons/|web/screens/|package(-lock)?\.json|firebase\.json|firestore\.indexes\.json)'); [ -n "$x" ] && fail 'Pictures or data files in an unexpected place' "$x"
x=$(search '[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}' | grep -v -i -E '@(example\.(com|org)|users\.noreply\.github\.com|anthropic\.com)'); [ -n "$x" ] && fail 'Email addresses' "$x"
x=$(search 'AIza[0-9A-Za-z_-]{30}|sk-ant-|gh[pousr]_[0-9A-Za-z]{20}|-----BEGIN [A-Z ]*PRIVATE|"private_key"|refresh_token'); [ -n "$x" ] && fail 'Keys' "$x"
x=$(search 'claude\.ai|/Users/[a-z]|/private/tmp|file://'); [ -n "$x" ] && fail 'Links or folders that only work for the owner' "$x"
x=$(git log --all --format='%ae%n%ce' | sort -u | grep -v -E '@users\.noreply\.github\.com$|^noreply@github\.com$'); [ -n "$x" ] && fail 'Commits that show a real email address' "$x"
x=$(git grep -n 'PLANNER-ADDRESS' HEAD -- README.md); [ -n "$x" ] && fail 'README.md still needs the address of the website' "$x"

# a private list of words, one per line, that stays on this computer
if [ -f docs/private-words.txt ]; then
  while read -r w; do [ -z "$w" ] && continue; x=$(git rev-list --all | while read -r c; do git grep -I -l -i -F -- "$w" "$c"; done | sort -u); [ -n "$x" ] && fail 'A word from docs/private-words.txt' "$x"; done < docs/private-words.txt
fi

[ $bad = 0 ] && echo "✓ Nothing private found in $(git rev-list --all --count) versions and $(git ls-files | wc -l | tr -d ' ') files."
exit $bad
