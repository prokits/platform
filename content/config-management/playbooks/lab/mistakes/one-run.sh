# fails at: The last run has changed nothing
# Only one run. It has changed gull, so nobody knows yet whether a second one would do it again.
# on: desk
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"
# on: gull
let_in "$PUBLIC"
# on: desk
cd "$HOME_L/station" || exit 1
as "$L" tee site.yml > /dev/null <<'END'
- name: Weather station
  hosts: servers
  become: true
  gather_facts: false
  tasks:
    - name: The team has a shared directory
      file:
        path: /srv/team
        state: directory
        owner: root
        group: devs
        mode: "3775"

    - name: The settings of the station are correct
      copy:
        src: files/station.conf
        dest: /etc/station/station.conf
        mode: "0644"

    - name: The program ncdu is installed
      apt:
        name: ncdu
        state: present

    - name: Old readings are archived every night
      systemd_service:
        name: station-archive.timer
        state: started
        enabled: true
END
rm -f /run/mistake.done
setsid bash -c 'runuser -u "$0" -- env HOME="$1" ansible-playbook site.yml > /run/mistake.txt 2>&1 < /dev/null; touch /run/mistake.done' "$L" "$HOME_L" > /dev/null 2>&1 < /dev/null &
# on: desk
wait_for 80 test -e /run/mistake.done || true
# on: desk
wait_for 80 test -e /run/mistake.done || true
# on: desk
wait_for 80 test -e /run/mistake.done
