#!/usr/bin/env bash
# Fail-closed bubblewrap sandbox for studio verification. NOT run during preparation; each
# invocation needs explicit approval. No host-network fallback exists: if bwrap cannot create
# the namespaces, the run stops with bwrap's exit status.
#
#   bash sandbox.sh studio <work-root> <node_modules> <evidence-dir> [runner.mjs args…]
#   bash sandbox.sh legacy …   → refused (exit 2), see below
#
# <work-root>     disposable export that contains pilot/foldkit-workbench: under /tmp, owned by this
#                 user, not group/other-writable, no .git, only directories and regular files, every
#                 regular file with link count 1 (no symlinks, hardlinks, sockets, FIFOs, devices).
#                 Mounted writable at /work.
# <node_modules>  the workbench's installed node_modules, mounted READ-ONLY; its symlinks must
#                 resolve inside it.
# <evidence-dir>  new, empty directory under /tmp, owned by this user, mode 0700, not a symlink,
#                 not overlapping the work root, node_modules or this repository. Mounted writable
#                 at /evidence; copied back by the parent after review.
#
# Sandbox: bwrap --unshare-all (user, pid, net, ipc, uts, cgroup-try) --die-with-parent
# --new-session --clearenv. Visible: /usr read-only (+ merged-/usr symlinks), synthetic /etc
# passwd/group/hosts, /etc/fonts and /etc/ld.so.cache read-only, fresh /proc, minimal /dev, tmpfs
# /tmp and /dev/shm, the work copy, node_modules (ro), the evidence dir. NOT visible: /home, /run,
# /var, the original worktree, host network. Only lo; runner.mjs proves the namespace before
# anything starts.
#
# The wrapper is invoked normally (no exec), so the EXIT trap removes its temporary /etc files,
# and it exits with the sandboxed runner's status (124/137 = time limit).
set -euo pipefail
die() { echo "sandbox: $*" >&2; exit 2; }

BWRAP=/usr/bin/bwrap; NODE=/usr/bin/node; TIMEOUT=/usr/bin/timeout
STUDIO_LIMIT=1800
HERE=$(cd "$(dirname "$0")" && pwd -P)
REPO=$(cd "$HERE/../../../.." && pwd -P)   # the checkout this script lives in; never mounted

mode=${1:-}; shift || true
case "$mode" in
studio) ;;
legacy)
  # Disabled until the legacy suite has client/server ownership proof (a client must not run
  # against a listener it did not prove it owns). Containment by namespace alone is not accepted.
  # Report instead: source-tree equality of pilot/app between revisions (git diff --quiet) and
  # the earlier recorded failures in docs/build/SESSION-015-LEGACY-CHECKS.md.
  die "legacy execution is disabled (no client/server ownership proof yet) — refusing" ;;
*) die "mode must be studio" ;;
esac

