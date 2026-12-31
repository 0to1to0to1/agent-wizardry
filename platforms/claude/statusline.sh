#!/usr/bin/env bash
input=$(cat)

model=$(echo "$input" | jq -r '.model.display_name // .model.id // "?"')
in_tokens=$(echo "$input" | jq -r '.context_window.total_input_tokens // 0')
out_tokens=$(echo "$input" | jq -r '.context_window.total_output_tokens // 0')
window_size=$(echo "$input" | jq -r '.context_window.context_window_size // 0')
used_pct=$(echo "$input" | jq -r 'if .context_window.used_percentage == null then 0 else .context_window.used_percentage end')
agent=$(echo "$input" | jq -r '.agent.name // "-"')

printf "%-10s | in:%6d out:%6d / %-7d (%5.1f%%) | agent:%-10s" \
  "$model" "$in_tokens" "$out_tokens" "$window_size" "$used_pct" "$agent"

model_id=$(echo "$input" | jq -r '.model.id // ""')
case "$model_id" in
  *opus* | *fable*) good_limit=200000 ;;
  *sonnet*) good_limit=150000 ;;
  *) good_limit=100000 ;;
esac
max_limit=$((good_limit * 2))
close_pct=80
stop_before_compaction_pct=90
close_to_good=$((good_limit * close_pct / 100))
close_to_max=$((max_limit * close_pct / 100))
compaction_pct=${used_pct%.*}

yellow='\033[33m'
magenta='\033[35m'
red='\033[31m'

show_advice() {
  printf "\n%b%s\033[0m" "$1" "$2"
}

if ((in_tokens >= max_limit || compaction_pct >= stop_before_compaction_pct)); then
  show_advice "$red" "start a new session now"
elif ((in_tokens >= close_to_max || compaction_pct >= close_pct)); then
  show_advice "$magenta" "quality may drop: do not start new work"
elif ((in_tokens >= good_limit)); then
  show_advice "$yellow" "good place to stop: save the state, new session"
elif ((in_tokens >= close_to_good)); then
  show_advice "$yellow" "finish this part soon"
fi
