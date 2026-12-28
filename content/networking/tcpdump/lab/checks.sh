# The file is read with tcpdump, as the learner does it. desk goes first, and only says whether a file lies there instead.

# on: desk
check_capture() { tell ON_DESK "$(find /home /root /tmp -name '*.pcap' ! -name ping.pcap -size +0 2> /dev/null | head -n 1)"; }

# on: gull
FILE=$HOME_L/http.pcap

# desk's port in the visit. If there are several visits, any of their ports will do.
answer_port() {
  [[ -s $FILE ]] || { echo "there is no packet in ~/http.pcap on gull"; return; }
  tcpdump -nr "$FILE" src host 10.20.0.3 and dst port 80 2> /dev/null | sed -E 's/.* 10\.20\.0\.3\.([0-9]+) > .*/\1/' | sort -u
}

# How many packets desk sent to gull.
answer_sent() {
  [[ -s $FILE ]] || { echo "there is no packet in ~/http.pcap on gull"; return; }
  tcpdump -nr "$FILE" src host 10.20.0.3 and dst host 10.20.0.2 2> /dev/null | wc -l
}

# The packets of the file, one to a line. Something can follow: a filter, or options.
packets() { tcpdump -nn -r "$FILE" "$@" 2> /dev/null; }

# "1 packet", "3 packets"
packets_of() { echo "$1 packet$( (($1 == 1)) || echo s)"; }

# What kinds of packets come on standard input, and how many of each: "4 of DNS, 2 of ARP".
kinds() {
  awk '
    { kind = "another kind" }
    $2 == "ARP," { kind = "ARP" }
    $2 == "IP6" { kind = "IPv6" }
    $2 == "IP" && /: ICMP / { kind = "ICMP" }
    $2 == "IP" && !/: ICMP / {
      # The smaller of the two ports is the one that a service has.
      from = $3; to = $5; sub(/:$/, "", to); sub(/.*\./, "", from); sub(/.*\./, "", to)
      port = from + 0 < to + 0 ? from : to
      kind = port == 53 ? "DNS" : port == 22 ? "SSH" : port == 123 ? "NTP" : "port " port
    }
    { if (!count[kind]++) order[++n] = kind }
    END { for (i = 1; i <= n; i++) printf "%s%d of %s", (i > 1 ? ", " : ""), count[order[i]], order[i] }'
}

