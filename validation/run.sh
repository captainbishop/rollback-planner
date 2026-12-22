#!/usr/bin/env bash
set -euo pipefail

if [[ $# -lt 1 || $# -gt 2 || ! $1 =~ ^[A-Z][A-Z0-9_]{0,20}-[1-9][0-9]*$ || ! ${2:-both} =~ ^(both|consumer|provider)$ ]]; then
    printf 'Usage: bash validation/run.sh JIRA-123 [both|consumer|provider]\n' >&2
    exit 1
fi
if [[ $(uname -sm) != 'Linux x86_64' ]]; then
    printf 'Run this verification on x86-64 Linux or Ubuntu on WSL.\n' >&2
    exit 1
fi
for executable in node npm ruby gem openssl curl flock sha256sum; do
    if ! command -v "$executable" >/dev/null; then
        printf 'Install %s before running the verification.\n' "$executable" >&2
        exit 1
    fi
done

cd -- "$(dirname -- "$0")"
validation_dir=$PWD
cache="$PWD/.runtime"
mkdir -p "$cache"
exec 9>"$cache/verify.lock"
flock -n 9 || { printf 'A verification is already running.\n' >&2; exit 1; }

export ROLLBACK_JIRA_ISSUE=$1
export ROLLBACK_VALIDATION_SCOPE=${2:-both}
export ROLLBACK_VALIDATION_RUNTIME
ROLLBACK_VALIDATION_RUNTIME=$(mktemp -d "$cache/run.XXXXXX")
export GEM_HOME=${ROLLBACK_VALIDATION_GEMS:-"${XDG_CACHE_HOME:-$HOME/.cache}/rollback-planner/validation-gems"}
export PACT_DO_NOT_TRACK=true

npm ci --no-audit --no-fund
if ! gem list --installed pact_broker --version 2.125.0 >/dev/null; then
    gem install pact_broker --version 2.125.0 --no-document
fi
for dependency in 'rackup:2.3.1' 'webrick:1.9.2' 'sqlite3:2.10.2' 'padrino-core:0.18.7' 'sinatra:4.2.2' 'rack-session:2.1.2'; do
    name=${dependency%:*}
    version=${dependency#*:}
    if ! gem list --installed "$name" --version "$version" >/dev/null; then
        gem install "$name" --version "$version" --no-document
    fi
done

for release in '0.37.2:fadc33f512849790b087e1cf11f9ff0eee684f5479ca3095fe340ca30e3219b8' '1.0.1:6d81be862e412af910eacfad489e3d77afbfcf4b958ea4e839b7f38c9eec4d87'; do
    version=${release%:*}
    expected=${release#*:}
    executable="$cache/opa-$version"
    if [[ ! -f $executable ]]; then
        curl -fsSL --retry 2 "https://github.com/open-policy-agent/opa/releases/download/v$version/opa_linux_amd64_static" -o "$ROLLBACK_VALIDATION_RUNTIME/opa-download"
        printf '%s  %s\n' "$expected" "$ROLLBACK_VALIDATION_RUNTIME/opa-download" | sha256sum --check --status
        mv -- "$ROLLBACK_VALIDATION_RUNTIME/opa-download" "$executable"
        chmod +x "$executable"
    fi
    printf '%s  %s\n' "$expected" "$executable" | sha256sum --check --status
    ln -s -- "$executable" "$ROLLBACK_VALIDATION_RUNTIME/opa-$version"
done

node --input-type=module <<'JS'
import { createServer } from 'node:net';

for (const port of [19181, 19182, 19186, 19188, 19191, 19192, 19294, 19443]) {
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', () => server.close(resolve));
  });
}
JS

cd -- "$ROLLBACK_VALIDATION_RUNTIME"
openssl req -x509 -newkey rsa:2048 -nodes -days 1 -subj '/CN=127.0.0.1' \
    -addext 'subjectAltName=IP:127.0.0.1' -keyout broker.key -out broker.crt > /dev/null 2>&1
ruby "$GEM_HOME/bin/rackup" --server webrick --host 127.0.0.1 --port 19294 "$validation_dir/broker.ru" > broker.log 2>&1 &
broker_pid=$!
trap 'kill "$broker_pid" 2>/dev/null || true; wait "$broker_pid" 2>/dev/null || true' EXIT

for ((attempt=0; attempt<120; attempt++)); do
    if ! kill -0 "$broker_pid" 2>/dev/null; then
        tail -30 broker.log >&2
        exit 1
    fi
    if curl -fsS --max-time 1 http://127.0.0.1:19294/diagnostic/status/heartbeat > /dev/null 2>&1; then
        NODE_EXTRA_CA_CERTS="$PWD/broker.crt" node "$validation_dir/verify-live.mjs"
        node "$validation_dir/verify-chain.mjs"
        node "$validation_dir/verify-database.mjs"
        printf 'Report and Pact Broker records: %s/evidence\n' "$PWD"
        if [[ -n ${GITHUB_OUTPUT:-} ]]; then
            printf 'evidence_dir=%s/evidence\n' "$PWD" >> "$GITHUB_OUTPUT"
        fi
        exit 0
    fi
    sleep 0.5
done
printf 'Pact Broker did not become ready.\n' >&2
tail -30 broker.log >&2
exit 1
