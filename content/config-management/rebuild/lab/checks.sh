# The project in seven parts. Each part has a check of its own, because one run of the whole playbook takes several minutes.
part=/var/lib/course/rebuild

# --- 1. The way to gull -------------------------------------------------------------------------------------------------------
check_reach() {
  tell HOST_KEY "$(cut -d ' ' -f 2 /etc/ssh/ssh_host_ed25519_key.pub)"
}

# on: desk
check_reach() {
  local file=$HOME_L/.ssh/known_hosts settings name keys
  stage "desk knows the new key of gull"
  settings=$(as "$L" ssh -G gull 2> /dev/null)
  ! grep -qE '^stricthostkeychecking (no|false|off)$' <<< "$settings" || fail "Your \`~/.ssh/config\` switches off the check of the host key for gull. Then \`ssh\` would not warn you if another computer answered in the place of gull. Remove the line \`StrictHostKeyChecking no\`, and accept the new key once instead."
  name=$(awk '$1 == "hostname" { print $2 }' <<< "$settings")
  keys=$(as "$L" ssh-keygen -F "$name" -f "$file" 2> /dev/null | grep -v '^#')
  [[ -n $keys ]] || fail "desk does not know any key for \`$name\` yet. Run \`ssh gull hostname\` on desk, compare the fingerprint with the one on gull, and answer with \`yes\`."
  grep -qF "$HOST_KEY" <<< "$keys" || fail "The file \`~/.ssh/known_hosts\` still contains the key of the old gull. Remove it with \`ssh-keygen -R $name\`, and log in again."
  stage "You can log in to gull with your key"
  key_opens || fail "Your SSH key has a passphrase, and no agent holds it. Ansible cannot type it for you, so run \`eval \$(ssh-agent)\` and \`ssh-add\` on desk."
  [[ $(log_in gull hostname 2> /dev/null) == gull ]] || fail "desk could not log in to gull. Run \`ssh gull hostname\` on desk, and read the message."
}

# --- 2. gull and its backups ----------------------------------------------------------------------------------------------------
# on: desk
check_backup() {
  local dir=$HOME_L/station file=/srv/backup/.ssh/authorized_keys line
  stage "The role \`backup\` has run"
  [[ -s $dir/gull-root.pub ]] || fail "The file \`~/station/gull-root.pub\` does not exist yet. The role \`backup\` creates it, so run \`ansible-playbook site.yml --tags backup\` in the directory \`~/station\`."
  stage "desk lets in the new gull, and not the old one"
  ! grep -q '^[^#]*AAAAC3NzaC1lZDI1NTE5AAAAIO+eG9yKpO7a8pLrfrTNP59NVXUV5SqC+WBkuV6l4BE7' $file || fail "The file \`$file\` still contains the key of the old gull. Somebody may have copied this key during the break-in, and with it they could delete your backups. Replace the line with the new key."
  line=$(grep -F "$(cut -d ' ' -f 1,2 "$dir/gull-root.pub")" $file | grep -v '^[[:space:]]*#' | head -n 1)
  [[ -n $line ]] || fail "The file \`$file\` does not contain the new key of gull. You find this key in \`~/station/gull-root.pub\`. If you have run the role again after a reload, gull has created another new key."
  [[ $line == *restrict* && $line == *internal-sftp* ]] || fail "The new key in \`$file\` has no limits, so with it, gull could log in to desk and run any command. The line has to begin with \`restrict,command=\"internal-sftp\"\`."
  tell GULL_KEY "$(cut -d ' ' -f 2 "$dir/gull-root.pub")"
}
# on: gull
check_backup() {
  local said
  stage "gull can read its backups"
  [[ -s /root/restic.env && -s /root/restic.pass ]] || fail "The files \`restic.env\` and \`restic.pass\` are missing in \`/root\` on gull. The role \`backup\` creates them. If you have reloaded the page, run the playbook again with \`--tags backup\`."
  [[ $(cut -d ' ' -f 2 /root/.ssh/id_ed25519.pub 2> /dev/null) == "$GULL_KEY" ]] || fail "The key of root on gull is not the one in \`~/station/gull-root.pub\` on desk. Run \`ansible-playbook site.yml --tags backup\` again, and then copy the new key into \`authorized_keys\`."
  said=$(cd /root && set -a && . ./restic.env && set +a && export HOME=/root && timeout 25 restic --no-lock snapshots 2>&1 < /dev/null) || fail "\`restic snapshots\` does not work on gull yet. Its last message is: $(tail -n 1 <<< "$said")"
  [[ $said == *2027-01-03* && $said == *2027-01-06* ]] || fail "\`restic\` works, but it does not list the backups of the old gull. Look at the address in \`/root/restic.env\`."
}

