# What lesson 14.3 leaves on gull: a firewall in /etc/nftables.conf that nftables.service loads at every start. Ping, 80 and 443
# are open to everybody, 22 to desk alone, and nothing else gets in. What goes out is not limited. And nobody listens on 9100.
#
# A learner's own file stays if it does this. So it is tried in a small network of its own, where three senders knock.
file=/etc/nftables.conf

# The program that the lesson has the learner find, and a timer that would take the rules back in the middle of the next lesson.
if [[ -e /etc/systemd/system/multi-user.target.wants/metrics-test.service ]] || systemctl is-active -q metrics-test; then
  systemctl stop metrics-test
  rm -f /etc/systemd/system/multi-user.target.wants/metrics-test.service
fi
systemctl stop undo-firewall.timer 2> /dev/null

# "course-in" is gull with the rules of the file, and "course-out" everybody else.
inside() { ip netns exec course-in "$@"; }
outside() { ip netns exec course-out "$@"; }
away() {
  { ip netns pids course-in; ip netns pids course-out; } 2> /dev/null | xargs -r kill
  ip netns del course-in; ip netns del course-out; ip link del course0
} 2> /dev/null
knock() { outside nc -z -w 1 "$@" 2> /dev/null; }

suits() {
  local address port
  # Debian's own file has chains and no rules.
  grep -qE '^[^#]*\b(accept|drop|reject)\b' $file 2> /dev/null && nft -c -f $file 2> /dev/null || return 1
  away
  ip netns add course-in && ip netns add course-out && ip link add course0 type veth peer name eth0 netns course-out || return 1
  ip link set course0 netns course-in name eth0
  ip -n course-in addr add 10.20.0.2/24 dev eth0
  ip -n course-in addr add fd00::2/64 dev eth0 nodad
  for address in 1 3 66 77; do ip -n course-out addr add 10.20.0.$address/24 dev eth0; done
  ip -n course-out addr add fd00::66/64 dev eth0 nodad
  ip -n course-in link set lo up
  ip -n course-in link set eth0 up
  ip -n course-out link set eth0 up
  inside nft -f $file && inside nft -f $file || return 1
  for port in 22 80 443 9200; do inside socat TCP6-LISTEN:$port,ipv6only=0,reuseaddr,fork /dev/null > /dev/null 2>&1 < /dev/null & done
  outside socat TCP-LISTEN:53,reuseaddr,fork /dev/null > /dev/null 2>&1 < /dev/null &
  sleep 0.3
  knock -s 10.20.0.3 10.20.0.2 22 && knock -s 10.20.0.66 10.20.0.2 80 && knock -s 10.20.0.66 10.20.0.2 443 || return 1
  outside ping -c 1 -W 1 -I 10.20.0.3 10.20.0.2 > /dev/null || return 1
  # Answers to what gull has asked, and gull to itself.
  { inside nc -z -w 1 10.20.0.1 53 && inside nc -z -w 1 127.0.0.1 22; } 2> /dev/null || return 1
  ! knock -s 10.20.0.66 10.20.0.2 22 && ! knock -s 10.20.0.77 10.20.0.2 22 && ! knock -s 10.20.0.77 10.20.0.2 9200 && ! knock fd00::2 22
}

rules() { nft -s list ruleset | awk '/^table / { own = /^table inet (course_trace|try) / } !own'; }

text=$(cat <<RULES
#!/usr/sbin/nft -f
# From lesson 14.3: what may come in stands here, and the rest is dropped.

flush ruleset

table inet filter {
  set trusted {
    type ipv4_addr
    elements = { 10.20.0.3 }
  }

  chain input {
    type filter hook input priority filter; policy drop;

    # 1. What belongs to a connection that gull knows
    ct state vmap { established : accept, related : accept,
                    invalid : drop }

    # 2. What gull sends to itself
    iif "lo" accept

    # 3. Ping, up to five a second
    icmp type echo-request limit rate 5/second accept

    # 4. How neighbours find each other in IPv6
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert,
                  nd-router-advert } accept

    # 5. SSH, for trusted computers only
    ip saddr @trusted tcp dport 22 accept

    # 6. The page, for everybody
    tcp dport { 80, 443 } accept

    # 7. Write down what is left, five lines a minute
    limit rate 5/minute log prefix "dropped: "
  }

  chain forward {
    type filter hook forward priority filter; policy drop;
  }
}
RULES
)

wanted=
if [[ $(cat $file 2> /dev/null) != "$text" ]]; then
  if suits; then wanted=$(inside nft -s list ruleset)
  else
    # Debian's file is kept, for whoever does lesson 14.3 later. A learner's own that does not suit is theirs.
    if grep -qE '^[^#]*\b(accept|drop|reject)\b' $file 2> /dev/null; then mv --backup=numbered $file $file.yours
    elif [[ -s $file && ! -e $file.debian ]]; then mv $file $file.debian; fi
    echo "$text" > $file
    chmod 755 $file
  fi
  away
fi

# What `systemctl enable` does, without the three seconds for reading all units again.
[[ $(systemctl is-enabled nftables 2> /dev/null) == enabled ]] ||
  ln -sf /usr/lib/systemd/system/nftables.service /etc/systemd/system/sysinit.target.wants/nftables.service
if [[ -z $(rules) || $(rules) != "$wanted" ]]; then systemctl reload-or-restart nftables; fi
systemctl is-active -q nftables || systemctl start nftables
true
