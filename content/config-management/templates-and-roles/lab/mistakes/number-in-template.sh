# fails at: Ansible makes station.conf from your template
# The new value is written into the template itself, so every station would get it.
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
as "$L" sed -i "s/^interval_s = .*/interval_s = 5/" templates/station.conf.j2
