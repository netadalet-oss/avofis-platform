# Git backup and isolated restoration

This workflow fetches all currently advertised public heads and tags from the existing repository. It checks that remote refs remain unchanged across capture, creates a self-contained Git bundle, then restores it into a new bare repository without using the original object database. It verifies the bundle, compares exact ref names and object IDs, runs full git fsck on source and restore, and records the bundle SHA-256. No remote write, production deployment, or database mutation is involved. If remote refs change during capture the run fails rather than declaring a complete backup.

This is a Git heads/tags and reachable object backup only, not a backup of GitHub settings, issues, PR-only refs, LFS objects, untracked files, external original source ZIPs, database, storage or credentials. Artifact retention is requested for 30 days. Download and preserve the bundle outside CI before it expires. Successful CI and artifact availability must be verified before calling the backup complete. A verified bare restore is not a full application or database restore.

Manual restore: verify SHA256SUMS, initialize a new bare repository, run git bundle verify there, fetch heads/tags from the bundle with explicit refspecs, compare against source-refs.txt, and run git fsck --full. Never restore over a live repository.
