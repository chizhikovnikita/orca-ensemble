#!/usr/bin/env bash
set -eEuo pipefail
umask 077

root=${1:?expected the prepared fixture root}
state="$root/state"
export HOME="$state/home"
export XDG_CONFIG_HOME="$HOME/.config"
export XDG_DATA_HOME="$state/data"
export XDG_CACHE_HOME="$state/cache"
export XDG_STATE_HOME="$state/xdg-state"
export XDG_RUNTIME_DIR="$state/runtime"
export ORCA_E2E_HOME_DIR="$HOME"
export ORCA_E2E_USER_DATA_DIR="$XDG_CONFIG_HOME/orca"
export ORCA_BACKGROUND_LAUNCH=1
export ORCA_STARTUP_DIAGNOSTICS=1
export LIBGL_ALWAYS_SOFTWARE=1
profile="$ORCA_E2E_USER_DATA_DIR"
log="$state/desktop.log"

startup_failure() {
  printf '%s\n' "$1" >&2
  if [[ -r "$log" ]]; then
    grep -E '^\[startup\] [a-z0-9-]+ t=[0-9]+$|error while loading shared libraries:' "$log" |
      tail -n 16 >&2 || true
  fi
}

trap 'printf "Failed acceptance assertion at line %s\n" "$LINENO" >&2' ERR
test "$(id -u)" -ne 0
test "$(ip -o link show | wc -l)" -eq 1
ip -o link show lo >/dev/null
test -z "$(ip route show)"
test -z "${SSH_AUTH_SOCK:-}${GITHUB_TOKEN:-}${GH_TOKEN:-}${ACTIONS_RUNTIME_TOKEN:-}"
mkdir -p "$profile" "$XDG_DATA_HOME" "$XDG_CACHE_HOME" "$XDG_STATE_HOME" "$XDG_RUNTIME_DIR"

plugins="$profile/acceptance-plugins"
versions=(
  orca-ensemble
  orca-orchestra
  orca-usage-insights
  orca-plugin-agent-profiles
  orca-plugin-agent-progress-sp
)
keys=(local.ensemble local.orchestra local.usage-insights local.agent-profiles local.agent-progress-sp)
panels=(dashboard orchestra insights agents progress)
for name in "${versions[@]}" superpowers; do
  mkdir -p "$plugins/$name"
  tar -xf "$root/$name.tar" -C "$plugins/$name"
done
ensemble="$plugins/orca-ensemble"
orchestra="$plugins/orca-orchestra"
usage="$plugins/orca-usage-insights"
profiles="$plugins/orca-plugin-agent-profiles"
progress="$plugins/orca-plugin-agent-progress-sp"

repo="$HOME/orca-acceptance"
git init --quiet "$repo"
day=$(date -u +%F)
plan="docs/superpowers/plans/$day-orca-acceptance.md"
mkdir -p "$repo/docs/superpowers/plans" "$repo/.superpowers/sdd/orca-acceptance"
grep -q 'progress\.md' "$plugins/superpowers/skills/subagent-driven-development/SKILL.md"
printf '# Orca acceptance plan\n\n### Task 1: Verify report\n\n### Task 2: Verify continuity\n' >"$repo/$plan"
printf '# SDD ledger — plan: %s\n\nTask 1: complete (review clean)\n' "$plan" \
  >"$repo/.superpowers/sdd/orca-acceptance/progress.md"
git -C "$repo" add .
git -C "$repo" -c user.name='Orca acceptance' -c user.email=acceptance@example.invalid \
  commit --quiet -m 'Create synthetic acceptance fixture'

pi_dir="$HOME/.pi/agent/sessions/--orca-acceptance--"
mkdir -p "$pi_dir"
node --input-type=module - "$pi_dir/acceptance.jsonl" "$repo" <<'NODE'
import { writeFileSync } from 'node:fs'
const [file, cwd] = process.argv.slice(2)
const now = new Date()
writeFileSync(file, [
  { type: 'session', version: 3, id: 'pi-acceptance', timestamp: now.toISOString(), cwd },
  { type: 'message', id: 'message-1', timestamp: now.toISOString(), message: {
    role: 'assistant', model: 'synthetic-model', timestamp: now.getTime(),
    usage: { input: 17, output: 5, cacheRead: 0, cacheWrite: 0 }
  } }
].map((line) => JSON.stringify(line)).join('\n') + '\n')
NODE

