# The number of the update that broke sudo on some computers. The newest entry in the list of changes names it.
answer_regression() {
  local version
  version=$(dpkg-deb --fsys-tarfile /srv/mirror/pool/sudo_*.deb |
    tar -xO ./usr/share/doc/sudo/changelog.Debian.gz | zcat |
    sed -n '2,/^ --/p' | grep -o '1\.9\.[^ ]*+deb13u[0-9]*' | head -n 1)
  printf '%s\n' "${version#*+}" "$version" "+${version#*+}" "${version##*deb13}" "${version##*deb13u}"
}

# Every process that still uses a program or a library whose file has been replaced: its number and the name of the file.
# "x" marks memory that contains code. Files that programs delete themselves are in other places, in /tmp, /var or /run.
outdated() {
  grep -sE '^[^ ]+ ..x. .* /(usr|lib|bin|sbin|opt)/.* \(deleted\)$' /proc/[0-9]*/maps |
    sed -E 's|^/proc/([0-9]+)/maps:.*/([^/]+) \(deleted\)$|\1 \2|' | sort -un -k1,1
}

# How a process is called in a message.
called() {
  local name
  name=$(ps -o comm= -p "$1")
  [[ $name != systemd ]] || name="systemd --user"
  echo "\`$name\` ($1)"
}

# A setting of apt, as it is when all of its files have been read.
setting() { local value; eval "$(apt-config shell value "$1")"; echo "$value"; }

