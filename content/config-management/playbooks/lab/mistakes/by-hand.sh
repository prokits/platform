# fails at: A task describes the package ncdu
# gull is right, but it was repaired by hand. The playbook does not know about it.
chmod 3775 /srv/team
sed -i 's/^units = .*/units = metric/' /etc/station/station.conf
systemctl enable -q --now station-archive.timer
apt-get install -y -qq ncdu > /dev/null 2>&1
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
END
