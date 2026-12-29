UNIT=station-year.service

# The memory of map-cache in MB, from the newest report of the kernel. The table in it counts pages of 4 kB.
answer_rss() {
  local pages
  pages=$(dmesg | awk '$NF == "map-cache" && /\[ *[0-9]+\] *[0-9]+ +[0-9]+ +[0-9]+/ { sub(/^\[[^]]*\] *\[[^]]*\] */, ""); pages = $4 } END { print pages }')
  echo $((${pages:-14080} * 4 / 1024))
}

limit_of() { systemctl show -p "$1" --value $UNIT; }

check_limit() {
  local max swap api said
  stage "The job has a memory limit"
  max=$(limit_of MemoryMax)
  [[ $max =~ ^[0-9]+$ ]] || fail "The service \`station-year\` does not have a limit for its memory yet. The setting is called \`MemoryMax=\`, and it belongs into the section \`[Service]\`."
  ((max <= 128 * 1024 * 1024)) || fail "The limit of \`station-year\` is $((max / 1024 / 1024)) MB. This is so much that the other services on gull would have too little. For this job, 60 MB are enough."
  ((max >= 16 * 1024 * 1024)) || fail "The limit of \`station-year\` is only $((max / 1024 / 1024)) MB. The job would not have enough memory for its normal work. For this job, 60 MB are enough."
  stage "The job cannot fill the swap file"
  swap=$(limit_of MemorySwapMax)
  [[ $swap == 0 ]] || fail "When \`station-year\` reaches its limit, it can continue in the swap file. This fills the swap file and makes the whole computer slow. The setting \`MemorySwapMax=0\` prevents this."
  stage "When the job needs too much memory, only the job is ended"
  # The faulty job in a service of its own, with the limits that the learner has set.
  api=$(systemctl show -p MainPID --value station-api)
  said=$(systemd-run --wait --collect -p User=station -p MemoryMax="$max" -p MemorySwapMax="$swap" /var/lib/course/station-year 2>&1)
  [[ $said == *oom-kill* ]] || fail "The check started the job with these limits, but the kernel did not end it because of its memory. This is what systemd said: ${said//$'\n'/ }"
  [[ $(systemctl show -p MainPID --value station-api) == "$api" && $(http_code http://127.0.0.1:8080/latest) == 200 ]] || fail "The job was ended, but \`station-api\` does not answer any more. Look at it with \`systemctl status station-api\`."
}

check_job() {
  local max cursor lines said average maximum count wanted peak
  stage "The job still has its limit"
  max=$(limit_of MemoryMax)
  [[ $max =~ ^[0-9]+$ ]] && ((max <= 128 * 1024 * 1024)) || fail "The service \`station-year\` does not have a suitable limit for its memory any more. Keep \`MemoryMax=60M\`, and repair the script instead."
  stage "The job ends without an error"
  cursor=$(journalctl -n 1 --show-cursor -o cat --no-pager | sed -n 's/^-- cursor: //p')
  systemctl start $UNIT 2> /dev/null
  [[ $(limit_of Result) == success ]] || fail "The service \`station-year\` still fails with the result \`$(limit_of Result)\`. Look at its messages with \`journalctl -u station-year -n 5\`."
  stage "The numbers are right"
  lines=$(journalctl -u $UNIT --after-cursor="$cursor" -o cat --no-pager)
  said=$(grep average <<< "$lines" | tail -n 1)
  wanted=$(cat "$READINGS"/2027-*.csv | awk -F, '$8 == "ok" { n++; sum += $2; if ($2 > max) max = $2 } END { printf "%.1f %.1f %d", sum / n, max, n }')
  read -r average maximum count <<< "$wanted"
  [[ $said =~ average\ ([0-9.]+).*maximum\ ([0-9.]+) ]] || fail "The job did not print the line with the average and the maximum. This is the last thing that it printed: \`$(journalctl -u $UNIT -n 1 -o cat --no-pager)\`"
  [[ ${BASH_REMATCH[1]} == "$average" && ${BASH_REMATCH[2]} == "$maximum" ]] || fail "The job prints \`$said\`, but the average is $average and the maximum is $maximum."
  # A new reading may have arrived in the meantime. The readings with "retry" are more than 300.
  [[ ! $said =~ readings\ ([0-9]+) ]] || ((BASH_REMATCH[1] <= count)) || fail "The job has used ${BASH_REMATCH[1]} readings, but only $count are marked with \`ok\`. The sensor needed a second attempt for the other ones, so the job should leave them out, as before."
  stage "The job needs only little memory"
  # systemd forgets the number of a job that has ended well, but it has written it into the journal: "Consumed 1.135s CPU time, 5.3M memory peak."
  peak=$(sed -nE 's/.* ([0-9.]+)M memory peak.*/\1/p' <<< "$lines")
  peak=${peak%.*}
  ((${peak:-0} <= 40)) || fail "The job works, but it needed up to $peak MB. It still fills a large table that it does not use."
}
