#!/usr/bin/env bash
# Pull upstream Firecrawl, re-apply local patches in local-patches/, rebuild & restart docker.
# Re-runnable: patches already applied are skipped.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_ROOT"

PATCHES_DIR="$REPO_ROOT/local-patches"
BRANCH="${FIRECRAWL_BRANCH:-main}"
COMPOSE_SERVICES="${FIRECRAWL_COMPOSE_SERVICES:-api}"

log()  { printf '\033[1;34m[update]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[update]\033[0m %s\n' "$*" >&2; }
fail() { printf '\033[1;31m[update]\033[0m %s\n' "$*" >&2; exit 1; }

# 1. Working tree must be clean (ignore the patches dir + this script).
if [[ -n "$(git status --porcelain -- ':!local-patches' ':!scripts')" ]]; then
  fail "Working tree has uncommitted changes. Commit/stash before running."
fi

# 2. Fetch + fast-forward to upstream.
log "Fetching upstream and fast-forwarding $BRANCH"
git fetch origin "$BRANCH"
git checkout "$BRANCH"
git pull --ff-only origin "$BRANCH"

# 3. Apply each patch idempotently.
shopt -s nullglob
patches=("$PATCHES_DIR"/*.patch)
if [[ ${#patches[@]} -eq 0 ]]; then
  warn "No patches found in $PATCHES_DIR"
else
  for patch in "${patches[@]}"; do
    name="$(basename "$patch")"
    if git apply --reverse --check "$patch" >/dev/null 2>&1; then
      log "Already applied: $name"
    elif git apply --check "$patch" >/dev/null 2>&1; then
      log "Applying: $name"
      git apply "$patch"
    else
      fail "Patch does not apply cleanly: $name (upstream changed the touched code; regenerate the patch)"
    fi
  done
fi

# 4. Rebuild + restart the affected services.
log "Rebuilding docker image(s): $COMPOSE_SERVICES"
docker compose build $COMPOSE_SERVICES

log "Recreating service(s): $COMPOSE_SERVICES"
docker compose up -d --no-deps $COMPOSE_SERVICES

log "Done."
