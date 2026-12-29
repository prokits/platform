# This is one complete solution for all five areas of the audit. The order matters. The evidence is copied first, because the
# later steps delete it on gull. After that come the network, the logins and the rights. The report is written at the end.

# on: desk
# A script cannot type a passphrase. If your key has one and no agent has loaded it, this line puts the key aside and creates
# a new key without a passphrase.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"

# ---- 1. Copy the evidence before anything is deleted ----
# on: gull
let_in "$PUBLIC"
cd "$HOME_L"
journalctl -u ssh --since 2026-12-27 --until 2027-01-05 | as "$L" tee ssh.log > /dev/null

# Copy both files with the unknown keys completely, because the comments are evidence too. With the umask 077, only you can
# read the copies.
for pair in root:/root pat:/home/pat; do
  file=${pair#*:}/.ssh/authorized_keys
  [ ! -s "$file" ] || as "$L" sh -c "umask 077; cat > keys-${pair%%:*}" < "$file"
done

# on: desk
# The evidence belongs on another computer, because the attacker was logged in to gull and could come back.
as "$L" mkdir -p "$HOME_L/incident"
with_agent scp -q 'gull:ssh.log' 'gull:keys-*' "$HOME_L/incident/"

# ---- 2. Close the network ----
# on: gull
# The program on port 9100 is a web server that cron starts from tomas's crontab. The first command deletes the crontab, so
# that the program does not come back. The second command stops the program that is running now.
crontab -u tomas -r
pkill -u tomas -f 'http.server 9100'

# The firewall protects the ports that have to stay open, and it also blocks programs that somebody may start later.
cat > /etc/nftables.conf <<'RULES'
#!/usr/sbin/nft -f
# This file lists the packets that gull accepts.
# Everything else is dropped.

flush ruleset

table inet filter {
  chain input {
    type filter hook input priority filter; policy drop;

    # Answers to requests that gull has sent itself
    ct state vmap { established : accept, related : accept,
                    invalid : drop }
    # Connections between programs on gull
    iif "lo" accept

    # Ping, and the messages that IPv6 needs to find neighbours
    icmp type echo-request limit rate 5/second accept
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert,
                  nd-router-advert } accept

    # SSH from desk only, and the web page for everybody
    ip saddr 10.20.0.3 tcp dport 22 accept
    tcp dport { 80, 443 } accept

    # Write some of the dropped packets to the journal
    limit rate 5/minute log prefix "dropped: "
  }

  chain forward {
    type filter hook forward priority filter; policy drop;
  }
}
RULES
# The option -c checks the file without loading it.
nft -c -f /etc/nftables.conf

# This timer removes all rules after two minutes. If a mistake in the rules locks you out, you only have to wait.
systemctl stop undo-firewall.timer 2> /dev/null
systemd-run --unit=undo-firewall --on-active=120 nft flush ruleset
systemctl enable nftables
systemctl reload-or-restart nftables

# on: desk
# A new connection from desk still works, so the timer is not needed any more.
nc -zv -w 5 gull 22

# on: gull
systemctl stop undo-firewall.timer

# ---- 3. Close the logins ----
# Delete the two unknown keys. The copies are on desk.
rm -f /root/.ssh/authorized_keys /home/pat/.ssh/authorized_keys

# Create the group and add yourself to it before the settings mention the group. Otherwise you would lock yourself out.
getent group ssh-users > /dev/null || groupadd ssh-users
gpasswd -M learner ssh-users

# The SSH server uses the first value that it reads for each setting. The name of this file begins with 00, so the server
# reads this file before all others.
cat > /etc/ssh/sshd_config.d/00-station.conf <<'SETTINGS'
# Only members of the group ssh-users can log in, and only with
# a key.
PasswordAuthentication no
KbdInteractiveAuthentication no
PermitRootLogin no
AllowGroups ssh-users
SETTINGS
# This file says the opposite of the new one. It has no effect any more, and it would confuse the next administrator.
rm -f /etc/ssh/sshd_config.d/10-image.conf
sshd -t && systemctl reload ssh

# pat does not work here any more. The first command locks the password. The second command closes the whole account, so that
# keys and cron jobs do not work either. pat's files stay where they are.
usermod -L pat
chage -E 0 pat

# ---- 4. Limit the rights ----
# amara gets a rule for exactly two commands. tomas does not need a rule any more, because the power cut is over.
new=$(mktemp)
cat > "$new" <<'RULES'
# amara looks after the collector when nobody else is there.
# amara has no password on gull, so sudo must not ask for one.
Cmnd_Alias COLLECTOR = \
    /usr/bin/systemctl restart station-collect.service, \
    /usr/bin/journalctl -u station-collect.service --no-pager
amara ALL=(root) NOPASSWD: COLLECTOR
RULES
visudo -cf "$new" && install -o root -g root -m 440 "$new" /etc/sudoers.d/amara
rm -f "$new" /etc/sudoers.d/tomas

# The daily report on the disk is useful, so it can stay. But root runs this script, so only root should be able to change it.
if [ -e /usr/local/bin/disk-report ]; then
  chown root:root /usr/local/bin/disk-report
  chmod 755 /usr/local/bin/disk-report
fi

# ---- 5. Write the report for the next administrator ----
# on: desk
# If you have already started a report of your own, it is kept as hardening.md.yours.
[ ! -e "$HOME_L/hardening.md" ] || mv --backup=numbered "$HOME_L/hardening.md" "$HOME_L/hardening.md.yours"
as "$L" tee "$HOME_L/hardening.md" > /dev/null <<'REPORT'
# Changes on gull, 5 January 2027

Network
- I stopped the web server on port 9100 and deleted its line from
  tomas's crontab. It was meant for New Year, it did not ask for a
  password, and nobody needs it now.
- I wrote a firewall in /etc/nftables.conf. SSH is open for desk
  only, because the attacker guessed passwords over SSH. The web
  page is open for everybody. All other ports are closed.

Logins
- I deleted the key root@localhost from pat's account. The file was
  written on 3 January, one second after the attacker logged in, so
  I am sure that the key belongs to the attacker.
- I deleted the key backup@old-server from root's account. The file
  is from March 2025, and the journal since 15 December shows no
  login as root. So it is probably an old arrangement and not part
  of the attack, but there is no computer called old-server any more.
- The SSH server accepts only keys, and only from the members of the
  group ssh-users, because a password can be guessed.
- I closed pat's account, because pat does not work here any more.
  The files are still there.

Rights
- tomas cannot run less as root any more, because it is possible to
  start a shell inside less. The rule was made for the power cut on
  2 January, and that is over.
- Only root can change disk-report now, because root runs it.
- amara can restart the collector and read its log. That is all that
  amara needs.

Evidence
- The SSH journal and both key files are in ~/incident on desk.
REPORT

# Only a new login shows that you have not locked yourself out.
log_in gull hostname
