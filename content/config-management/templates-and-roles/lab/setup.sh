# after: networking/dns networking/ports-and-sockets ssh/ssh-basics ssh/ssh-keys web-and-tls/nginx web-and-tls/https config-management/ansible-basics config-management/playbooks
# Two roles for desk. `web` is finished. `station` works too, but it only copies its settings, and it restarts nothing:
# this is where the learner goes on. Each role is given once, so nothing that the learner has moved or changed comes back.
# on: desk
dir=$HOME_L/station
roles=$dir/roles
if [[ ! -e $roles/station/tasks/main.yml ]]; then
  for part in "$roles" "$roles/station" "$roles/station/files" "$roles/station/files/api" "$roles/station/files/archive" "$roles/station/files/collect" "$roles/station/tasks"; do [[ -d $part ]] || install -d -o "$L" -g "$L" "$part"; done
  give "$roles/station/files/10-cache.conf" <<'END'
cache_s = 5
END
  give "$roles/station/files/station-api.service" <<'END'
[Unit]
Description=Weather station API

[Service]
ExecStart=/usr/local/bin/station-api
ExecReload=/bin/kill -HUP $MAINPID
User=station
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
END
  give "$roles/station/files/station-archive.service" <<'END'
[Unit]
Description=Archive old weather readings

[Service]
Type=oneshot
User=station
ExecStart=/usr/local/bin/station-collect --archive
END
  give "$roles/station/files/station-archive.timer" <<'END'
[Unit]
Description=Archive old weather readings every night

[Timer]
OnCalendar=*-*-* 00:05:00
Persistent=true

[Install]
WantedBy=timers.target
END
  give "$roles/station/files/station-collect.service" <<'END'
[Unit]
Description=Weather station collector

[Service]
ExecStart=/usr/local/bin/station-collect
User=station
SupplementaryGroups=dialout
Restart=always
RestartSec=2

[Install]
WantedBy=multi-user.target
END
  give "$roles/station/files/station.conf" <<'END'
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
  give "$roles/station/files/api/sandbox.conf" <<'END'
[Service]
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
IPAddressDeny=any
IPAddressAllow=localhost
NoNewPrivileges=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
RestrictNamespaces=yes
MemoryMax=32M
END
  give "$roles/station/files/archive/disk.conf" <<'END'
[Unit]
RequiresMountsFor=/srv/archive
END
  give "$roles/station/files/collect/sandbox.conf" <<'END'
[Service]
ProtectSystem=strict
ReadWritePaths=/var/lib/station/readings
ProtectHome=yes
PrivateTmp=yes
DeviceAllow=/dev/ttyS1
PrivateNetwork=yes
NoNewPrivileges=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
RestrictNamespaces=yes
MemoryMax=32M
END
  give "$roles/station/tasks/main.yml" <<'END'
# The weather station: its account, its directories, its settings and its services.

- name: The group station exists
  group:
    name: station
    gid: 988
    system: true

# On gull, station has always had the number 988. The files in the backups belong to this number.
- name: The account station exists
  user:
    name: station
    uid: 988
    group: station
    system: true
    shell: /usr/sbin/nologin
    create_home: false

- name: The directories for the settings and the units exist
  file:
    path: "{{ item }}"
    state: directory
    owner: root
    group: root
    mode: "0755"
  loop:
    - /etc/station
    - /etc/station/api.d
    - /etc/systemd/system/station-api.service.d
    - /etc/systemd/system/station-collect.service.d
    - /etc/systemd/system/station-archive.service.d
    - /var/lib/station

- name: The directories for the readings exist
  file:
    path: "{{ item }}"
    state: directory
    owner: station
    group: station
    mode: "0755"
  loop:
    - /var/lib/station/readings
    - /srv/archive

- name: The settings of the station are correct
  copy:
    src: station.conf
    dest: /etc/station/station.conf
    mode: "0644"
  tags: settings

- name: The API keeps each answer for a few seconds
  copy:
    src: 10-cache.conf
    dest: /etc/station/api.d/10-cache.conf
    mode: "0644"

- name: The units of the station are in place
  copy:
    src: "{{ item }}"
    dest: /etc/systemd/system/
    mode: "0644"
  loop:
    - station-api.service
    - station-collect.service
    - station-archive.service
    - station-archive.timer

- name: The services are in a sandbox, and the archive needs its disk
  copy:
    src: "{{ item.file }}"
    dest: "/etc/systemd/system/{{ item.unit }}.d/"
    mode: "0644"
  loop:
    - file: api/sandbox.conf
      unit: station-api.service
    - file: collect/sandbox.conf
      unit: station-collect.service
    - file: archive/disk.conf
      unit: station-archive.service

