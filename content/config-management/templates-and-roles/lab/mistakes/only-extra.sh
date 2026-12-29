# fails at: All servers of the group measure every five seconds
# The value was only given on the command line, with -e. The file on gull is right until the next run.
# on: desk
cd "$HOME_L/station" || exit 1
as "$L" tee site.yml > /dev/null <<'END'
- name: Weather station
  hosts: servers
  become: true
  gather_facts: false
  roles:
    - station
    - web
END
cd roles/station || exit 1
as "$L" mkdir -p templates defaults handlers
as "$L" mv files/station.conf templates/station.conf.j2
as "$L" sed -i -e "s/^station_name = .*/station_name = {{ inventory_hostname }}/" -e "s/^interval_s = .*/interval_s = {{ interval_s }}/" templates/station.conf.j2
as "$L" tee defaults/main.yml > /dev/null <<< "interval_s: 10"
as "$L" sed -i -e "/The settings of the station/,/tags/s/copy:/template:/" -e "s/src: station.conf$/src: station.conf.j2/" tasks/main.yml
as "$L" sed -i "s/^  tags: settings/  tags: settings\n  notify: Restart the station/" tasks/main.yml
as "$L" tee handlers/main.yml > /dev/null <<'END'
- name: Restart the station
  systemd_service:
    name: "{{ item }}"
    state: restarted
  loop:
    - station-collect.service
    - station-api.service
END
# on: gull
sed -i "s/^interval_s = .*/interval_s = 5/" /etc/station/station.conf
systemctl restart station-collect
