#!/usr/bin/env bash
# Creates github.com/Enoch-Nemili/ai-visualized through pull requests, turns on the website,
# sets the About link, tags v0.1.0, then links it from the portfolio and profile. Safe to re-run.
set -euo pipefail
cd "$(dirname "$0")"
R=Enoch-Nemili/ai-visualized
# AI helped write this project, so the commits credit it as a co-author. Delete these lines to leave that out.
CREDIT=$'Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>\nClaude-Session: https://claude.ai/code/session_018C2T8kA3rdYh4Fh5mcvpyU'
MADE=$'🤖 Generated with [Claude Code](https://claude.com/claude-code)\n\nhttps://claude.ai/code/session_018C2T8kA3rdYh4Fh5mcvpyU'
ship() { # title, branch, body, files...
  local title="$1" branch="$2" body="$3"; shift 3
  if [[ "$(git branch --show-current)" != "$branch" ]]; then
    if [[ -z "$(git status --porcelain -- "$@")" ]]; then echo "  already done: $title"; return; fi
    git checkout -q main; git checkout -q -B "$branch"
  fi
  echo "  $title"
  git add "$@"; git diff --cached --quiet || git commit -qm "$title" -m "$CREDIT"
  git push -q -u origin "$branch"
  gh pr view "$branch" --json state -q .state 2>/dev/null | grep -q OPEN || gh pr create --base main --head "$branch" --title "$title" --body "$body"$'\n\n'"$MADE"
  sleep 10; gh pr checks "$branch" --watch --fail-fast
  gh pr merge "$branch" --squash --delete-branch
  git checkout -q main; git pull -q --ff-only
}
if ! git rev-parse HEAD >/dev/null 2>&1; then
  git init -q -b main
  git add README.md LICENSE CHANGELOG.md .gitignore .nojekyll assets package.json
  git commit -qm "Project scaffold" -m "$CREDIT"
fi
gh repo view "$R" >/dev/null 2>&1 || gh repo create "$R" --public --source . --push \
  --description "Six interactive posters that show how AI works, with real models running in your browser."
ship "Six small models and their tests" feat/models \
  "Language model, word vectors, neural network, attention head and prompt-attack filter in plain JavaScript, with tests that check the learning, the math and every example shown on the page." \
  js/lm.js js/vectors.js js/net.js js/attention.js js/guard.js js/content.js data tools tests/models.test.js .github
ship "The poster website" feat/site \
  "Cover plus six interactive posters. Works on phones, respects reduced motion, and pauses anything that is off screen." \
  index.html style.css js tests/site.test.js publish.sh
gh api -X POST "repos/$R/pages" -f "source[branch]=main" -f "source[path]=/" >/dev/null 2>&1 || true
gh repo edit "$R" --homepage "https://enoch-nemili.github.io/ai-visualized/" --add-topic ai,visualization,creative-coding,data-visualization,machine-learning,javascript,education
gh release view v0.1.0 -R "$R" >/dev/null 2>&1 || gh release create v0.1.0 -R "$R" --target main --title "v0.1.0" --notes "Six interactive posters, each running a small real model in the browser."
for d in enoch-nemili.github.io Enoch-Nemili; do
  ( cd "../$d"; git add -A; git diff --cached --quiet || git commit -qm "Add AI Visualized" -m "$CREDIT"; git push -q )
done
echo; echo "Live in a minute or two: https://enoch-nemili.github.io/ai-visualized/"
