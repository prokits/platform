# after: networking/dns networking/ports-and-sockets ssh/ssh-basics ssh/ssh-keys web-and-tls/nginx web-and-tls/https
# The project starts with a gull that has none of the protection from chapter 14. The two traces of the attack are part of the
# saved machine: the key in pat's account and the journal. This script adds five more things once: a second unknown key, a
# program that listens on the network, a script that root runs and everybody can change, a sudo rule for tomas, and the
# settings file from the server's image that lesson 14.4 has too.
mark=/var/lib/course/hardening-project
settings=/etc/ssh/sshd_config.d

# The key that the attacker left behind on 3 January.
foreign='ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAICvW894Oi4n1jRloKEIJAB9ZxwH1jnZJCfOdaUe0+DiF root@localhost'

without_metrics() {
  local unit=/etc/systemd/system/metrics-test.service
  [[ -e $unit || -L /etc/systemd/system/multi-user.target.wants/metrics-test.service ]] || return 0
  systemctl stop metrics-test 2> /dev/null
  rm -f $unit /etc/systemd/system/multi-user.target.wants/metrics-test.service
}
without_practice() {
  ! grep -qs ' practice@desk$' /home/pat/.ssh/authorized_keys || sed -i '/ practice@desk$/d' /home/pat/.ssh/authorized_keys
}

# The learner has already started the project. If they opened lesson 14.3 or 14.4 in the meantime, the setup of that lesson has
# added its own exercise to gull: a listener, a key, and a firewall file in place of the learner's own. These things are
# removed again here, and the learner's work stays.
if [[ -e $mark ]]; then
  without_metrics
  without_practice
  if grep -qs '^# From lesson 14\.3' /etc/nftables.conf; then
    for file in /etc/nftables.conf.yours /etc/nftables.conf.debian; do
      [[ -e $file ]] || continue
      mv $file /etc/nftables.conf
      systemctl reload-or-restart nftables
      break
    done
  fi
  exit 0
fi

# 1. If the learner comes directly from the lessons of this chapter, undo what those lessons have changed. The home
# directories stay as they are.
without_metrics
systemctl stop undo-firewall.timer 2> /dev/null
if [[ $(systemctl is-enabled nftables 2> /dev/null) == enabled || -n $(nft list ruleset) || $(sha /etc/nftables.conf) != 60dac93f* ]]; then
  systemctl stop nftables
  nft flush ruleset
  rm -f /etc/systemd/system/sysinit.target.wants/nftables.service /etc/nftables.conf
  cat > /etc/nftables.conf <<'RULES'
#!/usr/sbin/nft -f

flush ruleset

table inet filter {
	chain input {
		type filter hook input priority filter;
	}
	chain forward {
		type filter hook forward priority filter;
	}
	chain output {
		type filter hook output priority filter;
	}
}
RULES
  chmod 755 /etc/nftables.conf
  touch -d '2025-06-10 12:00' /etc/nftables.conf
fi

cmp -s /usr/share/openssh/sshd_config /etc/ssh/sshd_config || install -m 644 /usr/share/openssh/sshd_config /etc/ssh/sshd_config
rm -f $settings/*
! getent group ssh-users > /dev/null || groupdel ssh-users

if ! id pat > /dev/null 2>&1; then
  getent group pat > /dev/null || groupadd -g 1001 pat
  useradd -m -u 1001 -g pat -G dialout -c Pat -s /bin/bash pat
fi
shadow='$y$j9T$SYZ2J7jPl09pNqY81ekdK1$qWdIqtQMRfUBuLdQY13maqAjn9/vkpCm2xfBmcfhYI9'
if [[ $(getent shadow pat) != "pat:$shadow:20161:0:99999:7:::" || $(getent passwd pat) != *:/bin/bash ]]; then
  usermod -s /bin/bash -p "$shadow" pat
  chage -d 2025-03-14 -E -1 pat
fi
without_practice
if ! grep -qsF "$foreign" /home/pat/.ssh/authorized_keys; then
  install -d -o pat -g pat -m 700 /home/pat/.ssh
  echo "$foreign" >> /home/pat/.ssh/authorized_keys
  chown pat:pat /home/pat/.ssh/authorized_keys
  chmod 600 /home/pat/.ssh/authorized_keys
  touch -d '2027-01-03 04:12:49' /home/pat/.ssh/authorized_keys /home/pat/.ssh
fi

find /etc/sudoers.d -type f ! -name README -delete
for user in amara tomas; do
  [[ $(id -nG $user) == "$user devs" ]] || usermod -G devs $user
done
[[ $(getent passwd station) == */nologin ]] || usermod -s /usr/sbin/nologin station
id -nG "$L" | grep -qw sudo || usermod -aG sudo "$L"