[ "$(uname -s)" = Linux ] || die "Linux only"
for b in "$BWRAP" "$NODE" "$TIMEOUT" /usr/bin/chromium; do [ -x "$b" ] || die "missing $b"; done
case "$(realpath "$NODE")" in /usr/*) ;; *) die "node resolves outside /usr: $(realpath "$NODE")";; esac
for d in bin lib lib64 sbin; do
  [ -L "/$d" ] || die "/$d is not a symlink; this wrapper assumes the merged-/usr layout — adjust before use"
  case "$(readlink "/$d")" in usr/*|/usr/*) ;; *) die "/$d → $(readlink "/$d") (expected usr/…)";; esac
done

[ $# -ge 3 ] || die "usage: sandbox.sh studio <work-root> <node_modules> <evidence-dir> [runner args…]"
W_IN=$1 NM_IN=$2 EV_IN=$3; shift 3
for p in "$W_IN" "$EV_IN"; do [ ! -L "$p" ] || die "$p is a symlink"; [ -d "$p" ] || die "$p is not a directory"; done
W=$(realpath -e "$W_IN"); EV=$(realpath -e "$EV_IN"); NM=$(realpath -e "$NM_IN")
UID_SELF=$(id -u)

under_tmp() { case "$1" in /tmp/?*) ;; *) die "$1 must be under /tmp";; esac; }
owned_private() { # $1 path, $2 required mode or "" ; owned by us, not group/other-writable
  [ "$(stat -c %u "$1")" = "$UID_SELF" ] || die "$1 is not owned by uid $UID_SELF"
  local m; m=$(stat -c %a "$1")
  [ $(( 8#$m & 8#022 )) -eq 0 ] || die "$1 is group/other-writable (mode $m)"
  [ -z "$2" ] || [ "$m" = "$2" ] || die "$1 must have mode $2 (has $m)"
}
overlap() { case "$1/" in "$2"/*) return 0;; esac; case "$2/" in "$1"/*) return 0;; esac; return 1; }
plain_tree() { # only directories and regular files with nlink 1, all owned by us
  local bad
  bad=$(find "$1" ! -type d ! -type f -print -quit); [ -z "$bad" ] || die "not a directory or regular file: $bad"
  bad=$(find "$1" -type f -links +1 -print -quit);   [ -z "$bad" ] || die "hardlinked file: $bad"
  bad=$(find "$1" ! -uid "$UID_SELF" -print -quit);  [ -z "$bad" ] || die "not owned by uid $UID_SELF: $bad"
}
inside_links() { # every symlink in $1 must resolve inside $1
  while IFS= read -r -d '' l; do
    case "$(realpath -m "$l")" in "$1"/*) ;; *) die "symlink escapes $1: $l";; esac
  done < <(find "$1" -type l -print0)
}

# work root
under_tmp "$W"; owned_private "$W" ""
[ ! -e "$W/.git" ] || die "$W looks like a checkout (.git) — export files instead"
WB="$W/pilot/foldkit-workbench"
[ -f "$WB/scripts/verify/runner.mjs" ] || die "$WB/scripts/verify/runner.mjs missing"
[ ! -e "$WB/node_modules" ] || die "$WB/node_modules must not exist in the export"
plain_tree "$W"
# node_modules (read-only)
[ -d "$NM" ] || die "node_modules missing: $NM"; inside_links "$NM"
# evidence dir: fresh, private, empty, disjoint from everything else
under_tmp "$EV"; owned_private "$EV" 700
[ -z "$(ls -A "$EV")" ] || die "$EV must be empty"
overlap "$EV" "$W"    && die "evidence dir overlaps the work root"
overlap "$EV" "$NM"   && die "evidence dir overlaps node_modules"
overlap "$EV" "$REPO" && die "evidence dir overlaps the repository"
overlap "$W" "$REPO"  && die "work root overlaps the repository"
overlap "$W" "$NM"    && die "work root overlaps node_modules"

HOST_NETNS=$(readlink /proc/self/ns/net); HOST_USERNS=$(readlink /proc/self/ns/user)
ETC=$(mktemp -d /tmp/bb-sandbox-etc.XXXXXX); trap 'rm -rf "$ETC"' EXIT
printf 'verify:x:%s:%s::/tmp/home:/usr/bin/bash\n' "$UID_SELF" "$(id -g)" > "$ETC/passwd"
printf 'verify:x:%s:\n' "$(id -g)" > "$ETC/group"
printf '127.0.0.1 localhost\n::1 localhost\n' > "$ETC/hosts"
# Synthetic managed Chromium policy, only inside the sandbox (the host's /etc is never written or
# mounted). NetworkPredictionOptions 2 = never predict network actions (no speculative preconnect).
# Its effect is not read back here; guard.browser.test.mjs's zero-connection checks are the evidence.
mkdir -p "$ETC/chromium-policies"
printf '{\n  "NetworkPredictionOptions": 2\n}\n' > "$ETC/chromium-policies/verification.json"
mkdir "$WB/node_modules"   # mount point for the read-only bind (inside the disposable export)

set +e
"$TIMEOUT" -k 20 $((STUDIO_LIMIT + 60)) "$BWRAP" \
  --unshare-all --die-with-parent --new-session --clearenv \
  --ro-bind /usr /usr \
  --symlink usr/bin /bin --symlink usr/lib /lib --symlink usr/lib /lib64 --symlink usr/bin /sbin \
  --ro-bind "$ETC/passwd" /etc/passwd --ro-bind "$ETC/group" /etc/group --ro-bind "$ETC/hosts" /etc/hosts \
  --ro-bind-try /etc/fonts /etc/fonts --ro-bind-try /etc/ld.so.cache /etc/ld.so.cache \
  --ro-bind "$ETC/chromium-policies/verification.json" /etc/chromium/policies/managed/verification.json \
  --proc /proc --dev /dev --tmpfs /dev/shm --tmpfs /tmp \
  --bind "$W" /work \
  --ro-bind "$NM" /work/pilot/foldkit-workbench/node_modules \
  --bind "$EV" /evidence \
  --chdir /work/pilot/foldkit-workbench \
  --setenv PATH /usr/bin --setenv HOME /tmp/home --setenv TMPDIR /tmp \
  --setenv LANG C.UTF-8 --setenv TZ UTC --setenv CI 1 \
  --setenv VERIFY_HOST_NETNS "$HOST_NETNS" --setenv VERIFY_HOST_USERNS "$HOST_USERNS" \
  --setenv VERIFY_EVIDENCE /evidence --setenv VERIFY_TMP /tmp/verify \
  -- "$TIMEOUT" -k 15 "$STUDIO_LIMIT" "$NODE" scripts/verify/runner.mjs "$@"
rc=$?
set -e
rmdir "$WB/node_modules" 2>/dev/null || true
echo "sandbox: runner exit status $rc" >&2
exit "$rc"
