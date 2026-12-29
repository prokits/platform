LOG=/var/log/tide/tide.log

check_leak() {
  local pid one two limit lines
  stage "The log still has its old lines"
  [[ -e $LOG ]] || fail "The log \`$LOG\` does not exist any more. Reload the page to get it back."
  [[ $(head -n 60 $LOG | sha256sum | cut -d ' ' -f 1) == "$(cat /var/lib/course/tide)" ]] || fail "The first lines of \`$LOG\` are gone. If a program opens a file with \`>\`, the file is emptied first. With \`>>\`, new lines are added at the end. Reload the page to get the old lines back."
  stage "The service is running"
  [[ $(unit_state tide-feed) == active ]] || fail "The service \`tide-feed\` is not running. \`systemctl status tide-feed\` shows you the reason."
  systemctl is-enabled -q tide-feed || fail "The service \`tide-feed\` is running, but it will not start together with gull any more."
  pid=$(systemctl show -p MainPID --value tide-feed)
  stage "The number of open files stays the same"
  limit=$(awk '/^Max open files/ { print $4 }' "/proc/$pid/limits")
  ((limit <= 64)) || fail "The service may now open $limit files. This does not solve the problem, because the service still opens one more file for each line. It only takes longer until the limit is reached. Set \`LimitNOFILE\` back to 64, and change the program."
  one=$(ls "/proc/$pid/fd" 2> /dev/null | wc -l)
  lines=$(wc -l < $LOG)
  sleep 4
  two=$(ls "/proc/$pid/fd" 2> /dev/null | wc -l)
  [[ $(systemctl show -p MainPID --value tide-feed) == "$pid" ]] || fail "The service \`tide-feed\` has been started again during the check. It should run without interruption."
  ((one < 15 && two < 15)) || fail "The service has $two files open at the moment. If you have already changed the program, restart the service with \`sudo systemctl restart tide-feed\`, because a running script continues with its old contents."
  ((two <= one + 1)) || fail "The service had $one open files, and four seconds later it had $two. So it still does not close the log after each line."
  stage "New lines are added to the log"
  (($(wc -l < $LOG) > lines)) || fail "The service is running, but no line was added to \`$LOG\` during the last four seconds. \`journalctl -u tide-feed -n 5\` shows you its messages."
}

answer_limit() { awk '/^Max open files/ { print $4 }' "/proc/$(systemctl show -p MainPID --value tide-feed)/limits"; }
answer_position() { echo 12; }