mkdir -p "$HOME/bin"
cat >"$HOME/bin/claude" <<'STUB'
#!/bin/bash
set -euo pipefail
case "${1:-}" in
  --version|-v) printf '2.1.30 (Claude Code)\n'; exit 0 ;;
  --help|auth) exit 0 ;;
esac
printf '%s\n' "$@" >"$HOME/claude-fixture-args"
printf '%s\n' "${ANTHROPIC_BASE_URL:-}" >"$HOME/claude-fixture-route"
command -v agent-team >"$HOME/claude-fixture-team" || :
printf 'ready\n' >"$HOME/claude-fixture-ready"
while IFS= read -r line; do :; done
STUB
chmod 700 "$HOME/bin/claude"
export PATH="$HOME/bin:$PATH"

# These are the packaged startup flags and profile variables in Orca's own v1.4.315 Xvfb check.
setsid --wait dbus-run-session -- xvfb-run -a "$root/orca-linux.AppImage" \
  --appimage-extract-and-run --no-sandbox --password-store=basic --use-mock-keychain \
  "--user-data-dir=$profile" >"$log" 2>&1 &
desktop_pid=$!
bundled_cli=''
ready=false
deadline=$((SECONDS + 90))
while (( SECONDS < deadline )); do
  if ! kill -0 "$desktop_pid" 2>/dev/null; then
    startup_failure 'Packaged Orca exited before runtime readiness.'
    exit 1
  fi
  if [[ -x "$profile/linux-orca-cli-shim/orca" && -r "$profile/orca-runtime.json" ]]; then
    bundled_cli=$(sed -n "s/^launcher='\([^']*\)'$/\1/p" "$profile/linux-orca-cli-shim/orca")
    if [[ "$bundled_cli" == */resources/bin/orca-ide && -x "$bundled_cli" ]] &&
      runtime_id=$(jq -er '.runtimeId | select(type == "string" and length > 0)' "$profile/orca-runtime.json") &&
      ORCA_USER_DATA_PATH="$profile" timeout 4s "$bundled_cli" status --json >"$state/status.json" 2>/dev/null &&
      jq -e --arg id "$runtime_id" \
        '.ok and .result.runtime.reachable and .result.runtime.runtimeId == $id' "$state/status.json" >/dev/null; then
      ready=true
      break
    fi
  fi
  sleep 0.4
done
if [[ "$ready" != true ]]; then
  startup_failure 'Packaged Orca did not report the expected runtime in the isolated profile.'
  exit 1
fi

cli() {
  ORCA_USER_DATA_PATH="$profile" timeout --kill-after=3s 65s "$bundled_cli" "$@" --json
}
request() {
  cli plugin dev request "$@"
}
test "$(ORCA_USER_DATA_PATH="$profile" "$bundled_cli" --version)" = 1.4.315
printf 'Packaged Orca 1.4.315 is reachable in the offline test profile.\n'

cli repo add --path "$repo" | jq -e '.ok' >/dev/null
cli worktree activate --worktree "path:$repo" | jq -e '.ok' >/dev/null

wait_for_fixture() {
  local deadline=$((SECONDS + 12))
  while [[ ! -s "$HOME/claude-fixture-ready" ]] && (( SECONDS < deadline )); do sleep 0.3; done
  test -s "$HOME/claude-fixture-ready"
}
permission_args() {
  awk '
    previous == "--permission-mode" { print previous, $0 }
    /^--permission-mode=/ || /^--(allow-)?dangerously-skip-permissions$/ { print }
    { previous = $0 }
  ' "$1"
}
cli agent launch --agent claude --surface terminal --worktree "path:$repo" | jq -e '.ok' >/dev/null
wait_for_fixture
permission_args "$HOME/claude-fixture-args" >"$state/control-permissions"
mv "$HOME/claude-fixture-args" "$state/control-args"
mv "$HOME/claude-fixture-ready" "$state/control-ready"
printf 'Recorded the permission flags of a native launch in the same Orca profile.\n'

