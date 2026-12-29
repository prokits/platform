answer_port() { nsenter -t "$(pgrep -x tide-box)" -n ss -Htln | awk '{n=split($4,a,":"); print a[n]}'; }

check_box() {
  local pid=0 link uts mine name caught comm
  _table() { readlink "/proc/$1/ns/$2"; }
  stage "gull still has its own name"
  [[ $(hostname) == gull ]] || fail "The computer itself is now called \`$(hostname)\`. The command \`hostname\` has changed the table of gull, because the box had no namespace for the name. Repair it with \`sudo hostname gull\`, and start the box with \`--uts\`."
  stage "A box with the name box is running"
  uts=$(_table 1 uts)
  # Every process that asks another table for the name of the computer. The highest number first: this is the innermost process.
  while read -r link name; do
    [[ $name != "$uts" ]] || continue
    pid=${link#/proc/}; pid=${pid%%/*}
    [[ -e /proc/$pid/ns/uts && $(cat "/proc/$pid/comm" 2> /dev/null) != @(sleep|unshare) ]] || { pid=0; continue; }
    [[ $(nsenter -t "$pid" -u hostname 2> /dev/null) == box ]] && break
    pid=0
  done < <(find /proc/[0-9]*/ns/uts -printf '%p %l\n' 2> /dev/null | sort -t/ -k3,3nr)
  (( pid )) || fail "There is no process whose computer is called \`box\`. Is your box still running? \`pgrep -x box.sh\` prints its number. If you have seen the message \`Cannot fork\`, the option \`--fork\` is missing."
  comm=$(cat "/proc/$pid/comm")
  stage "The first process of the box has the number 1"
  mine=$(awk '/^NSpid:/ { print $NF; print NF - 1 }' "/proc/$pid/status" | tr '\n' ' ')
  [[ $mine == "1 "[2-9]* ]] || fail "The process \`$comm\` has the number ${mine%% *} in your box. It is only number 1 if it is the first process in a new PID namespace. For this, \`unshare\` needs the two options \`--pid\` and \`--fork\`."
  stage "The box sees only its own processes"
  [[ $(_table "$pid" mnt) != "$(_table 1 mnt)" && $(nsenter -t "$pid" -m cat /proc/1/comm 2> /dev/null) == "$comm" ]] || fail "\`ps\` in your box still shows the processes of gull, because the directory \`/proc\` is still the one of gull. The option \`--mount-proc\` gives the box its own."
  stage "The box ends when somebody asks it to"
  caught=$(awk '/^SigCgt:/ { print $2 }' "/proc/$pid/status")
  (( 16#$caught & 16#4000 )) || fail "Your box would ignore the signal \`TERM\`, because its first process has no handler for this signal. Add a line with \`trap\` to \`~/box.sh\`, and start the box again. The old one ends only with \`sudo kill -9\`."
}