# --- 3. Accounts, logins, firewall ------------------------------------------------------------------------------------------------
# on: desk
check_base() {
  local file=$HOME_L/station/roles/base/tasks/main.yml
  has() { grep -v '^[[:space:]]*#' "$file" 2> /dev/null | grep -qE "$1"; }
  stage "The four missing tasks are in the role \`base\`"
  has '\bamara\b.*' && has '\btomas\b' || fail "The file \`roles/base/tasks/main.yml\` does not contain a task for the accounts of Amara and Tomas yet. The module is \`user\`."
  has '/srv/team' || fail "The file \`roles/base/tasks/main.yml\` does not contain a task for the directory \`/srv/team\` yet. You have written this task before, in the first playbook."
  has '/etc/nftables\.conf' || fail "The file \`roles/base/tasks/main.yml\` does not contain a task that copies the rules of the firewall to \`/etc/nftables.conf\` yet."
  has 'name:[[:space:]]*"?nftables(\.service)?"?[[:space:]]*$' || fail "The file \`roles/base/tasks/main.yml\` does not contain a task for the service \`nftables\` yet. Without this service, nobody loads the rules when gull starts."
}
# on: gull
check_base() {
  local who number said
  stage "Amara and Tomas have an account with their old number"
  while read -r who number; do
    id "$who" > /dev/null 2>&1 || fail "There is no account \`$who\` on gull. Run \`ansible-playbook site.yml --tags base\`."
    [[ $(id -u "$who") == "$number" ]] || fail "The account \`$who\` has the number $(id -u "$who") on gull, but on the old gull it was $number. The files in the backup belong to a number and not to a name. Remove the account with \`sudo userdel -r $who\`, add the line with \`uid\` to your task, and run the role again."
    [[ " $(id -Gn "$who") " == *' devs '* ]] || fail "The account \`$who\` is not a member of the group \`devs\`. The module \`user\` has the setting \`groups\` for this."
  done <<< $'amara 1002\ntomas 1003'
  stage "The team has its directory"
  [[ -d /srv/team ]] || fail "The directory \`/srv/team\` does not exist on gull yet."
  [[ $(owner /srv/team) == root:devs && $(mode /srv/team) == 3775 ]] || fail "The directory \`/srv/team\` belongs to \`$(owner /srv/team)\` and has the mode $(mode /srv/team). It should belong to \`root:devs\` and have the mode 3775."
  stage "Only the right people can log in"
  said=$(sshd -T 2> /dev/null)
  [[ $said == *'passwordauthentication no'* && $said == *'allowgroups ssh-users'* && $said == *'permitrootlogin no'* ]] || fail "The SSH server does not have the settings from the file \`00-station.conf\`. The task for it is already in the role \`base\`, so run the role once more, up to the end."
  [[ " $(id -Gn "$L") " == *' ssh-users '* ]] || fail "You are not a member of the group \`ssh-users\`, so you will not be able to log in to gull again. Run the role \`base\` once more before you close your connection."
  sudo -l -U amara 2> /dev/null | grep -q 'restart station-collect.service' || fail "Amara may not restart the collector. The file \`/etc/sudoers.d/amara\` is missing on gull, or it has been changed."
  stage "The firewall is on"
  nft list ruleset 2> /dev/null | grep -q 'hook input.*policy drop' || fail "The firewall on gull has no rules at the moment. The task for the service \`nftables\` needs \`state: started\`."
  systemctl is-enabled -q nftables || fail "The firewall works now, but it will not start together with gull. The task for the service \`nftables\` needs \`enabled: true\`."
  probe tcp 22 silent "A computer that nobody knows gets an answer from the SSH server on gull, so the rules are not the ones from \`roles/base/files/nftables.conf\`."
}

