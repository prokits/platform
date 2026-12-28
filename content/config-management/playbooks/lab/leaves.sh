# only a part: the playbook is written, but it has not been run, because that takes a minute or two
# gull as the playbook describes it. ncdu is left out: no later lesson needs it.
if [[ -d /srv/team && $(mode /srv/team) != 3775 ]]; then chmod 3775 /srv/team; fi
if [[ -e /etc/station/station.conf ]] && ! grep -qE '^units[[:space:]]*=[[:space:]]*metric' /etc/station/station.conf; then
  sed -i -E 's/^units[[:space:]]*=.*/units = metric/' /etc/station/station.conf
fi
if [[ -e /etc/systemd/system/station-archive.timer ]] && ! systemctl is-enabled -q station-archive.timer; then
  systemctl enable -q --now station-archive.timer
fi
# on: desk
give "$HOME_L/station/files/station.conf" <<'END'
# /etc/station/station.conf
# Settings for station-collect and station-api. See station-collect(8).
station_name = gull
sensor_device = /dev/ttyS1
sensor_baud = 9600
interval_s = 10
data_dir = /var/lib/station/readings
keep_days = 30
gale_kn = 34
units = metric
api_listen = 127.0.0.1:8080
END
give "$HOME_L/station/site.yml" <<'END'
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
