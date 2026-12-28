# fails at: Every task describes a state and not a step
# The package is updated whenever there is a new version.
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
        state: latest

    - name: Old readings are archived every night
      systemd_service:
        name: station-archive.timer
        state: started
        enabled: true
END