# --- 4. The data ------------------------------------------------------------------------------------------------------------------
# on: gull
check_data() {
  local sum file now bad
  stage "The readings are complete"
  [[ -d $READINGS && -d /srv/archive ]] || fail "The readings are not on gull yet. They belong in \`$READINGS\` and in \`/srv/archive\`."
  while read -r sum file; do
    [[ -e /$file ]] || fail "The file \`/$file\` is missing. It is in the newest backup."
    # The collector may be at work again, so of today only what was there at half past three.
    if [[ $file == */2027-01-06.csv ]]; then now=$(awk -F, 'NR == 1 || $1 <= "2027-01-06T03:30:05Z"' "/$file" | sha256sum); else now=$(sha256sum "/$file"); fi
    [[ ${now%% *} == "$sum" ]] || fail "The file \`/$file\` is not the same as in the newest backup. Did you use an older snapshot? For the data, take the newest one."
  done < $part/sums
  stage "The files belong to the right accounts"
  bad=$(find "$READINGS" /srv/archive -type f ! -user 988 | head -n 1)
  [[ -z $bad ]] || fail "The file \`$bad\` belongs to \`$(stat -c %U "$bad")\`. The readings should belong to the number 988, which is the account \`station\`. \`restic restore\` sets the owner by itself if root runs it."
  [[ -e /srv/team/on-call.txt ]] || fail "The files of the team are missing in \`/srv/team\`. Restore this directory from the newest backup too."
  [[ $(stat -c %u /srv/team/on-call.txt) == 1002 ]] || fail "The file \`/srv/team/on-call.txt\` belongs to the number $(stat -c %u /srv/team/on-call.txt), but it should belong to Amara, who has the number 1002."
  stage "Nothing else comes from the old gull"
  ! getent passwd pat > /dev/null || fail "The old account \`pat\` is back, because the directory \`/etc\` has been restored as well. The settings, the accounts and the keys of the old gull should not come back. Reload this page to get an empty gull again, and restore only the three directories with the data."
  [[ ! -e /usr/local/bin/disk-report ]] || fail "The program \`/usr/local/bin/disk-report\` of the old gull is back, so the directory \`/usr/local\` has been restored as well. Remove what you do not need from it. The programs of the station come later."
}

