#!/bin/bash
set -euo pipefail

for tool in lychee jq; do
    if ! command -v "$tool" >/dev/null 2>&1; then
        printf 'Install %s before you check docs links.\n' "$tool" >&2
        exit 1
    fi
done

reports=$(mktemp -d)
trap 'rm -rf -- "$reports"' EXIT
report="$reports/links.json"

scan() {
    status=0
    lychee --no-progress --format json --accept '200..=299,403' "$@" > "$report" || status=$?
    if [[ "$status" != 0 && "$status" != 2 ]]; then
        exit "$status"
    fi
    if ! jq -e '.total > 0' "$report" >/dev/null; then
        echo "Lychee did not report any links."
        exit 1
    fi
    jq -r '
        (.error_map, .timeout_map) | to_entries[] | .key as $input |
        .value[] | [$input, .status.text, .url] | @tsv | "  \(.)"
    ' "$report"
}

scan .vitepress/dist --root-dir .vitepress/dist \
    --exclude '^file://' --exclude 'opencollective' --exclude 'llms' \
    --exclude 'node-tap.org' --exclude 'reqres.in' --exclude 'somepage'

for delay in 5 10; do
    if [[ "$status" != 2 ]] || ! jq -e '
        .errors > 0 and .timeouts == 0 and
        all(.error_map[][]; .status.code == 503)
    ' "$report" >/dev/null; then
        break
    fi
    # Bare URLs can lose trailing punctuation during extraction.
    jq -er '[.error_map[][].url] | unique[] | "<a href=\"\(. | @html)\">Retry</a>"' "$report" > "$reports/retry.html"
    echo "Retrying links that returned HTTP 503 in ${delay}s."
    sleep "$delay"
    scan "$reports/retry.html"
done

jq -r '"Link check (last attempt): \(.successful) successful, \(.errors) errors, \(.timeouts) timeouts."' "$report" |
    tee -a "${GITHUB_STEP_SUMMARY:-/dev/null}"
exit "$status"
