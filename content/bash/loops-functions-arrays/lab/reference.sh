as learner mkdir -p "$HOME_L/bin"
as learner tee "$HOME_L/bin/check-readings" >/dev/null <<'SCRIPT'
#!/bin/bash
header=time,wind_kn,gust_kn
header+=,dir_deg,temp_c
header+=,pressure_hpa
header+=,wave_m,flag
inspect() {
  local file=$1
  if [[ ! -s $file ]]; then
    echo empty
    return 1
  fi
  awk -F, -v h="$header" '
NR==1 {
 if ($0!=h) {
   print "no header"
   exit 1
 }
 next
}
NF!=8 {
 print "wrong number of fields"
 exit 1
}
$1<last {
 print "out of order"
 exit 1
}
{last=$1}
  ' < "$file"
}
declare -A count
status=0
for f in "$@"; do
  if reason=$(inspect "$f")
  then
    printf 'ok %s\n' "$f"
  else
    printf 'bad %s: %s\n' \
      "$f" "$reason"
    ((count[$reason]++))
    status=1
  fi
done
for r in "${!count[@]}"; do
  printf '%s: %d\n' "$r" \
    "${count[$r]}"
done
exit "$status"
SCRIPT
as learner chmod u+x "$HOME_L/bin/check-readings"
