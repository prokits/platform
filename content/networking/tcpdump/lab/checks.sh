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

# The packets of the file, one to a line. Something can follow: a filter, or options.
packets() { tcpdump -nn -r "$FILE" "$@" 2> /dev/null; }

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
  stage "gull: \`~/http.pcap\` contains packets"
  if [[ ! -e $FILE ]]; then
    # ping.pcap is the example in the lesson's text.
    other=$(find /home /root /tmp /var/tmp /srv -name '*.pcap*' ! -name ping.pcap 2> /dev/null | head -n 1)
    [[ -z $other ]] || fail "The file \`~/http.pcap\` does not exist on gull. But there is a file \`${other/#$HOME_L/\~}\`. If this is your recording, rename it with \`mv\`."
    [[ -z $ON_DESK ]] || fail "The file \`~/http.pcap\` does not exist on gull. You have made a recording on desk, \`${ON_DESK/#$HOME_L/\~}\`, but it should be on gull. Run \`tcpdump\` in the tab gull, and \`curl\` in the tab desk."
    fail "The file \`~/http.pcap\` does not exist on gull yet. Start \`sudo tcpdump -ni eth0 -w ~/http.pcap port 80\` there, and then get the page on desk."
  fi
  [[ -f $FILE ]] || fail "On gull, \`~/http.pcap\` is not an ordinary file. Remove it, and make the recording again."
  if [[ ! -s $FILE ]]; then
    pid=$(pgrep -x tcpdump | head -n 1)
    [[ -n $pid ]] || fail "The file \`~/http.pcap\` is completely empty. Make the recording again with \`tcpdump\` and the option \`-w\`."
    state=$(awk '/^State/ { print $2 }' "/proc/$pid/status")
    [[ $state != T ]] || fail "The file \`~/http.pcap\` is still empty. You have stopped \`tcpdump\` with \`Ctrl+Z\`, so it is only sleeping, and the packets are still in its memory. Run \`fg\`, and then press \`Ctrl+C\`."
    fail "The file \`~/http.pcap\` is still empty, because \`tcpdump\` is still running and keeps the packets in its memory. Press \`Ctrl+C\` in the terminal of gull, or run \`sudo pkill tcpdump\`."
  fi
  if ! about=$(tcpdump -nr "$FILE" -c 1 2>&1 > /dev/null); then
    first=$(head -c 300 "$FILE" | tr -d '\0' | head -n 1)
    [[ $first != *" IP"* && $first != *ARP* ]] ||
      fail "The file \`~/http.pcap\` contains the text that \`tcpdump\` prints on the screen, and not the packets themselves. So \`tcpdump\` cannot read it again. Use the option \`-w\` instead of \`>\`."
    fail "\`tcpdump\` cannot read the file \`~/http.pcap\`. It says: \`${about##*tcpdump: }\`. Make the recording again with the option \`-w\`."
  fi
  [[ $about == *EN10MB* ]] ||
    fail "The packets in \`~/http.pcap\` were not recorded on \`eth0\`, but on all interfaces together. Such a recording does not contain the Ethernet frames. Use \`-i eth0\` instead of \`-i any\`."
  all=$(packets)
  [[ -n $all ]] ||
    fail "The recording \`~/http.pcap\` does not contain any packets. Either nobody opened the page while \`tcpdump\` was running, or you stopped it too early. Get the page on desk while it is running, and wait two seconds before you press \`Ctrl+C\`."

  stage "gull: the file contains one visit from desk"
  visits=$(packets 'src host 10.20.0.3 and dst host 10.20.0.2 and dst port 80 and tcp[tcpflags] & (tcp-syn|tcp-ack) == tcp-syn')
  ports=$(sed -E 's/.* 10\.20\.0\.3\.([0-9]+) > .*/\1/' <<< "$visits" | sort -un | paste -sd ' ')
  if [[ -z $visits ]]; then
    first=$(packets 'dst port 80 and tcp[tcpflags] & (tcp-syn|tcp-ack) == tcp-syn' | head -n 1 | awk '{ sub(/\.[0-9]+$/, "", $3); print $3 }')
    [[ $first != 127.* && $first != 10.20.0.2 ]] ||
      fail "The visit in the file comes from $first, so from gull itself. Run \`curl http://gull/\` in the tab desk."
    [[ -z $(packets 'host 10.20.0.3 and port 80') ]] ||
      fail "The file begins in the middle of a visit, because the first packet with \`[S]\` from desk is missing. Start \`tcpdump\` first, and then run \`curl\` on desk."
    fail "The file does not contain any packets from desk to port 80. It contains these packets: $(kinds <<< "$all"). Use the filter \`port 80\`, and get the page on desk while \`tcpdump\` is running."
  fi
  [[ $ports != *' '* ]] ||
    fail "The file contains $(wc -w <<< "$ports") visits, because desk has used the ports ${ports// /, }. Make the recording again, and run \`curl\` only once."
  port=$ports

  stage "gull: the visit is complete"
  text=$(packets -A "src host 10.20.0.2 and port $port" | tr -d '\0')
  status=$(grep -aoE -m 1 'HTTP/1\.[01] [0-9]{3} .*' <<< "$text" | tr -d '\r')
  asked=$(packets -A "src host 10.20.0.3 and port $port" | tr -d '\0' | grep -aoE -m 1 '[A-Z]{3,7} /[^ ]* HTTP/1\.[01]')
  # How many bytes of each packet were kept, if not all of them.
  sizes=$(sed -nE 's/.*capture length ([0-9]+).*|.*snapshot length ([0-9]+).*/\1\2/p' <<< "$about" | head -n 1)
  if [[ -n $sizes ]] && ((sizes < 600)); then
    fail "\`tcpdump\` has only saved the first $sizes bytes of each packet, so the page is not complete. Leave out the option \`-s\`."
  fi
  ends="$(packets "src host 10.20.0.3 and port $port and tcp[tcpflags] & tcp-fin != 0" | wc -l) $(packets "src host 10.20.0.2 and port $port and tcp[tcpflags] & tcp-fin != 0" | wc -l)"
  [[ -n $status ]] ||
    fail "The recording ends before gull has sent the page. Let \`tcpdump\` run until \`curl\` has printed the page, wait two seconds, and leave out the option \`-c\`. The last packet in the file has the flags \`$(packets "port $port" | tail -n 1 | grep -oE '\[[^]]*\]' | head -n 1)\`."
  [[ $asked != HEAD* ]] || fail "desk has only asked for the header of the answer, with \`HEAD\`, and not for the page. Run \`curl http://gull/\` without the option \`-I\`."
  [[ $status == *' 200 '* ]] || fail "desk has sent the request \`${asked:-?}\`, and gull has answered \`$status\`. This is not the page of the station. Run \`curl http://gull/\` on desk."
  [[ $text == *'</html>'* || $text == *'Content-Encoding: gzip'* ]] ||
    fail "desk has sent the request \`${asked:-?}\`, but the answer is not the page of the station. Run \`curl http://gull/\` on desk."
  [[ $ends != *0* ]] ||
    fail "The recording ends before the connection is closed. Wait two seconds before you press \`Ctrl+C\`. The last packet in the file has the flags \`$(packets "port $port" | tail -n 1 | grep -oE '\[[^]]*\]' | head -n 1)\`, and $([[ $ends == 0* ]] && echo desk || echo gull) has not sent its \`FIN\` yet."

  stage "gull: the file contains no other packets"
  rest=$(packets "not (host 10.20.0.3 and host 10.20.0.2 and tcp port $port)")
  [[ -z $rest ]] || fail "The file also contains packets that do not belong to the visit: $(kinds <<< "$rest"). Use the filter \`port 80\`, so that \`tcpdump\` only records the packets of the web server."
}
