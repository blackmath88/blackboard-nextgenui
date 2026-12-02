#!/bin/bash
# Host and Origin checks (DNS rebinding, cross-site POSTs). No model needed: every refused request is refused before
# any route runs, and the allowed ones used here (/state, /command /help) do not call a model.
# Own port 4930 and pilot dir .pilot-verify-sec (removed afterwards).
set -u
cd "$(dirname "$0")/.."
PORT=4930; DIR=.pilot-verify-sec; T=$(mktemp -d); FAILS=0
cleanup() { kill "$SERVER" 2>/dev/null; wait 2>/dev/null; rm -rf "$T" "$DIR"; }
trap cleanup EXIT
node -e 'const c=require("./pilot.config.json");c.port=Number(process.argv[2]);require("fs").writeFileSync(process.argv[1],JSON.stringify(c))' "$T/conf.json" "$PORT"
PILOT_HOME= PILOT_DIR=$DIR PILOT_CONFIG="$T/conf.json" node server.js > "$T/server.log" 2>&1 & SERVER=$!
for _ in $(seq 1 50); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/state" 2>/dev/null && break; sleep 0.1; done

check() {   # name, expected status, curl args...
  local name=$1 want=$2; shift 2
  local got; got=$(curl -s -o /dev/null -w '%{http_code}' "$@")
  if [ "$got" = "$want" ]; then echo "ok   $name ($got)"; else echo "FAIL $name: expected $want, got $got"; FAILS=$((FAILS+1)); fi
}
U="http://127.0.0.1:$PORT"
J=(-H 'content-type: application/json')
# DNS rebinding: a foreign hostname that resolves to 127.0.0.1
check "rebinding GET /state"          421 -H "Host: rebind.attacker.example:$PORT" "$U/state"
check "rebinding GET /events"         421 -m 2 -H "Host: rebind.attacker.example:$PORT" "$U/events"
check "rebinding HEAD /"              421 -I -H "Host: rebind.attacker.example:$PORT" "$U/"
check "rebinding GET /app.js"         421 -H "Host: rebind.attacker.example:$PORT" "$U/app.js"
check "wrong port in Host"            421 -H "Host: 127.0.0.1:1" "$U/state"
# cross-site POSTs (a simple text/plain POST needs no CORS preflight)
check "cross-site POST /chat"         403 -X POST -H 'Origin: https://evil.example' -H 'content-type: text/plain' --data '{"text":"hi"}' "$U/chat"
check "opaque-origin POST /command"   403 -X POST -H 'Origin: null' "${J[@]}" --data '{"text":"/help"}' "$U/command"
check "cross-site POST /answer"       403 -X POST -H 'Origin: http://localhost:1' "${J[@]}" --data '{}' "$U/answer"
# unchanged: own Host names, own Origin, no Origin
check "GET /state (127.0.0.1)"        200 "$U/state"
check "GET /state (localhost)"        200 -H "Host: localhost:$PORT" "$U/state"
check "GET / (page)"                  200 "$U/"
check "own-origin POST /command"      200 -X POST -H "Origin: http://127.0.0.1:$PORT" "${J[@]}" --data '{"text":"/help"}' "$U/command"
check "localhost-origin POST /command" 200 -X POST -H "Host: localhost:$PORT" -H "Origin: http://localhost:$PORT" "${J[@]}" --data '{"text":"/help"}' "$U/command"
check "no-origin POST /command"       200 -X POST "${J[@]}" --data '{"text":"/help"}' "$U/command"
[ -f "$DIR/transcript.jsonl" ] && grep -q '"text":"hi"' "$DIR/transcript.jsonl" && { echo "FAIL the refused cross-site chat turn was written"; FAILS=$((FAILS+1)); }
[ $FAILS -eq 0 ] && echo "ALL SECURITY CHECKS PASSED" || { echo "$FAILS security check(s) failed"; cat "$T/server.log"; }
exit $(( FAILS > 0 ))
