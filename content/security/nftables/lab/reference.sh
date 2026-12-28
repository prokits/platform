# First take away: what does not listen needs no rule.
systemctl disable --now metrics-test

# The rules, in the file that nftables.service loads when gull starts. This is firewall.nft with its five gaps filled. The one in
# your home directory stays as it is.
cat > /etc/nftables.conf <<'RULES'
#!/usr/sbin/nft -f
# gull's firewall: what may come in stands here, and everything else is dropped.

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

# -c looks for mistakes of form only. Then the way back: in two minutes all rules are gone again, unless somebody who has got
# in anew stops the timer.
nft -c -f /etc/nftables.conf
systemctl stop undo-firewall.timer 2> /dev/null
systemd-run --unit=undo-firewall --on-active=120 --timer-property=AccuracySec=1s nft flush ruleset

# At every start from now on, and at once.
systemctl enable nftables
systemctl reload-or-restart nftables
nft list ruleset

# Somebody has to get in anew before the timer goes.
# on: desk
nc -zv -w 5 gull 22

# on: gull
systemctl stop undo-firewall.timer
