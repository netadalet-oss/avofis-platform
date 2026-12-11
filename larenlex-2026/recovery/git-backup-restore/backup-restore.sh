#!/usr/bin/env bash
# Read-only fetch from an explicitly selected source. Restore only in a new scratch repository.
set -euo pipefail
export LC_ALL=C
unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE GIT_OBJECT_DIRECTORY GIT_ALTERNATE_OBJECT_DIRECTORIES
if [ "$#" -ne 2 ]; then echo "usage: backup-restore.sh source-url new-output-directory" >&2; exit 2; fi
source_url=$1
mkdir -- "$2"
out=$(cd "$2" && pwd -P)
scratch=$(mktemp -d)
trap 'rm -rf -- "$scratch"' EXIT
source_repo="$scratch/source.git"
restored="$scratch/restored.git"
bundle="$out/avofis-platform.bundle"
refs() {
  git -C "$1" for-each-ref --format='%(objectname) %(refname)' refs/heads refs/tags | sort
}
remote_refs() {
  git ls-remote --refs --heads --tags "$source_url" | awk '{print $1 " " $2}' | sort
}
remote_refs > "$out/remote-refs-before.txt"
test -s "$out/remote-refs-before.txt"
git init --bare "$source_repo"
git -C "$source_repo" fetch --no-tags "$source_url" '+refs/heads/*:refs/heads/*' '+refs/tags/*:refs/tags/*'
refs "$source_repo" > "$out/source-refs.txt"
remote_refs > "$out/remote-refs-after.txt"
# Ref movement during capture fails closed; no incomplete archive may be called verified.
diff -u "$out/remote-refs-before.txt" "$out/source-refs.txt"
diff -u "$out/source-refs.txt" "$out/remote-refs-after.txt"
git -C "$source_repo" fsck --full > "$out/source-fsck.txt" 2>&1
git -C "$source_repo" bundle create "$bundle" --branches --tags
git init --bare "$restored"
git -C "$restored" bundle verify "$bundle" > "$out/bundle-verify.txt" 2>&1
git -C "$restored" fetch --no-tags "$bundle" '+refs/heads/*:refs/heads/*' '+refs/tags/*:refs/tags/*'
if git -C "$restored" show-ref --verify --quiet refs/heads/main; then
  git -C "$restored" symbolic-ref HEAD refs/heads/main
fi
git -C "$restored" fsck --full > "$out/restored-fsck.txt" 2>&1
refs "$restored" > "$out/restored-refs.txt"
diff -u "$out/source-refs.txt" "$out/restored-refs.txt"
(
  cd "$out"
  sha256sum avofis-platform.bundle > SHA256SUMS
  sha256sum -c SHA256SUMS
)
{
  printf 'source=%s\n' "$source_url"
  printf 'backup_utc=%s\n' "$(date -u +%FT%TZ)"
  printf 'ref_count=%s\n' "$(wc -l < "$out/source-refs.txt")"
  printf 'branch_count=%s\n' "$(grep -c ' refs/heads/' "$out/source-refs.txt" || true)"
  printf 'tag_count=%s\n' "$(grep -c ' refs/tags/' "$out/source-refs.txt" || true)"
  printf 'git_version=%s\n' "$(git --version)"
  printf 'bundle_bytes=%s\n' "$(wc -c < "$bundle")"
  printf 'remote_ref_consistency=PASS\nbundle_verify=PASS\nrestore_ref_equality=PASS\nsource_fsck=PASS\nrestored_fsck=PASS\n'
} | tee "$out/restore-report.txt"
