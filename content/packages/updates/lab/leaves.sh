# What lesson 9.3 leaves on the server: updates from gull's source are allowed to come by themselves, and the two timers
# that start them are on. Not the upgrade itself, which takes a minute, and no later lesson needs it. A file of the
# learner's own stays, whatever its name, if the result of all files together does the job.
# only a part: without the upgrade, which takes a minute
conf=/etc/apt/apt.conf.d

# "yes" if a pattern of unattended-upgrades fits what stands at the top of the source's InRelease.
allowed() {
  python3 -B - 2>/dev/null <<'PY'
import apt_pkg, fnmatch, re
apt_pkg.init_config()
source = dict(re.findall(r"^(\w+): (.*)$", open("/srv/mirror/InRelease").read(), re.M))
short = {"o": "Origin", "l": "Label", "a": "Suite", "archive": "Suite", "n": "Codename"}
wanted = apt_pkg.config.value_list("Unattended-Upgrade::Origins-Pattern")
wanted += ["o=%s,a=%s" % tuple(re.split(r"[:\s]+", old)) for old in apt_pkg.config.value_list("Unattended-Upgrade::Allowed-Origins")]
# All of them are read first: one that is not made of keyword=value stops the whole program, there as here.
wanted = [[[side.strip() for side in part.split("=")] for part in pattern.split(",")] for pattern in wanted]
if any([all([fnmatch.fnmatch(source.get(short.get(key, key.capitalize()), ""), value) for key, value in pattern]) for pattern in wanted]):
    print("yes")
PY
}

# Are the two settings there, with a day or less? They are, unless somebody has changed them since gull was set up.
daily() {
  local enable lists install
  eval "$(apt-config shell enable APT::Periodic::Enable lists APT::Periodic::Update-Package-Lists install APT::Periodic::Unattended-Upgrade)"
  [[ ${enable:-1} != 0 && $lists == @(1|1d|24h|always) && $install == @(1|1d|24h|always) ]]
}

# A file that apt cannot read stops every other use of apt as well. Those of packages are in order.
while file=$(apt-config dump 2>&1 > /dev/null | sed -nE "s|^E: .* ($conf/[^:]+):.*|\1|p" | head -n 1) && [[ -n $file ]]; do
  rm -f "$file"
done

if [[ $(allowed) != yes ]]; then
  # Patterns of the learner's own that stop the program, or fit nothing here.
  for file in $(grep -lisE 'Unattended-Upgrade::(Origins-Pattern|Allowed-Origins)' $conf/*); do
    dpkg -S "$file" > /dev/null 2>&1 || [[ ${file##*/} == 50unattended-upgrades ]] || rm -f "$file"
  done
  cat > $conf/52station <<'CONF'
// gull's own source, besides those of Debian.
Unattended-Upgrade::Origins-Pattern { "origin=Course"; };
CONF
fi

if ! daily; then
  # The last file has the last word.
  cat > $conf/99daily <<'CONF'
APT::Periodic::Enable "1";
APT::Periodic::Update-Package-Lists "1";
APT::Periodic::Unattended-Upgrade "1";
CONF
fi

timers="apt-daily.timer apt-daily-upgrade.timer"
if [[ $(systemctl is-enabled $timers 2>/dev/null | sort -u) != enabled || $(systemctl is-active $timers | sort -u) != active ]]; then
  # When systemd reads its files again, one of its helpers writes to the console, which is the learner's terminal.
  read -r level _ < /proc/sys/kernel/printk
  echo 1 > /proc/sys/kernel/printk
  [[ $(systemctl is-enabled $timers 2>/dev/null) != *masked* ]] || systemctl unmask --quiet $timers
  systemctl enable --quiet $timers
  echo "$level" > /proc/sys/kernel/printk
  systemctl start $timers
fi
true
