#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
work=$(mktemp -d "${TMPDIR:-$HOME/.cache}/french-practice-check.XXXXXXXX")
project="frenchpractice-check-$(basename -- "$work" | cut -d. -f2 | tr '[:upper:]' '[:lower:]')"
export FRENCH_PRACTICE_CONFIG="$work/runtime.env"
export FRENCH_PRACTICE_ENVIRONMENT=test
export FRENCH_PRACTICE_UID="$(id -u)" FRENCH_PRACTICE_GID="$(id -g)"
export FRENCH_PRACTICE_HOST_PORT="$(node -e 'const s=require("node:net").createServer();s.listen(0,"127.0.0.1",()=>{console.log(s.address().port);s.close()})')"
check_url="http://127.0.0.1:$FRENCH_PRACTICE_HOST_PORT"
compose=(docker compose -p "$project" -f compose.yaml -f tests/compose.mongo.yaml)
cleanup(){
  "${compose[@]}" down --volumes >/dev/null 2>&1 || printf 'Cleanup needed for test project %s\n' "$project" >&2
  rm -f -- "$FRENCH_PRACTICE_CONFIG"
  rmdir -- "$work"
}
trap cleanup EXIT
export SMOKE_APP_PASSWORD='synthetic-test-only-value' SMOKE_APP_URL="$check_url"
hash=$(printf '%s\n' "$SMOKE_APP_PASSWORD" | npm run --silent password:hash)
printf 'MONGODB_URI=mongodb://mongo:27017/french_practice_test_compose\nMONGODB_DB=french_practice_test_compose\nAPP_USERNAME=smoke\nAPP_PASSWORD_HASH=%s\nAPP_ORIGIN=%s\n' "$hash" "$check_url" > "$FRENCH_PRACTICE_CONFIG"
unset hash
"${compose[@]}" config --quiet
"${compose[@]}" up --detach --build --wait --wait-timeout 75
for pack in starter-drills.fr.json starter-blank.fr.json starter-conjugation.fr.json; do
  "${compose[@]}" exec -T app node --env-file=/run/french-practice/runtime.env src/manage.ts import "content/$pack"
done
published=$("${compose[@]}" port app 4181)
test "$published" = "127.0.0.1:$FRENCH_PRACTICE_HOST_PORT"
node --input-type=module - <<'JS'
import assert from 'node:assert/strict';
const origin=process.env.SMOKE_APP_URL;
assert.deepEqual(await (await fetch(origin+'/healthz')).json(),{ok:true});
assert.equal((await fetch(origin+'/api/queue')).status,401);
const home=await fetch(origin);
assert.equal(home.status,200); assert.match(await home.text(),/Atelier de français/);
const login=await fetch(origin+'/api/login',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify({username:'smoke',password:process.env.SMOKE_APP_PASSWORD})});
assert.equal(login.status,200);
const cookie=login.headers.getSetCookie()[0].split(';')[0];
const mixed=await (await fetch(origin+'/api/queue',{headers:{cookie}})).json();
assert.equal(new Set(mixed.items.map(item=>item.type)).size,3);
for(const type of ['spot-and-correct','fill-blank','conjugation']){
  const response=await fetch(origin+'/api/queue?type='+type,{headers:{cookie}});
  assert.equal(response.status,200);
  const {items}=await response.json();assert.equal(items.length,6);assert(items.every(item=>item.type===type));
}
console.log('Compose verified: loopback health, authentication, and all three filtered queues.');
JS
mongo_addr=$("${compose[@]}" port mongo 27017)
export TEST_MONGODB_URI="mongodb://$mongo_addr"
npm run test:integration
npm run test:e2e
