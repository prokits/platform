# fails at: One total per reason
give "$HOME_L/bin/check-readings" 755 <<'SCRIPT'
#!/bin/bash
declare -A count
status=0
printf '%s\n' "$@" | while IFS= read -r f; do
  reason=$(awk -F, '
    NR==1 && $1!="time" {print "no header"; exit}
    NR==1 {next}
    NF!=8 {print "wrong number of fields"; exit}
    $1<last {print "out of order"; exit}
    {last=$1}
    END {if (!NR) print "empty"}
  ' < "$f")
  if [[ $reason ]]; then
    echo "bad $f: $reason"
    ((count[$reason]++))
    status=1
  else
    echo "ok $f"
  fi
  # The pipeline returns this status for the last iteration.
  ((status==0))
done
status=$?
for r in "${!count[@]}"; do echo "$r: ${count[$r]}"; done
exit "$status"
SCRIPT
