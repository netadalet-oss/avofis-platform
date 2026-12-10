# L6 APK artifact recovery checkpoint — 2026-12-10

Previous successful build: https://github.com/netadalet-oss/avofis-platform/actions/runs/41296474838
Source HEAD: 76a1dfefe67ab6bbbd5ba7c592b4ee6c23c1b0aa
Old artifacts no longer listed by the Actions API. Historical hashes were read from actual job logs, not rehashed from unavailable binaries:
- unsigned release: f850499ed02de340d0581b3a9c05d492f30080e5d04f0403454892ea9842cc27
- temporary debug-signed package: e3184ecfd74f8576a27473a5a6708ef423e652ba23e15175a19fb26c1b029bf2

Recovery change: workflow only, plus this evidence note. Existing Android application and tests unchanged. Pin Actions to the exact dependency commits observed in the previous successful logs. Disable checkout credential persistence. Retain newly generated inspection artifacts for 30 days (subject to repository retention policy); add source commit and run provenance alongside SHA-256 records. Trigger build on the existing Android work branch. No release key, production signing, app store upload, real customer data or A6 device acceptance. New artifact hashes may differ from historical builds; this is a rebuild, not recovery of byte-identical old binaries. Confirm actual workflow and artifact results separately.