# --- 5. The station -----------------------------------------------------------------------------------------------------------------
# on: desk
check_station() {
  local role=$HOME_L/station/roles/station name file
  stage "The two programs are part of the role \`station\`"
  for name in station-api station-collect; do
    file=$(find "$role/files" -type f -name $name 2> /dev/null | head -n 1)
    [[ -s $file ]] || fail "The program \`$name\` is not in the directory \`~/station/roles/station/files\` yet. Copy it there from gull with \`scp\`."
    tell "$(tr a-z- A-Z_ <<< $name)" "$(sha "$file")"
  done
  grep -v '^[[:space:]]*#' "$role/tasks/main.yml" 2> /dev/null | grep -q '/usr/local/bin' || fail "The role \`station\` has no task that copies the programs to \`/usr/local/bin\` on gull. If you copy them by hand, they will be missing again on the next new server."
}
# on: gull
check_station() {
  local sum file name want last
  stage "The programs are from before the break-in"
  while read -r sum file; do
    name=${file##*/}
    want=$STATION_API; [[ $name == station-api ]] || want=$STATION_COLLECT
    [[ $want == "$sum" ]] || fail "The program \`$name\` on desk is not the one from the backup of 3 January. It may be the program that somebody has changed. Restore both programs from the oldest snapshot, and copy them to desk again."
  done < $part/programs
  stage "Ansible has copied them to gull"
  while read -r sum file; do
    [[ -e /$file ]] || fail "The program \`/$file\` is not on gull yet. Run \`ansible-playbook site.yml --tags station\`."
    [[ $(sha "/$file") == "$sum" ]] || fail "The program \`/$file\` on gull is not the same as the one on desk. Run \`ansible-playbook site.yml --tags station\` again."
    [[ -x /$file ]] || fail "The program \`/$file\` cannot be started, because it is not executable. The task needs the line \`mode: \"0755\"\`."
  done < $part/programs
  stage "The station is working again"
  for name in station-api.service station-collect.service station-archive.timer; do
    [[ $(unit_state $name) == active ]] || fail "\`$name\` is not running on gull. \`systemctl status $name\` shows you the reason. If the programs were missing before, run the role once more."
    systemctl is-enabled -q $name || fail "\`$name\` is running, but it will not start together with gull."
  done
  last=$(tail -n 1 "$READINGS/$(date +%F).csv" 2> /dev/null | cut -d , -f 1)
  (($(date +%s) - $(date -d "${last:-2000-01-01}" +%s) < 90)) || fail "The collector is running, but it has not stored a reading in the last minute. \`sudo journalctl -u station-collect -n 5\` shows you what it says."
  [[ $(curl -s -m 5 http://127.0.0.1:8080/latest) == *wind* ]] || fail "The API does not answer on port 8080. \`sudo journalctl -u station-api -n 5\` shows you what it says."
}

# --- 6. The website --------------------------------------------------------------------------------------------------------------------
# on: gull
check_web() {
  local dir=/etc/nginx/tls
  stage "The website has a new key and a certificate for it"
  [[ -s $dir/gull.key ]] || fail "There is no private key in the file \`$dir/gull.key\` on gull yet."
  (($(stat -c %Y $dir/gull.key) >= $(date -d 2027-01-06 +%s))) || fail "The key in \`$dir/gull.key\` is from the old gull. Somebody may have copied it during the break-in, and then they could pretend to be gull. Create a new key, and a new certificate for it."
  [[ $(stat -c %U:%a $dir/gull.key) == root:600 ]] || fail "The private key belongs to \`$(stat -c %U $dir/gull.key)\` and has the mode $(mode $dir/gull.key). Only root should be able to read it, so the mode should be 600."
  [[ -s $dir/gull.crt ]] || fail "There is no certificate in the file \`$dir/gull.crt\` on gull yet. The build authority on desk signs your request, and then you copy the certificate to gull."
  [[ $(openssl pkey -in $dir/gull.key -passin pass: -pubout 2> /dev/null) == "$(openssl x509 -in $dir/gull.crt -noout -pubkey 2> /dev/null)" ]] || fail "The certificate in \`$dir/gull.crt\` does not belong to the key in \`$dir/gull.key\`. If you have created the key twice, create a new request too."
  stage "nginx is running"
  [[ $(unit_state nginx) == active ]] || fail "The service \`nginx\` is not running on gull. Run \`ansible-playbook site.yml --tags web\`. If nginx does not start, \`sudo nginx -t\` shows you the mistake."
}
# on: desk
check_web() {
  local name said
  stage "desk opens the page without a warning"
  for name in gull.station.internal gull; do
    said=$(as "$L" curl -q -sS -m 10 "https://$name/" 2>&1) || fail "\`curl https://$name/\` on desk says: $(tail -n 1 <<< "$said" | cut -c 1-160)"
    [[ $said == *'Weather station'* ]] || fail "\`https://$name/\` shows a different page, and not the one of the weather station."
  done
  [[ $(as "$L" curl -q -s -m 10 https://gull.station.internal/api/latest) == *wind* ]] || fail "The page is there, but it gets no readings: \`https://gull.station.internal/api/latest\` does not answer. Is \`station-api\` running?"
  stage "Port 80 sends visitors to HTTPS"
  [[ $(as "$L" curl -q -s -m 10 -o /dev/null -w '%{redirect_url}' http://gull/) == https://gull/* ]] || fail "\`http://gull/\` does not send visitors to the address with HTTPS. The site in \`roles/web/files\` does this, so run the role \`web\` again."
}

# --- 7. Everything ------------------------------------------------------------------------------------------------------------------------
# on: desk
check_whole() {
  local dir=$HOME_L/station file
  cd "$dir" 2> /dev/null || cd "$HOME_L"
  python3 - <<'PY' || return 0
import os, re, sys, time
def stage(title): print(f"\x01S{title}")
def fail(message):
    print(f"\x01F{message}")
    sys.exit(1)
stage("The last run contains all four roles")
# One run has one process number, and ends with a line of numbers.
runs, seen = [], {}
if os.path.exists("ansible.log"):
    for line in open("ansible.log", encoding="utf-8", errors="replace"):
        head = re.match(r"(\d{4}-\d\d-\d\d \d\d:\d\d:\d\d),\d+ p=(\d+) \S+ n=ansible \w+\| (.*)", line)
        if not head: continue
        when, process, rest = head.groups()
        role = re.match(r"TASK \[(\w+) : ", rest)
        if role: seen.setdefault(process, set()).add(role[1])
        counts = re.match(r"gull\s*: (ok=.*)", rest)
        if counts:
            numbers = {key: int(value) for key, value in re.findall(r"(\w+)=(\d+)", counts[1])}
            runs.append((time.mktime(time.strptime(when, "%Y-%m-%d %H:%M:%S")), seen.pop(process, set()), numbers))
if not runs:
    fail("There is no run of your playbook in `~/station/ansible.log` yet.")
when, roles, numbers = runs[-1]
missing = [role for role in ("base", "backup", "station", "web") if role not in roles]
if missing:
    fail(f"The last run did not contain the role `{missing[0]}`. Run the whole playbook with `ansible-playbook site.yml`, without `--tags`.")
if numbers.get("unreachable") or numbers.get("failed"):
    fail("The last run stopped with an error. Read the message, correct the mistake, and run the whole playbook again.")
newest, name = max((os.path.getmtime(os.path.join(path, file)), os.path.join(path, file)) for top in ("roles", "group_vars") for path, _, files in os.walk(top) for file in files)
if when < int(newest):
    fail(f"You have changed the file `{name}` after the last complete run. Run the whole playbook once more, so that gull and your description are the same.")
PY
  stage "Your description is in git"
  repo() { as "$L" git -C "$dir" "$@" 2> /dev/null; }
  [[ -z $(repo log --all --format=%h -- vault.pass) ]] || fail "The file \`vault.pass\` is in one of your commits, so everybody who gets a copy of the repository can decrypt your password. Delete the directory \`~/station/.git\`, write \`vault.pass\` into \`.gitignore\`, and create the repository again."
  file=$(repo status --porcelain --untracked-files=all -- site.yml roles group_vars | head -n 1 | cut -c 4-)
  [[ -d $dir/.git && -z $file ]] || fail "The newest version of \`${file:-~/station}\` is not in a commit yet. Run \`git add .\`, and then \`git commit\` with a message."
}
# on: gull
check_whole() {
  local name
  stage "gull is complete"
  [[ $(id -u amara 2> /dev/null) == 1002 ]] || fail "There is no account \`amara\` with the number 1002 on gull. If you have just deleted it, run the whole playbook again."
  grep -qE '^units[[:space:]]*=[[:space:]]*metric' /etc/station/station.conf 2> /dev/null || fail "The settings in \`/etc/station/station.conf\` are not the ones from your description. Run the whole playbook again."
  for name in station-api.service station-collect.service station-archive.timer station-backup.timer nftables.service nginx.service; do
    [[ $(unit_state $name) == active ]] || fail "\`$name\` is not running on gull. Run the whole playbook again."
  done
  [[ $(curl -k -s -m 8 -H 'Host: gull' https://127.0.0.1/) == *'Weather station'* ]] || fail "nginx does not show the page of the weather station. Run the whole playbook again."
  name=$(systemctl --failed --plain --no-legend | awk '{ print $1; exit }')
  [[ -z $name ]] || fail "\`$name\` has failed on gull. \`systemctl status $name\` shows you the reason."
}
