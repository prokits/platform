# The number of the update that broke sudo for some, from the list of changes in the package that waits. Its newest entry
# names it.
answer_regression() {
  local version
  version=$(dpkg-deb --fsys-tarfile /srv/mirror/pool/sudo_*.deb |
    tar -xO ./usr/share/doc/sudo/changelog.Debian.gz | zcat |
    sed -n '2,/^ --/p' | grep -o '1\.9\.[^ ]*+deb13u[0-9]*' | head -n 1)
  printf '%s\n' "${version#*+}" "$version" "+${version#*+}" "${version##*deb13}" "${version##*deb13u}"
}

# The processes that have the C library in memory.
answer_clib() {
  grep -ls 'libc\.so\.6' /proc/[0-9]*/maps | wc -l
}

# Every process that still works with a program or library whose file has been replaced: its number and the file's name.
# "x" is memory with code in it. What programs delete themselves is elsewhere, in /tmp, /var or /run.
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

  stage "No package waits for an update"
  value=$(apt-config dump 2>&1 > /dev/null | grep -m 1 '^E: ')
  [[ -z $value ]] ||
    fail "\`apt\` cannot read its own settings, so nothing can be installed or updated on gull. It says: \`${value#E: }\`"
  value=$(pgrep -x 'apt|apt-get|dpkg' | head -n 1)
  [[ -z $value ]] || fail "\`$(ps -o comm= -p "$value")\` is still at work, as process $value."
  value=$(dpkg-query -W -f '${db:Status-Abbrev}|${Package}\n' | awk -F '|' '$1 !~ /^(ii|hi|rc|un|pn) *$/ { print $2 }')
  [[ -z $value ]] ||
    fail "An installation was interrupted. $(wc -l <<< "$value") packages are only half set up, \`$(head -n 1 <<< "$value")\` among them."
  apt-cache policy | grep -q /srv/mirror ||
    fail "\`apt\` has no list of what gull's source offers, so it cannot say what is new."
  waiting=$(apt list --upgradable 2>/dev/null | sed -n 's|/.*||p' | sort)
  held=$(apt-mark showhold | sort)
  value=$(comm -12 <(echo "$held") <(echo "$waiting") | head -n 1)
  if [[ -n $waiting && $(comm -13 <(echo "$held") <(echo "$waiting")) ]]; then
    line=$(grep -m 1 -xE 'openssl|sudo|openssh-server' <<< "$waiting" || head -n 1 <<< "$waiting")
    value=$(wc -l <<< "$waiting")
    ((value > 1)) && line="$value, \`$line\` among them" || line="\`$line\`"
    fail "\`apt list --upgradable\` still names $line.$(
      grep -qs '^Upgrade:' /var/log/apt/history.log || echo " So far no upgrade has run: \`/var/log/apt/history.log\` has none.")"
  elif [[ -n $waiting ]]; then
    fail "\`$value\` is held at \`$(dpkg-query -W -f '${Version}' "$value")\`, and gull's source has a newer one. Neither an upgrade of yours nor an automatic one touches a package that is held."
  fi
  [[ -z $held ]] || fail "\`$(head -n 1 <<< "$held")\` is up to date, but it is still held. Its next update will not come."

  stage "No program works with a file that was replaced"
  old=$(outdated)
  while read -r pid file; do
    # Its process may have ended since.
    [[ -n $pid && -e /proc/$pid ]] || continue
    case $(ps -o comm= -p "$pid") in
      systemd-logind) waits=$pid ;;
      sshd-*) fail "A login by SSH, process $pid, is from before the upgrade and still has the old \`$file\` in memory. It keeps it until it ends." ;;
      *) [[ $pid == 1 ]] || list+="${list:+, }$(called "$pid")" ;;
    esac
  done <<< "$old"
  file=$(awk 'NR == 1 { print $2 }' <<< "$old")
  if [[ $list == '`(sd-pam)`'* && $list != *,* ]]; then
    fail "$list still has the old \`$file\` in memory. It is the second process of \`user@1000.service\`, the systemd that looks after your login."
  elif [[ -n $list ]]; then
    fail "These have been running since before the upgrade and still have files in memory that no longer exist, such as the old \`$file\`: $list$(
      grep -q '^1 ' <<< "$old" && echo ", and \`systemd\` itself (1)").$(
      [[ ! -x /usr/sbin/needrestart ]] || echo " \`needrestart\` is there and finds them too, but to list them restarts nothing.")"
  elif grep -q '^1 ' <<< "$old"; then
    fail "The services have the new files, but process 1 has not: \`systemd\` itself still works with the old \`$file\`. Its number and its age are those of the start of gull."
  fi

  stage "The settings ask for updates every day"
  value=$(dpkg-query -W -f '${db:Status-Abbrev}' unattended-upgrades 2>/dev/null)
  [[ $value == ?i* ]] || fail "The package \`unattended-upgrades\` is not installed any more. It has the program that does the work."
  value=$(setting APT::Periodic::Enable)
  [[ ${value:-1} != 0 ]] || fail "\`APT::Periodic::Enable\` is \`0\`. That switches off everything that \`apt\` does by itself."
  for key in Update-Package-Lists Unattended-Upgrade; do
    value=$(setting APT::Periodic::$key)
    next=$(seconds "$value")
    ((next > 0)) || fail "\`APT::Periodic::$key\` is \`${value:-not set}\`. For \`apt\` that means never."
    ((next <= 86400)) || fail "\`APT::Periodic::$key\` is \`$value\`: once in $((next / 86400)) days."
  done

  stage "Both timers are on, now and after the next start"
  for unit in apt-daily.timer apt-daily-upgrade.timer; do
    while IFS='=' read -r key value; do is[$key]=$value; done < <(systemctl show -p ActiveState -p UnitFileState -p NextElapseUSecRealtime $unit)
    if [[ ${is[ActiveState]} != active ]]; then
      line="\`$unit\` is \`${is[ActiveState]}\`, so nothing starts \`${unit%.timer}.service\`."
      [[ $(systemctl is-enabled unattended-upgrades.service 2>/dev/null) != enabled ]] ||
        line+=" \`unattended-upgrades.service\` is enabled, but its description is \`$(systemctl show -p Description --value unattended-upgrades.service)\`: it waits for gull to be switched off."
      [[ ${is[UnitFileState]} != enabled ]] || line+=" It is enabled for the next start of gull, and nobody has started it now."
      fail "$line"
    fi
    [[ ${is[UnitFileState]} == enabled ]] || fail "\`$unit\` is on now, but its unit file is \`${is[UnitFileState]}\`. After the next start of gull it is off."
    # Empty while the service is at work: then the timer has no next run yet.
    next=${is[NextElapseUSecRealtime]}
    next=$(date -d "${next:-now}" +%s)
    ((next - $(date +%s) <= 2 * 86400)) || fail "\`$unit\` is on, but its next run is only on $(date -d "@$next" '+%-d %B %Y at %H:%M')."
  done

  stage "Updates from gull's source are allowed"
  value=$(allowed)
  case $value in
    broken*) fail "\`unattended-upgrade\` stops with an error at the pattern \`${value#broken }\`. Each part of a pattern has the form \`keyword=value\`." ;;
    no*)
      line=$(apt-config dump 2>&1 | sed -n "s/^N: Ignoring file '\([^']*\)'.*/\1/p" | head -n 1)
      [[ -z $line ]] || fail "\`apt\` passes over \`/etc/apt/apt.conf.d/$line\`. It reads names without a dot, and names that end in \`.conf\`."
      line=$(grep -lis '^[^/#]*course' /etc/apt/apt.conf.d/* /etc/apt/apt.conf | head -n 1)
      fail "In gull's source stands \`Origin: $(sed -n 's/^Origin: //p' /srv/mirror/InRelease)\`, and none of these fits it: ${value#no }.${line:+ \`$line\` has something about it, but not in a way that fits.}"
      ;;
  esac

  [[ -z $waits ]] || note "\`systemd-logind\` ($waits) still has the old library. It gets the new one when gull starts the next time."
  note "The next upgrade starts by itself on $(date -d "@$next" '+%-d %B at %H:%M')."
}
