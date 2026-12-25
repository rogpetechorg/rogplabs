#!/bin/sh
# Run through `rogp-gate heavy` on the Dokploy host (docs/medicao.md). The email lands in stage Mailpit.
set -eu

revision=${1:?Pass the tested hexadecimal Git revision}
stage_env=${2:?Pass the owner-only Listmonk stage environment file}
case "$revision" in *[!0-9a-f]*|'') echo 'Invalid revision' >&2; exit 1;; esac
[ "${#revision}" -ge 7 ] && [ "${#revision}" -le 40 ] || exit 1
[ "$(stat -c '%u:%a' "$stage_env")" = "$(id -u):600" ] || {
  echo 'The stage environment file must be owned by the operator and have mode 0600.' >&2
  exit 1
}

awk '
  /^[[:space:]]*($|#)/ { next }
  {
    pos = index($0, "=")
    if (!pos) { bad = 1; next }
    key = substr($0, 1, pos - 1)
    value = substr($0, pos + 1)
    if (++seen[key] != 1) bad = 1
    if (key == "PUBLIC_ORIGIN") {
      if (value !~ /^https:\/\/[a-z0-9][a-z0-9.-]+$/ || value == "https://rogplabs.rogpe.tech") bad = 1
    } else if (key == "NEWSLETTER_BASE_URL") {
      if (value != "https://stage.listmonk.rogpe.tech") bad = 1
    } else if (key == "NEWSLETTER_LIST_UUID") {
      if (value != "cad0f6ec-12eb-42d8-af6e-03eb96270a27") bad = 1
    } else if (key == "LISTMONK_LABS_STAGE_OPTIN_CREDENTIALS") {
      if (value !~ /^[^:[:space:]]+:[^[:space:]]+$/) bad = 1
    } else if (key == "LABS_MAILPIT_ADDRESS") {
      if (value !~ /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+[.](test|invalid)$/) bad = 1
    } else bad = 1
  }
  END {
    if (bad || !seen["PUBLIC_ORIGIN"] || !seen["NEWSLETTER_BASE_URL"] || !seen["NEWSLETTER_LIST_UUID"] ||
        !seen["LISTMONK_LABS_STAGE_OPTIN_CREDENTIALS"] || !seen["LABS_MAILPIT_ADDRESS"]) exit 1
  }
' "$stage_env" || {
  echo 'Unexpected entries or invalid values in the stage environment file.' >&2
  exit 1
}

image="rogplabs-release:$revision"
image_id=$(docker image inspect "$image" --format '{{.Id}}')
scratch=$(mktemp -d "${TMPDIR:-/tmp}/rogplabs-newsletter.XXXXXXXX")
name=$(basename "$scratch")
volume="${name}-data"
container_id=
volume_created=
cleanup() {
  if [ -n "$container_id" ]; then
    docker container rm --force "$container_id" >/dev/null || true
  fi
  if [ -n "$volume_created" ]; then
    docker volume rm "$volume" >/dev/null || true
  fi
  rmdir "$scratch"
}
trap cleanup 0
trap 'exit 130' INT
trap 'exit 143' TERM
if docker volume inspect "$volume" >/dev/null 2>&1; then
  echo 'The isolated acceptance volume already exists.' >&2
  exit 1
fi

docker volume create --label "rogplabs.acceptance=$name" "$volume" >/dev/null
volume_created=yes
container_id=$(docker container create --name "$name"   --network dokploy-network --label traefik.enable=false --read-only   --cap-drop ALL --pids-limit 64 --memory 256m --cpus .5   --env-file "$stage_env" --mount "type=volume,source=$volume,target=/app/data" "$image_id")
docker container start "$container_id" >/dev/null

docker exec -i "$container_id" node --input-type=module - <<'JS'
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';

const base = 'http://127.0.0.1:' + process.env.PORT;
let health;
for (let attempt = 0; attempt < 30; attempt++) {
  health = await fetch(base + '/healthz', { signal: AbortSignal.timeout(1000) }).catch(() => null);
  if (health?.ok) break;
  await setTimeout(1000);
}
assert.equal(health?.status, 200);
assert.deepEqual(await health.json(), { status: 'ok', brand: 'rogpLabs', crm: false, gateway: false });

const key = randomUUID();
const options = {
  method: 'POST',
  headers: { origin: process.env.PUBLIC_ORIGIN, 'content-type': 'application/json', 'x-idempotency-key': key },
  body: JSON.stringify({ email: process.env.LABS_MAILPIT_ADDRESS, emailConsent: true }),
};
async function submit() {
  const response = await fetch(base + '/api/newsletter/subscribe', { ...options, signal: AbortSignal.timeout(30000) });
  assert.equal(response.status, 202);
  return response.json();
}
const receipt = await submit();
assert.match(receipt.reference, /^LABS-N-[A-F0-9]{8}$/);
assert.equal(receipt.status, 'confirmation_required');
assert.deepEqual(await submit(), receipt);
console.log('Stage accepted and replayed the same receipt: ' + receipt.reference);
JS
printf 'Image exercised: %s (%s)\n' "$image" "$image_id"
