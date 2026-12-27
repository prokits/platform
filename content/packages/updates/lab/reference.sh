# Finish what was interrupted, and hold nothing back.
dpkg --configure -a
apt-mark unhold tzdata

# Look first: what would come, and would anything go?
apt-get -s upgrade | grep -cE '^(Inst|Remv)'

# The upgrade is a unit of its own, so it gets to its end even if the connection of whoever started it does not. Three
# things make it quicker on this slow machine. Without the files of apt.conf.d nothing looks for questions to ask first.
# dpkg does not wait for the disk after each file. And with SYSTEMD_OFFLINE the scripts of the packages do not have
# systemd read all of its units again, five times in all. Once is enough, below. What follows is a
# part by itself, so that each has the whole time limit.
printf '%s\n' 'Dir::Etc::parts "/dev/null";' 'DPkg::Options:: "--force-unsafe-io";' > /run/apt-quick.conf
systemd-run --quiet --wait --collect --setenv=APT_CONFIG=/run/apt-quick.conf --setenv=SYSTEMD_OFFLINE=1 \
  --setenv=DEBIAN_FRONTEND=noninteractive apt-get -o DPkg::Lock::Timeout=60 upgrade -y
# on: gull

# Who still has a file in memory that was replaced? Start their services anew. PID 1 cannot be started anew: it becomes
# itself again with exec. systemd-logind may wait for the next start of gull.
systemctl daemon-reexec
for unit in $(grep -lsE '/usr/.*\(deleted\)' /proc/[0-9]*/maps | cut -d/ -f3 | xargs -r ps -o unit= -p | sort -u); do
  case $unit in
    systemd-logind.service) ;;
    *.service) systemctl restart "$unit" ;;
  esac
done

# Whose packages may come by themselves. The list is added to the one in 50unattended-upgrades.
cat > /etc/apt/apt.conf.d/52station <<'CONF'
// gull's own source, besides those of Debian.
Unattended-Upgrade::Origins-Pattern { "origin=Course"; };
CONF

# Who starts it: one timer fetches the lists, the other installs. How often is in 20auto-upgrades already.
systemctl enable --now apt-daily.timer apt-daily-upgrade.timer
