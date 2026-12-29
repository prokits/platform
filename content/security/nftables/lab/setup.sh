# after: networking/dns networking/ports-and-sockets ssh/ssh-basics ssh/ssh-keys web-and-tls/nginx web-and-tls/https
# Two things of its own. A program that nobody remembers listens on port 9100, so that there is something to find. And in the
# learner's home directory lies a ruleset with gaps. The home directory outlives a reload, /etc does not.

# Only once: whoever has switched the listener off does not find it again when they come back to this lesson.
mark=/var/lib/course/nftables
unit=/etc/systemd/system/metrics-test.service
if [[ ! -e $mark ]]; then
  # A later lesson has been opened first, and has brought its own firewall along (leaves.sh). Here gull begins without one.
  if grep -q '^# From lesson 14\.3' /etc/nftables.conf 2> /dev/null; then
    systemctl stop nftables
    nft flush ruleset
    rm -f /etc/systemd/system/sysinit.target.wants/nftables.service
    if [[ -e /etc/nftables.conf.debian ]]; then mv /etc/nftables.conf.debian /etc/nftables.conf; fi
  fi
  cat > $unit <<'UNIT'
# tomas, July: load average over the network, only for a test
[Unit]
Description=Metrics test (tomas)

[Service]
ExecStart=/usr/bin/socat TCP-LISTEN:9100,reuseaddr,fork EXEC:"/usr/bin/cat /proc/loadavg"
SuccessExitStatus=143

[Install]
WantedBy=multi-user.target
UNIT
  touch -d '2026-07-14 16:20' $unit
  # What `systemctl enable --now` does, without the three seconds for reading all units again.
  ln -sf $unit /etc/systemd/system/multi-user.target.wants/metrics-test.service
  systemctl start metrics-test
  mkdir -p "${mark%/*}" && touch $mark
fi

give "$HOME_L/firewall.nft" <<'RULES'
#!/usr/sbin/nft -f
# The firewall of gull. Replace each ____ with the right text.

flush ruleset

table inet filter {
  set trusted {
    type ipv4_addr
    elements = { ____ }
  }

  chain input {
    type filter hook input priority filter; policy ____;

    # 1. Packets of connections that already exist
    ct state vmap { established : accept, related : accept,
                    invalid : drop }

    # 2. Packets that gull sends to itself
    ____

    # 3. Ping, at most five times per second
    icmp type echo-request limit rate 5/second accept

    # 4. Messages that IPv6 needs to find other computers
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert,
                  nd-router-advert } accept

    # 5. SSH, only for the computers in the list trusted
    ____

    # 6. The page of the station, for everybody
    ____

    # 7. A message about each other packet, at most five per minute
    limit rate 5/minute log prefix "dropped: "
  }

  chain forward {
    type filter hook forward priority filter; policy drop;
  }
}
RULES
true

# on: desk
[ -d "$HOME_L" ]