check_capture() {
  local about first other pid state all visits ports port ends text asked status sizes rest
  stage "gull: \`~/http.pcap\` is a capture"
  if [[ ! -e $FILE ]]; then
    # ping.pcap is the example in the lesson's text.
    other=$(find /home /root /tmp /var/tmp /srv -name '*.pcap*' ! -name ping.pcap 2> /dev/null | head -n 1)
    [[ -z $other ]] || fail "gull has no file \`~/http.pcap\`. There is one called \`${other/#$HOME_L/\~}\`."
    [[ -z $ON_DESK ]] || fail "gull has no file \`~/http.pcap\`. There is \`${ON_DESK/#$HOME_L/\~}\` on desk, and that is another computer with a home directory of its own."
    fail "gull has no file \`~/http.pcap\`."
  fi
  [[ -f $FILE ]] || fail "\`~/http.pcap\` on gull is not a file."
  if [[ ! -s $FILE ]]; then
    pid=$(pgrep -x tcpdump | head -n 1)
    [[ -n $pid ]] || fail "\`~/http.pcap\` is empty: 0 bytes. tcpdump has not even written the beginning of a capture into it."
    state=$(awk '/^State/ { print $2 }' "/proc/$pid/status")
    [[ $state != T ]] || fail "\`~/http.pcap\` is still empty. tcpdump, process $pid, has been halted with \`Ctrl+Z\`. It has not ended, and what it has collected is still in its memory."
    fail "\`~/http.pcap\` is still empty. tcpdump, process $pid, is still running, and what it has collected is in its memory."
  fi
  if ! about=$(tcpdump -nr "$FILE" -c 1 2>&1 > /dev/null); then
    first=$(head -c 300 "$FILE" | tr -d '\0' | head -n 1)
    [[ $first != *" IP"* && $first != *ARP* ]] ||
      fail "\`~/http.pcap\` holds text: the lines that tcpdump shows to people. The packets themselves are not in it, and tcpdump cannot read it back."
    fail "\`~/http.pcap\` is no capture. tcpdump says: \`${about##*tcpdump: }\`"
  fi
  [[ $about == *EN10MB* ]] ||
    fail "The packets in \`~/http.pcap\` do not come from \`eth0\`, but from \`any\`, all cards at once. tcpdump leaves the Ethernet header out there."
  all=$(packets)
  [[ -n $all ]] ||
    fail "\`~/http.pcap\` is a capture without a packet. Nothing that fits the filter came by, or tcpdump was stopped before the kernel had handed it over."

  stage "gull: one visit from desk is in it"
  visits=$(packets 'src host 10.20.0.3 and dst host 10.20.0.2 and dst port 80 and tcp[tcpflags] & (tcp-syn|tcp-ack) == tcp-syn')
  ports=$(sed -E 's/.* 10\.20\.0\.3\.([0-9]+) > .*/\1/' <<< "$visits" | sort -un | paste -sd ' ')
  if [[ -z $visits ]]; then
    first=$(packets 'dst port 80 and tcp[tcpflags] & (tcp-syn|tcp-ack) == tcp-syn' | head -n 1 | awk '{ sub(/\.[0-9]+$/, "", $3); print $3 }')
    [[ $first != 127.* && $first != 10.20.0.2 ]] ||
      fail "The visit in the file does not come from desk. It comes from $first, so from gull itself."
    [[ -z $(packets 'host 10.20.0.3 and port 80') ]] ||
      fail "The file begins in the middle of a visit: there are packets between desk and port 80, and no \`[S]\` from desk."
    fail "There is no packet from desk to port 80 in the file. It has $(kinds <<< "$all")."
  fi
  [[ $ports != *' '* ]] ||
    fail "There are $(wc -w <<< "$ports") visits in the file, from desk's ports ${ports// /, }."
  port=$ports

  stage "gull: the visit is whole, from the first \`SYN\` to the last \`FIN\`, with the page"
  text=$(packets -A "src host 10.20.0.2 and port $port" | tr -d '\0')
  status=$(grep -aoE -m 1 'HTTP/1\.[01] [0-9]{3} .*' <<< "$text" | tr -d '\r')
  asked=$(packets -A "src host 10.20.0.3 and port $port" | tr -d '\0' | grep -aoE -m 1 '[A-Z]{3,7} /[^ ]* HTTP/1\.[01]')
  # How many bytes of each packet were kept, if not all of them.
  sizes=$(sed -nE 's/.*capture length ([0-9]+).*|.*snapshot length ([0-9]+).*/\1\2/p' <<< "$about" | head -n 1)
  if [[ -n $sizes ]] && ((sizes < 600)); then
    fail "tcpdump has kept only the first $sizes bytes of each packet. The page is not in the file."
  fi
  ends="$(packets "src host 10.20.0.3 and port $port and tcp[tcpflags] & tcp-fin != 0" | wc -l) $(packets "src host 10.20.0.2 and port $port and tcp[tcpflags] & tcp-fin != 0" | wc -l)"
  [[ -n $status ]] ||
    fail "The file ends before gull has answered. Its last packet has the flags \`$(packets "port $port" | tail -n 1 | grep -oE '\[[^]]*\]' | head -n 1)\`."
  [[ $asked != HEAD* ]] || fail "desk has asked with \`HEAD\`. That gets the header of the answer, and not the page."
  [[ $status == *' 200 '* ]] || fail "desk has asked for \`${asked:-?}\`, and gull's answer is \`$status\`. That is not the page."
  [[ $text == *'</html>'* || $text == *'Content-Encoding: gzip'* ]] ||
    fail "desk has asked for \`${asked:-?}\`. The answer in the file is not the station's page."
  [[ $ends != *0* ]] ||
    fail "The file ends before the connection does. Its last packet has the flags \`$(packets "port $port" | tail -n 1 | grep -oE '\[[^]]*\]' | head -n 1)\`, and $([[ $ends == 0* ]] && echo desk || echo gull) has not sent its \`FIN\` yet."

  stage "gull: nothing else is in it"
  rest=$(packets "not (host 10.20.0.3 and host 10.20.0.2 and tcp port $port)")
  [[ -z $rest ]] || fail "Besides the visit the file has $(packets_of "$(wc -l <<< "$rest")") that $( (($(wc -l <<< "$rest") == 1)) && echo does || echo do) not belong to it: $(kinds <<< "$rest")."
}
