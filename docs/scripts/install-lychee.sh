#!/bin/bash
set -euo pipefail

cd -- "$RUNNER_TEMP"
archive=lychee-x86_64-unknown-linux-gnu.tar.gz
gh release download lychee-v0.24.2 --repo lycheeverse/lychee --pattern "$archive"
printf '%s  %s\n' 1f4e0ef7f6554a6ed33dd7ac144fb2e1bbed98598e7af973042fc5cd43951c9a "$archive" | sha256sum --check
mkdir lychee-bin
tar -xzf "$archive" -C lychee-bin --strip-components=1 "${archive%.tar.gz}/lychee"
echo "$RUNNER_TEMP/lychee-bin" >> "$GITHUB_PATH"