- name: The services and the timer are running
  systemd_service:
    name: "{{ item }}"
    state: started
    enabled: true
    daemon_reload: true
  loop:
    - station-api.service
    - station-collect.service
    - station-archive.timer
END
fi
if [[ ! -e $roles/web/tasks/main.yml ]]; then
  for part in "$roles" "$roles/web" "$roles/web/files" "$roles/web/files/station" "$roles/web/handlers" "$roles/web/tasks"; do [[ -d $part ]] || install -d -o "$L" -g "$L" "$part"; done
  give "$roles/web/files/site" <<'END'
# Port 80 sends everybody on to the same address with HTTPS.
server {
    listen 80;
    server_name gull.station.internal gull;
    return 301 https://$host$request_uri;
}

# The weather station: its page, and its API below /api/.
server {
    listen 443 ssl;
    server_name gull.station.internal gull;
    ssl_certificate     /etc/nginx/tls/gull.crt;
    ssl_certificate_key /etc/nginx/tls/gull.key;

    root /var/www/station;
    index index.html;

    location /api/ {
        proxy_pass http://127.0.0.1:8080/;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
END
  give "$roles/web/files/station/index.html" <<'END'
<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Weather station gull</title>
<link rel="stylesheet" href="style.css">
<h1>Weather station gull</h1>
<p id="latest">no data</p>
<script src="status.js"></script>
</html>
END
  give "$roles/web/files/station/status.js" <<'END'
// Ask for the newest reading every ten seconds.
async function update() {
  const box = document.getElementById("latest");
  try {
    const reading = await (await fetch("/api/latest")).json();
    box.textContent = `Wind ${reading.wind_kn} knots, gusts ${reading.gust_kn}, at ${reading.time}`;
  } catch {
    box.textContent = "no data";
  }
}
update();
setInterval(update, 10000);
END
  give "$roles/web/files/station/style.css" <<'END'
body { font: 1.2rem/1.5 system-ui, sans-serif; margin: 3rem; }
END
  give "$roles/web/handlers/main.yml" <<'END'
- name: Reload nginx
  systemd_service:
    name: nginx
    state: reloaded
END
  give "$roles/web/tasks/main.yml" <<'END'
# The web server, with the page of the station and the way to its API.
# The key and the certificate in /etc/nginx/tls do not come from here, because the key must never leave the server.

- name: nginx is installed
  apt:
    name: nginx
    state: present

- name: The page is in place
  copy:
    src: station/
    dest: /var/www/station/
    mode: "0644"
    directory_mode: "0755"

- name: The directory for the certificate exists
  file:
    path: /etc/nginx/tls
    state: directory
    mode: "0755"

- name: The site of the station is correct
  copy:
    src: site
    dest: /etc/nginx/sites-available/station
    mode: "0644"
  notify: Reload nginx

- name: The site of the station is switched on
  file:
    src: ../sites-available/station
    dest: /etc/nginx/sites-enabled/station
    state: link
  notify: Reload nginx

- name: The example site of Debian is switched off
  file:
    path: /etc/nginx/sites-enabled/default
    state: absent
  notify: Reload nginx

- name: nginx is running
  systemd_service:
    name: nginx
    state: started
    enabled: true
END
fi

# The vault: the password that opens it, a value in it, and the line in the settings that names the password's file.
[[ -d $dir/group_vars ]] || install -d -o "$L" -g "$L" "$dir/group_vars"
give "$dir/vault.pass" 600 <<< 'the lighthouse has a new lamp'
if ! grep -qs '^restic_password:' "$dir/group_vars/servers.yml"; then
  [[ -e $dir/group_vars/servers.yml ]] || install -o "$L" -g "$L" -m 644 /dev/null "$dir/group_vars/servers.yml"
  cat >> "$dir/group_vars/servers.yml" <<'END'
# Values for all servers of the group. The password belongs to the backups of lesson 15.3.
restic_password: !vault |
          $ANSIBLE_VAULT;1.1;AES256
          31396639653161316438303530633633613766656161363065653536343930393261643563366230
          6130303231313430393036313065633966363536653064350a346530616236633432383661663137
          32376230393635633465643736623864616330393837626234353566626431346262643833343034
          3466623932646230360a393764333239376235303230313264323534323365633934376639373339
          32666164376265656263386239326133393366356264666638363463346566353765373461643763
          3266363834616336626364613236343964356461363965373935
END
fi
grep -q '^vault_password_file' "$dir/ansible.cfg" || sed -i '0,/^\[defaults\]/s//[defaults]\nvault_password_file = vault.pass/' "$dir/ansible.cfg"