cli plugin system on | jq -e '.ok' >/dev/null
for i in "${!versions[@]}"; do
  folder="$plugins/${versions[$i]}"
  key="${keys[$i]}"
  cli plugin validate "$folder" | jq -e '.ok' >/dev/null
  if cli plugin dev load "$folder" >"$state/approval.json"; then
    jq -e --arg key "$key" '.ok and .result.pluginKey == $key' "$state/approval.json" >/dev/null
  else
    rc=$?
    test "$rc" -eq 3
    fingerprint=$(jq -er --arg key "$key" '
      select(.ok == false and .error.code == "approval_required")
      | .error.data | select(.pluginKey == $key)
      | .approvalFingerprint | select(type == "string" and length > 0)
    ' "$state/approval.json")
    cli plugin dev load "$folder" --approve "$fingerprint" |
      jq -e --arg key "$key" '.ok and .result.pluginKey == $key' >/dev/null
  fi
  printf 'Validated and loaded reviewed revision of %s.\n' "$key"
done

request "$usage" usage.refresh --data '{"range":"7d","providers":["pi"]}' |
  jq -e '.ok and .result.result.totals.input == 17 and
    .result.result.totals.output == 5 and .result.result.totals.sessions == 1' >/dev/null
printf 'Usage Insights collected exact Pi token totals through the desktop worker.\n'

for i in "${!versions[@]}"; do
  response="$state/${keys[$i]}-shot.json"
  if ! cli plugin shot "${keys[$i]}" --panel "${panels[$i]}" --out "$state/${keys[$i]}.png" >"$response" ||
    ! jq -e '.ok and .result.settled and ((.result.errors // []) | length == 0)' "$response" >/dev/null; then
    jq '{ok,error,settled:.result.settled}' "$response" >&2
    exit 1
  fi
  printf 'Rendered %s in the packaged desktop.\n' "${keys[$i]}"
done

workspace_id=$(request "$ensemble" api.state --data '{"locale":"en"}' |
  jq -er --arg repo "$repo" 'select(.ok and .result.result.focused.path == $repo)
    | .result.result.focused.workspaceId | select(type == "string" and length > 0)')
request "$ensemble" api.languageSettings --data '{}' |
  jq -e '.ok and .result.result.interfaceLanguage == "ru"' >/dev/null
request "$ensemble" api.setInterfaceLanguage --data '{"value":"en"}' |
  jq -e '.ok and .result.result.interfaceLanguage == "en"' >/dev/null
cli plugin restart local.ensemble | jq -e '.ok' >/dev/null
request "$ensemble" api.languageSettings --data '{}' |
  jq -e '.ok and .result.result.interfaceLanguage == "en"' >/dev/null

request "$profiles" locale.set --data '{}' |
  jq -e '.ok and .result.result.locale == "ru" and .result.result.interfaceLanguage == null' >/dev/null
request "$profiles" interfaceLanguage.set --data '{"interfaceLanguage":"en"}' |
  jq -e '.ok and .result.result.interfaceLanguage == "en"' >/dev/null
cli plugin restart local.agent-profiles | jq -e '.ok' >/dev/null
request "$profiles" locale.set --data '{}' |
  jq -e '.ok and .result.result.interfaceLanguage == "en"' >/dev/null
request "$profiles" store.get --data '{}' |
  jq -e '.ok and .result.result.version == 2' >/dev/null
printf 'Ensemble and Agent Profiles persist their language in the same Orca profile.\n'

fixture_route='http://127.0.0.1:49189'
fixture_model='orca-acceptance-model'
request "$profiles" provider.save --data "$(jq -nc --arg baseUrl "$fixture_route" '
  {provider:{id:"fixture-route",name:"Loopback fixture",baseUrl:$baseUrl,token:"ollama",extraEnv:{}}}
')" | jq -e '.ok and .result.result.ok' >/dev/null
request "$profiles" profile.save --data "$(jq -nc --arg model "$fixture_model" '
  {profile:{id:"fixture-profile",agentId:"claude",name:"Acceptance profile",avatar:null,
    model:$model,effort:null,providerId:"fixture-route",extraArgs:[]}}
')" | jq -e '.ok and .result.result.ok' >/dev/null
request "$profiles" profile.launch --panel agents --data '{"profileId":"fixture-profile"}' |
  jq -e '.ok and .result.result.ok == false and .result.result.reason.key == "providerConfirmationRequired"' >/dev/null
test ! -e "$HOME/claude-fixture-args"
confirmation=$(jq -nc --arg baseUrl "$fixture_route" --arg workspaceId "$workspace_id" '
  {profileId:"fixture-profile",
    confirmation:{providerId:"fixture-route",name:"Loopback fixture",baseUrl:$baseUrl,workspaceId:$workspaceId}}
')
request "$profiles" profile.launch --panel agents --data "$confirmation" |
  jq -e '.ok and .result.result.ok' >/dev/null
wait_for_fixture
test "$(cat "$HOME/claude-fixture-route")" = "$fixture_route"
test "$(basename "$(cat "$HOME/claude-fixture-team")")" = agent-team
profile_status=0
if ! awk -v model="$fixture_model" '
  previous == "--model" { count++; matched = ($0 == model) }
  /^--model=/ { count++; matched = (substr($0, 9) == model) }
  { previous = $0 }
  END {
    if (count != 1 || !matched) {
      print "Expected one model selection, found " count + 0 ", matched: " matched + 0 > "/dev/stderr"
      exit 1
    }
  }
' "$HOME/claude-fixture-args"; then profile_status=1; fi
permission_args "$HOME/claude-fixture-args" >"$state/profile-permissions"
if ! diff -u "$state/control-permissions" "$state/profile-permissions"; then profile_status=1; fi
if (( profile_status == 0 )); then
  printf 'The confirmed Profile launch used the requested model and loopback route, preserved Orca permissions, and included the Ensemble shim.\n'
fi

request "$progress" progress.getInterfaceLanguage --data '{}' |
  jq -e '.ok and .result.result.language == "ru"' >/dev/null
request "$progress" progress.setInterfaceLanguage --data '{"language":"en"}' |
  jq -e '.ok and .result.result.saved == true' >/dev/null
cli plugin restart local.agent-progress-sp | jq -e '.ok' >/dev/null
request "$progress" progress.getInterfaceLanguage --data '{}' |
  jq -e '.ok and .result.result.language == "en"' >/dev/null
request "$progress" progress.snapshot --data '{}' |
  jq -e '.ok and .result.result.anySuperpowers and
    any(.result.result.live[].workstreams[]; .tasksDone == 1 and .tasksTotal == 2)' >/dev/null
printf 'Agent Progress read a synthetic Superpowers-format ledger and persisted English.\n'

lead=$(cli terminal create --worktree "path:$repo" --title 'Acceptance coordinator' |
  jq -er '.result.terminal.handle')
member=$(cli terminal create --worktree "path:$repo" --title 'Acceptance recipient' |
  jq -er '.result.terminal.handle')
run=$(cli orchestration run-create --objective 'Acceptance run' --from "$lead" --full |
  jq -er '.result.run.id')
task=$(cli orchestration task-create --spec 'Report the synthetic fixture as complete.' \
  --task-title 'Acceptance lifecycle' --from "$lead" --run "$run" --full |
  jq -er '.result.task.id')
cli orchestration dispatch --task "$task" --to "$member" --from "$lead" --run "$run" --full |
  jq -e '.ok' >/dev/null
task_query=$(jq -nc --arg runId "$run" \
  '{method:"orchestration.taskList", params:{run:$runId}}')
orchestra_status=0
response="$state/orchestra-task-list.json"
if request "$orchestra" orchestra.call --data "$task_query" >"$response" &&
  jq -e --arg task "$task" --arg run "$run" '.ok and .result.result.ok and
    any(.result.result.result.tasks[]; .id == $task and .run_id == $run and
      .task_title == "Acceptance lifecycle" and .status == "dispatched" and (.dispatch_id | type == "string"))' "$response" >/dev/null; then
  printf 'Orchestra read the same native Orca Run/Task after a real terminal dispatch.\n'
else
  orchestra_status=1
  jq --arg task "$task" '{ok,error,rpcError:.result.result.error,
    task:[.result.result.result.tasks[]? | select(.id == $task) | {id,run_id,task_title,status,dispatch_id}]}' "$response" >&2
fi

printf 'Finished scripted desktop checks. Real provider traffic, HTML visual language, SSH and swarm handoffs require separate coverage.\n'

sdk_status=$((profile_status | orchestra_status))
for folder in "$profiles" "$progress"; do
  name=$(basename "$folder")
  if cli plugin types "$folder" >"$state/$name-sdk-types.json" &&
    node "$root/typescript/bin/tsc" --noEmit -p "$folder/tsconfig.json"; then
    printf 'TypeScript passed against the packaged Orca SDK for %s.\n' "$name"
  else
    sdk_status=1
    printf 'TypeScript failed for %s.\n' "$name" >&2
  fi
  if cli plugin test "$folder" >"$state/$name-sdk-tests.json"; then
    printf 'Orca SDK tests passed for %s.\n' "$name"
  else
    sdk_status=1
    printf 'Orca SDK tests failed for %s.\n' "$name" >&2
  fi
  if cli plugin check "$folder" >"$state/$name-sdk-check.json"; then
    printf 'Orca SDK component check passed for %s.\n' "$name"
  else
    sdk_status=1
    jq '{ok,error}' "$state/$name-sdk-check.json" >&2
  fi
done
exit "$sdk_status"