# apt counts in days, or in the unit that follows the number. Prints seconds, and 0 for never.
seconds() {
  case $1 in
    always) echo 1 ;;
    '' | *[!0-9smhd]* | [!0-9]*) echo 0 ;;
    *s) echo $((10#${1%s})) ;;
    *m) echo $((10#${1%m} * 60)) ;;
    *h) echo $((10#${1%h} * 3600)) ;;
    *) echo $((10#${1%d} * 86400)) ;;
  esac
}

# May unattended-upgrades take packages from /srv/mirror? A pattern fits if each of its parts does, and a value may have
# stars in it. This is the same comparison that the program makes, without the ten seconds that a dry run would take.
# Prints "yes", "broken" and the pattern that the program cannot read, or "no" and what is allowed.
allowed() {
  python3 -B - <<'PY'
import apt_pkg, fnmatch, re, string
apt_pkg.init_config()
system = dict(line.rstrip().split("=", 1) for line in open("/etc/os-release") if "=" in line)
names = {"distro_codename": system["VERSION_CODENAME"], "distro_id": system["ID"].capitalize()}
source = dict(re.findall(r"^(\w+): (.*)$", open("/srv/mirror/InRelease").read(), re.M))
fields = {"origin": "Origin", "label": "Label", "suite": "Suite", "codename": "Codename", "component": "Component", "site": "Site",
          "o": "Origin", "l": "Label", "a": "Suite", "archive": "Suite", "n": "Codename", "c": "Component"}
patterns = apt_pkg.config.value_list("Unattended-Upgrade::Origins-Pattern")
# The older way to write it: ORIGIN:SUITE.
for old in apt_pkg.config.value_list("Unattended-Upgrade::Allowed-Origins"):
    patterns.append("o=%s,a=%s" % tuple((re.split(r"[:\s]+", old) + [""])[:2]))
answer = "no " + ", ".join("`%s`" % p for p in patterns)
for pattern in patterns:
    parts = [part.split("=") for part in pattern.split(",")]
    if any(len(part) != 2 or part[0].strip() not in fields for part in parts):
        answer = "broken " + pattern
        break
    if all(fnmatch.fnmatch(source.get(fields[key.strip()], ""), string.Template(value.strip()).safe_substitute(names)) for key, value in parts):
        answer = "yes"
print(answer)
PY
}

check_updates() {
  local value waiting held old pid file list waits key unit next line
  local -A is

  stage "All packages are up to date"
  value=$(apt-config dump 2>&1 > /dev/null | grep -m 1 '^E: ')
  [[ -z $value ]] ||
    fail "\`apt\` cannot read one of its settings, so at the moment it cannot install anything. This is its error message: \`${value#E: }\`"
  value=$(pgrep -x 'apt|apt-get|dpkg' | head -n 1)
  [[ -z $value ]] || fail "\`$(ps -o comm= -p "$value")\` is still working, as the process $value. Wait until it has finished, and check again."
  value=$(dpkg-query -W -f '${db:Status-Abbrev}|${Package}\n' | awk -F '|' '$1 !~ /^(ii|hi|rc|un|pn) *$/ { print $2 }')
  [[ -z $value ]] ||
    fail "An installation was interrupted, so $(wc -l <<< "$value") packages are not completely installed. One of them is \`$(head -n 1 <<< "$value")\`. Run \`sudo dpkg --configure -a\` to finish the work."
  apt-cache policy | grep -q /srv/mirror ||
    fail "\`apt\` has no list of the packages in the source, so it does not know which updates there are. Run \`sudo apt update\`."
  waiting=$(apt list --upgradable 2>/dev/null | sed -n 's|/.*||p' | sort)
  held=$(apt-mark showhold | sort)
  value=$(comm -12 <(echo "$held") <(echo "$waiting") | head -n 1)
  if [[ -n $waiting && $(comm -13 <(echo "$held") <(echo "$waiting")) ]]; then
    line=$(grep -m 1 -xE 'openssl|sudo|openssh-server' <<< "$waiting" || head -n 1 <<< "$waiting")
    value=$(wc -l <<< "$waiting")
    ((value > 1)) && line="$value packages, and one of them is \`$line\`" || line="the package \`$line\`"
    fail "There are still updates for $line. Run \`sudo apt upgrade\`, and wait until it has finished.$(
      grep -qs '^Upgrade:' /var/log/apt/history.log || echo " If you have already done this, you have probably reloaded the page since then. This brings gull back to the state at the beginning of the lesson.")"
  elif [[ -n $waiting ]]; then
    fail "There is an update for \`$value\`, but this package is still on hold, so nobody installs the update. Release it with \`sudo apt-mark unhold $value\`, and then start the automatic update with \`sudo systemctl start apt-daily-upgrade\`."
  fi
  [[ -z $held ]] || fail "\`$(head -n 1 <<< "$held")\` is up to date, but it is still on hold. So it would not get its next update. Release it with \`sudo apt-mark unhold $(head -n 1 <<< "$held")\`."

  stage "No program uses an old file any more"
  old=$(outdated)
  while read -r pid file; do
    # Its process may have ended since.
    [[ -n $pid && -e /proc/$pid ]] || continue
    case $(ps -o comm= -p "$pid") in
      systemd-logind) waits=$pid ;;
      sshd-*) fail "Somebody is logged in over SSH since before the upgrade. The process $pid of this connection still uses the old \`$file\`. Log out and in again." ;;
      *) [[ $pid == 1 ]] || list+="${list:+, }$(called "$pid")" ;;
    esac
  done <<< "$old"
  file=$(awk 'NR == 1 { print $2 }' <<< "$old")
  if [[ $list == '`(sd-pam)`'* && $list != *,* ]]; then
    fail "The process $list still uses the old \`$file\`. It belongs to the \`systemd\` of your login. Run \`sudo systemctl restart user@1000\`."
  elif [[ -n $list ]]; then
    fail "These processes were started before the upgrade, and they still use old files, for example the old \`$file\`: $list$(
      grep -q '^1 ' <<< "$old" && echo ", and \`systemd\` itself (1)"). Restart their services, or restart the whole computer with \`sudo reboot\`.$(
      [[ ! -x /usr/sbin/needrestart ]] || echo " \`sudo needrestart -r l\` shows you the commands, but it does not run them.")"
  elif grep -q '^1 ' <<< "$old"; then
    fail "The services use the new files now, but the process 1, which is \`systemd\` itself, still uses the old \`$file\`. Run \`sudo systemctl daemon-reexec\`."
  fi

  stage "The settings of apt ask for updates every day"
  value=$(dpkg-query -W -f '${db:Status-Abbrev}' unattended-upgrades 2>/dev/null)
  [[ $value == ?i* ]] || fail "The package \`unattended-upgrades\` is not installed any more. It contains the program that installs the updates. Install it with \`sudo apt install unattended-upgrades\`."
  value=$(setting APT::Periodic::Enable)
  [[ ${value:-1} != 0 ]] || fail "The setting \`APT::Periodic::Enable\` is \`0\`. This switches off everything that \`apt\` does by itself. Look for it in the files in \`/etc/apt/apt.conf.d\`."
  for key in Update-Package-Lists Unattended-Upgrade; do
    value=$(setting APT::Periodic::$key)
    next=$(seconds "$value")
    ((next > 0)) || fail "The setting \`APT::Periodic::$key\` is \`${value:-(not set)}\`, which means never. It should be \`1\`, which means every day."
    ((next <= 86400)) || fail "The setting \`APT::Periodic::$key\` is \`$value\`, so this happens only every $((next / 86400)) days. It should be \`1\`, which means every day."
  done

  stage "Both timers are running"
  for unit in apt-daily.timer apt-daily-upgrade.timer; do
    while IFS='=' read -r key value; do is[$key]=$value; done < <(systemctl show -p ActiveState -p UnitFileState -p NextElapseUSecRealtime $unit)
    if [[ ${is[ActiveState]} != active ]]; then
      line="The timer \`$unit\` is \`${is[ActiveState]}\`, so nobody starts \`${unit%.timer}.service\`."
      [[ $(systemctl is-enabled unattended-upgrades.service 2>/dev/null) != enabled ]] ||
        line+=" You have enabled \`unattended-upgrades.service\`, but in spite of its name this service does something else: it waits until the computer is switched off, so that a running update is not interrupted."
      [[ ${is[UnitFileState]} != enabled ]] || line+=" It is enabled, so it will start with the computer, but it is not running now."
      fail "$line Run \`sudo systemctl enable --now $unit\`."
    fi
    [[ ${is[UnitFileState]} == enabled ]] || fail "The timer \`$unit\` is running now, but it would not start with the computer, because it is \`${is[UnitFileState]}\`. Run \`sudo systemctl enable $unit\`."
    # Empty while the service is working. Then the timer has no next time yet.
    next=${is[NextElapseUSecRealtime]}
    next=$(date -d "${next:-now}" +%s)
    ((next - $(date +%s) <= 2 * 86400)) || fail "The timer \`$unit\` is running, but its next start is only on $(date -d "@$next" '+%-d %B %Y at %H:%M'). It should start every day."
  done

  stage "Updates from the source of gull are allowed"
  value=$(allowed)
  case $value in
    broken*) fail "\`unattended-upgrade\` cannot read the pattern \`${value#broken }\` and stops with an error. Each part of a pattern has the form \`keyword=value\`, for example \`origin=Course\`." ;;
    no*)
      line=$(apt-config dump 2>&1 | sed -n "s/^N: Ignoring file '\([^']*\)'.*/\1/p" | head -n 1)
      [[ -z $line ]] || fail "\`apt\` ignores the file \`/etc/apt/apt.conf.d/$line\` because of its name. The name should have no dot, or it should end in \`.conf\`."
      line=$(grep -lis '^[^/#]*course' /etc/apt/apt.conf.d/* /etc/apt/apt.conf | head -n 1)
      fail "The origin of the source of gull is \`$(sed -n 's/^Origin: //p' /srv/mirror/InRelease)\`, but the program accepts only these patterns: ${value#no }.${line:+ There is something similar in \`$line\`, but it is not exactly the same. Capital letters matter here.}"
      ;;
  esac

  [[ -z $waits ]] || note "\`systemd-logind\` (process $waits) still uses the old library. This is all right. It gets the new one when gull is restarted the next time."
  note "The next automatic update starts on $(date -d "@$next" '+%-d %B at %H:%M')."
}
