# The whole project, as the last hints have it. Ansible needs about fifteen minutes for it here, and more on a busy computer, so it runs by
# itself, and the parts below wait for it.

# 1. gull has a new host key. The learner compares it with the one that gull shows on its own screen.
tell HOST_KEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
# on: desk
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"
known=$HOME_L/.ssh/known_hosts
for name in gull gull.station.internal 10.20.0.2; do as "$L" ssh-keygen -R "$name" -f "$known" > /dev/null 2>&1; done
echo "gull.station.internal $HOST_KEY" >> "$known"
# on: gull
let_in "$PUBLIC"

# 2. The accounts, the logins and the firewall.
# on: desk
cd "$HOME_L/station" || exit 1
# The four tasks that are missing in the role base, each at its place.
as "$L" python3 - <<'PY'
file = "roles/base/tasks/main.yml"
text = open(file).read()
accounts = """- name: Amara and Tomas have an account with their old numbers
  user:
    name: "{{ item.name }}"
    uid: "{{ item.uid }}"
    groups: devs
    shell: /bin/bash
  loop:
    - name: amara
      uid: 1002
    - name: tomas
      uid: 1003

- name: The team has a shared directory
  file:
    path: /srv/team
    state: directory
    owner: root
    group: devs
    mode: "3775"

"""
firewall = """
- name: The rules of the firewall are in place
  copy:
    src: nftables.conf
    dest: /etc/nftables.conf
    mode: "0755"
    validate: nft -c -f %s
  notify: Load the firewall

- name: The firewall is on
  systemd_service:
    name: nftables
    state: started
    enabled: true
"""
if "nftables.conf" not in text:
    text = text.replace("- name: learner may log in with SSH", accounts + "- name: learner may log in with SSH").rstrip("\n") + "\n" + firewall
open(file, "w").write(text)
PY

# 3. The programs of the station, as a task at the beginning of its role.
main=roles/station/tasks/main.yml
if ! grep -q '/usr/local/bin' $main; then
  grep -qs 'name: Restart the station' roles/station/handlers/main.yml || notify=no
  { cat <<'END'; echo; cat $main; } > /run/main.yml
- name: The programs of the station are in place
  copy:
    src: "{{ item }}"
    dest: /usr/local/bin/
    mode: "0755"
  loop:
    - station-api
    - station-collect
  notify: Restart the station
END
  [[ -z $notify ]] || sed -i '0,/^  notify: Restart the station$/{//d}' /run/main.yml
  as "$L" tee $main < /run/main.yml > /dev/null
fi

# 4. The order: what everything else needs comes first.
as "$L" tee site.yml > /dev/null <<'END'
- name: Weather station
  hosts: servers
  become: true
  gather_facts: false
  roles:
    - role: base
      tags: base
    - role: backup
      tags: backup
    - role: station
      tags: station
    - role: web
      tags: web
END

# play STEP ARGUMENTS…: run the playbook in the background, and say in a file how it ended.
cat > /run/play <<'END'
#!/bin/bash
step=$1; shift
cd /home/learner/station
date +%s > /run/play.$step.began
runuser -u learner -- env HOME=/home/learner ${AGENT:+SSH_AUTH_SOCK="$AGENT"} ansible-playbook site.yml "$@" > /run/play.$step.txt 2>&1 < /dev/null
echo $? > /run/play.$step
END
rm -f /run/play.*
AGENT=$(agent_socket) setsid bash /run/play one --tags base,backup > /dev/null 2>&1 < /dev/null &
# on: desk
wait_for 80 test -e /run/play.one || true
# on: desk
wait_for 80 test -e /run/play.one || true
# on: desk
wait_for 80 test -e /run/play.one || true
# on: desk
wait_for 80 test -e /run/play.one || true
# on: desk
wait_for 80 test -e /run/play.one || true
# on: desk
wait_for 80 test -e /run/play.one || true
# on: desk
wait_for 80 test -e /run/play.one || true
# on: desk
wait_for 80 test -e /run/play.one || true
[[ $(cat /run/play.one 2> /dev/null) == 0 ]] || { echo "Ansible has not finished base and backup:"; tail -n 20 /run/play.one.txt; exit 1; }
# desk lets in the new gull, and no longer the old one.
echo "restrict,command=\"internal-sftp\" $(cat "$HOME_L/station/gull-root.pub")" > /srv/backup/.ssh/authorized_keys

# 5. The data of last night, and the programs from before the break-in.
# on: gull
cd /root
set -a; . /root/restic.env; set +a
old=$(restic snapshots --json < /dev/null | jq -r '.[] | select(.time | startswith("2027-01-03")) | .short_id')
rm -rf /tmp/programs
restic restore "$old" --target /tmp/programs --include /usr/local/bin/station-api --include /usr/local/bin/station-collect < /dev/null > /dev/null || exit 1
tell API "$(base64 -w0 /tmp/programs/usr/local/bin/station-api)"
tell COLLECT "$(base64 -w0 /tmp/programs/usr/local/bin/station-collect)"
rm -r /tmp/programs
setsid -f bash -c 'restic restore latest --target / --include /srv/archive --include /srv/team --include /var/lib/station > /run/restored.txt 2>&1 < /dev/null; echo $? > /run/restored' > /dev/null 2>&1
# on: desk
cd "$HOME_L/station" || exit 1
base64 -d <<< "$API" | as "$L" tee roles/station/files/station-api > /dev/null
base64 -d <<< "$COLLECT" | as "$L" tee roles/station/files/station-collect > /dev/null
# on: gull
wait_for 80 test -e /run/restored || true
[[ $(cat /run/restored 2> /dev/null) == 0 ]] || { echo "restic has not restored the data:"; tail -n 5 /run/restored.txt; exit 1; }

# 6. A new key for the website, and a certificate from the authority on desk.
key=/etc/nginx/tls/gull.key
mkdir -p "${key%/*}"
(umask 077; openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out $key 2> /dev/null)
tell REQUEST "$(openssl req -new -key $key -subj /CN=gull.station.internal -addext 'subjectAltName=DNS:gull.station.internal,DNS:gull')"
# on: desk
tell CERTIFICATE "$(as "$L" openssl x509 -req -CA "$HOME_L/ca/ca.crt" -CAkey "$HOME_L/ca/ca.key" -days 90 -copy_extensions copy <<< "$REQUEST" 2> /dev/null)"
# on: gull
echo "$CERTIFICATE" > /etc/nginx/tls/gull.crt

# 7. The station and the website, and then everything once more: the second time nothing changes.
# on: desk
AGENT=$(agent_socket) setsid bash -c 'bash /run/play two --tags station,web && bash /run/play three' > /dev/null 2>&1 < /dev/null &
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
# on: desk
wait_for 80 test -e /run/play.three || true
[[ $(cat /run/play.two 2> /dev/null) == 0 && $(cat /run/play.three 2> /dev/null) == 0 ]] || { echo "Ansible has not finished:"; tail -n 20 /run/play.two.txt /run/play.three.txt; exit 1; }
grep -h -A 1 'PLAY RECAP' /run/play.*.txt

# 8. The description of gull is saved in git. The file .gitignore already leaves out the password of the vault and the log.
# on: desk
as "$L" git -C "$HOME_L/station" add .
as "$L" git -C "$HOME_L/station" commit -q -m "Everything that gull needs"