# 2. The settings file from the server's image, as in lesson 14.4.
printf '%s\n' '# From the image that this server was made from' 'PasswordAuthentication yes' > $settings/10-image.conf
touch -d '2025-03-14 15:05' $settings/10-image.conf
systemctl reload ssh

# 3. A key for root that is older than the attack. Nobody has its private half: it was deleted when the key was made.
install -d -m 700 /root/.ssh
cat > /root/.ssh/authorized_keys <<'KEYS'
# pat, March 2025: the old server copies /etc from here every night
# until the move is finished
ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIC79D97EkTsBMQG3SWPzPtk4yHP28EsE4wTDEKEzqdvy backup@old-server
KEYS
chmod 600 /root/.ssh/authorized_keys
touch -d '2025-03-17 09:40' /root/.ssh/authorized_keys /root/.ssh

# 4. A script that a timer runs as root, and that every user can change.
cat > /usr/local/bin/disk-report <<'SCRIPT'
#!/bin/bash
# Write to the journal how full the disk is, once a day.
# Mode 777 so that I can edit this without sudo. pat, April 2025
df -h / /srv/archive
du -sh /var/log /var/lib/station
SCRIPT
chmod 777 /usr/local/bin/disk-report
cat > /etc/systemd/system/disk-report.service <<'UNIT'
[Unit]
Description=Report how full the disk is (pat)

[Service]
Type=oneshot
ExecStart=/usr/local/bin/disk-report
UNIT
cat > /etc/systemd/system/disk-report.timer <<'UNIT'
[Unit]
Description=Report how full the disk is, every morning (pat)

[Timer]
OnCalendar=07:00

[Install]
WantedBy=timers.target
UNIT
touch -d '2025-04-08 11:20' /usr/local/bin/disk-report /etc/systemd/system/disk-report.{service,timer}
ln -sf /etc/systemd/system/disk-report.timer /etc/systemd/system/timers.target.wants/disk-report.timer
systemctl start disk-report.timer

# 5. The sudo rule for tomas, from the evening of the power cut.
cat > /etc/sudoers.d/tomas <<'RULE'
# Power cut on 2 January: tomas is on site and reads the logs
tomas ALL=(root) NOPASSWD: /usr/bin/less /var/log/*
RULE
chmod 440 /etc/sudoers.d/tomas
touch -d '2027-01-02 18:20' /etc/sudoers.d/tomas

# 6. The listener: a job in tomas's crontab that cron starts together with gull. When the file /run/crond.reboot is missing, cron
# behaves as if gull had just started. The setup waits until cron has started the program. Otherwise somebody who runs apply.sh
# directly after a reload could be faster than cron, and the program would appear after it was stopped. The program needs about
# four more seconds until it listens, and the setup does not wait for that.
crontab -u tomas - <<'TABLE'
# Team folder for my tablet, over New Year. tomas, 30 December
@reboot python3 -m http.server 9100 --directory /srv/team > /dev/null 2>&1
TABLE
sed -i 's/ installed on .*)$/ installed on Wed Dec 30 17:05:12 2026)/' /var/spool/cron/crontabs/tomas
touch -d '2026-12-30 17:05:12' /var/spool/cron/crontabs/tomas
rm -f /run/crond.reboot
systemctl restart cron
for _ in {1..100}; do pgrep -u tomas -f 'http.server 9100' > /dev/null && break; sleep 0.1; done

mkdir -p "${mark%/*}" && touch $mark

give "$HOME_L/hardening/apply.sh" 755 <<'SCRIPT'
#!/bin/bash
# Repeats my changes on gull, in the right order.
# After a reload: sudo ~/hardening/apply.sh
set -eu
if [ "$(id -u)" != 0 ]; then
  echo "Run this script with sudo." >&2
  exit 1
fi
cd "$(dirname "$0")"

# My files for /etc are next to this script:
# install -m 644 MY-FILE /etc/PLACE/MY-FILE

SCRIPT
true
