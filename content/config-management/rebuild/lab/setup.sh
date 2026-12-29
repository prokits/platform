# after: config-management/ansible-basics config-management/templates-and-roles
# The morning after: gull has been installed anew and is empty. What a reload takes away comes back here, and nothing else does.
#
#   gull  learner's key from desk, so that the first login works. Everything else is the learner's work.
#   desk  The account backup-gull and the repository of the old gull, /srv/backup/gull, with the four nights that
#         lab/blank/repository.sh has made. The authority of 13.4 in ~/ca and desk's trust in it. The host key of the
#         old gull in ~/.ssh/known_hosts. And in ~/station, which 16.3 has left, the finished role backup and the role base,
#         in which four tasks are missing.
#
# The repository comes over the network from gull's disk, because only this lesson uses that disk.
part=/var/lib/course/rebuild
tell HOST_KEY "$(cut -d ' ' -f 1,2 /etc/ssh/ssh_host_ed25519_key.pub)"
setsid -f timeout 50 nc -N -l 10.20.0.2 4273 < $part/gull.tar > /dev/null 2>&1
for _ in {1..50}; do [[ -z $(ss -Hltn 'sport = 4273') ]] || break; sleep 0.1; done

# on: desk
# --- The way to gull ----------------------------------------------------------------------------------------------------------
dir=$HOME_L/.ssh
key=$dir/id_ed25519
[[ -d $dir ]] || install -d -o "$L" -g "$L" -m 700 "$dir"
[[ -e $key ]] || as "$L" ssh-keygen -q -t ed25519 -N '' -C learner@desk -f "$key"
[[ -s $key.pub ]] || as "$L" ssh-keygen -y -P '' -f "$key" > "$key.pub" 2> /dev/null
chown "$L:$L" "$dir" "$key" "$key.pub"
chmod 700 "$dir"
chmod 600 "$key"
tell PUBLIC "$(cat "$key.pub")"
if ! grep -qsE '^[[:space:]]*Host[[:space:]].*gull' "$dir/config"; then
  [[ ! -s $dir/config ]] || echo >> "$dir/config"
  cat >> "$dir/config" <<'ENTRY'
# From lesson 12.2. What stands above comes first.
Host gull
    HostName gull.station.internal
    User learner
    IdentityFile ~/.ssh/id_ed25519
    IdentitiesOnly yes
    ControlMaster auto
    ControlPath ~/.ssh/%C
    ControlPersist 10m
ENTRY
  chown "$L:$L" "$dir/config"
  chmod 600 "$dir/config"
fi
# The key of the old gull, until the learner has accepted the new one.
old='ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIIbBqKd6s8f+sKs68zClG6RdzmN0bm+y/2h9i4B2dKRY'
known=$dir/known_hosts
[[ -e $known ]] || install -o "$L" -g "$L" -m 600 /dev/null "$known"
for name in $(printf '%s\n' "$(as "$L" ssh -G gull 2> /dev/null | awk '$1 == "hostname" { print $2 }')" gull gull.station.internal | sort -u); do
  found=$(as "$L" ssh-keygen -F "$name" -f "$known" 2> /dev/null | grep -v '^[@#]')
  [[ -z $found ]] || continue
  [[ -z $(tail -c 1 "$known") ]] || echo >> "$known"
  echo "$name $old" >> "$known"
done

# --- The backups of the old gull ------------------------------------------------------------------------------------------------
home=/srv/backup
if [[ ! -d $home/gull ]]; then
  id backup-gull > /dev/null 2>&1 || useradd --system --home-dir $home --shell /usr/sbin/nologin backup-gull
  install -d -o root -g root -m 755 $home $home/.ssh
  # The key of the old gull. Its other half was only there.
  echo 'restrict,command="internal-sftp" ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIO+eG9yKpO7a8pLrfrTNP59NVXUV5SqC+WBkuV6l4BE7 root@gull' > $home/.ssh/authorized_keys
  chmod 644 $home/.ssh/authorized_keys
  mkdir $home/gull.part
  nc 10.20.0.2 4273 | tar -C $home/gull.part -xf - && [[ -s $home/gull.part/config ]] || { rm -r $home/gull.part; echo "The backups of the old gull did not get to desk."; exit 1; }
  chown -R backup-gull:backup-gull $home/gull.part
  chmod 700 $home/gull.part
  mv $home/gull.part $home/gull
fi

# --- The authority of 13.4 --------------------------------------------------------------------------------------------------------
dir=$HOME_L/ca
[[ -d $dir ]] || install -d -o "$L" -g "$L" -m 700 "$dir"
half=$(as "$L" openssl pkey -in "$dir/ca.key" -passin pass: -pubout 2> /dev/null)
if [[ -z $half || $half != "$(openssl x509 -in "$dir/ca.crt" -noout -pubkey 2> /dev/null)" ]]; then
  for file in ca.key ca.crt; do [[ ! -e $dir/$file ]] || mv "$dir/$file" "$dir/$file.yours"; done
  as "$L" openssl req -x509 -newkey ec -pkeyopt ec_paramgen_curve:P-256 -noenc -days 3650 -subj '/CN=Station CA' \
    -addext 'keyUsage=critical,keyCertSign,cRLSign' -keyout "$dir/ca.key" -out "$dir/ca.crt" 2> /dev/null
fi
# What `update-ca-certificates` does for one new authority, without going through all the others again.
list=/etc/ssl/certs mine=/usr/local/share/ca-certificates/station-ca.crt n=0
install -m 644 "$dir/ca.crt" $mine
ln -sfn $mine $list/station-ca.pem
name=$(openssl x509 -in $mine -noout -hash)
while [[ -e $list/$name.$n && $(readlink $list/$name.$n) != station-ca.pem ]]; do n=$((n + 1)); done
ln -sfn station-ca.pem "$list/$name.$n"
grep -qF "$(sed -n 3p $mine)" $list/ca-certificates.crt || cat $mine >> $list/ca-certificates.crt

# --- The roles base and backup ---------------------------------------------------------------------------------------------------
# What the learner has written or changed stays. The roles station and web come from 16.3.
roles=$HOME_L/station/roles
for dir in "${roles%/*}" "$roles" "$roles"/{base,backup}; do [[ -d $dir ]] || install -d -o "$L" -g "$L" "$dir"; done
give "$roles/backup/files/report-failure" <<'END'
#!/bin/bash
# report-failure UNIT
# Everybody who logs in will see that this unit has failed.
mkdir -p /etc/motd.d
{
  echo "$1 failed on $(hostname), $(date '+%-d %B %H:%M')."
  echo "Its last messages:"
  journalctl -u "$1" -n 7 -o cat
  echo
} > "/etc/motd.d/$1"
END
give "$roles/backup/files/report-failure@.service" <<'END'
[Unit]
Description=Report that %i has failed

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/report-failure %i
END
give "$roles/backup/files/station-backup.service" <<'END'
[Unit]
Description=Backup of gull on desk
OnFailure=report-failure@%n.service

[Service]
Type=oneshot
User=root
EnvironmentFile=/root/restic.env
ExecStart=/usr/bin/restic backup \
    --exclude=/srv/archive/backup \
    /etc /srv/team /srv/archive \
    /usr/local /var/lib/station
ExecStart=/usr/bin/restic forget --prune \
    --keep-daily 7 --keep-weekly 4 \
    --keep-monthly 6
TimeoutStartSec=30min
END
give "$roles/backup/files/station-backup.timer" <<'END'
[Unit]
Description=Backup of gull on desk, every night

[Timer]
OnCalendar=03:30
Persistent=true

[Install]
WantedBy=timers.target
END
give "$roles/backup/files/restic.env" <<'END'
RESTIC_REPOSITORY=sftp:backup-gull@desk:/srv/backup/gull
RESTIC_PASSWORD_FILE=/root/restic.pass
END
give "$roles/backup/tasks/main.yml" <<'END'
- name: The program restic is installed
  apt:
    name: restic
    state: present

- name: root has a key for the backup account on desk
  user:
    name: root
    generate_ssh_key: true
    ssh_key_type: ed25519
    ssh_key_file: .ssh/id_ed25519
    ssh_key_comment: root@gull

- name: The public half of this key is on desk
  fetch:
    src: /root/.ssh/id_ed25519.pub
    dest: gull-root.pub
    flat: true

- name: root knows the host key of desk
  known_hosts:
    name: desk
    key: "desk {{ lookup('file', '/etc/ssh/ssh_host_ed25519_key.pub') }}"

- name: The password of the repository is on gull
  copy:
    content: "{{ restic_password }}\n"
    dest: /root/restic.pass
    mode: "0600"
  no_log: true

- name: restic knows where the repository is
  copy:
    src: restic.env
    dest: /root/restic.env
    mode: "0600"

- name: A script reports failures at the next login
  copy:
    src: report-failure
    dest: /usr/local/sbin/report-failure
    mode: "0755"

- name: The units of the backup are in place
  copy:
    src: "{{ item }}"
    dest: /etc/systemd/system/
    mode: "0644"
  loop:
    - report-failure@.service
    - station-backup.service
    - station-backup.timer

- name: The backup runs every night
  systemd_service:
    name: station-backup.timer
    state: started
    enabled: true
    daemon_reload: true
END
give "$roles/base/files/nftables.conf" <<'END'
#!/usr/sbin/nft -f
# From lesson 14.3: what may come in stands here, and the rest is dropped.

flush ruleset

table inet filter {
  set trusted {
    type ipv4_addr
    elements = { 10.20.0.3 }
  }

  chain input {
    type filter hook input priority filter; policy drop;

    # 1. What belongs to a connection that gull knows
    ct state vmap { established : accept, related : accept,
                    invalid : drop }

    # 2. What gull sends to itself
    iif "lo" accept

    # 3. Ping, up to five a second
    icmp type echo-request limit rate 5/second accept

    # 4. How neighbours find each other in IPv6
    icmpv6 type { nd-neighbor-solicit, nd-neighbor-advert,
                  nd-router-advert } accept

    # 5. SSH, for trusted computers only
    ip saddr @trusted tcp dport 22 accept

    # 6. The page, for everybody
    tcp dport { 80, 443 } accept

    # 7. Write down what is left, five lines a minute
    limit rate 5/minute log prefix "dropped: "
  }

  chain forward {
    type filter hook forward priority filter; policy drop;
  }
}
END
give "$roles/base/files/00-station.conf" <<'END'
# From lesson 14.4: who may log in to gull, and with what.
# sshd takes the first value that it reads, so this file has the
# first name.

# Keys only. The second line is another way to ask for the password.
PasswordAuthentication no
KbdInteractiveAuthentication no

# root not at all: log in as yourself, and use sudo.
PermitRootLogin no

# Nobody but the members of this group.
AllowGroups ssh-users
END
give "$roles/base/files/amara" <<'END'
# amara looks after the collector when nobody else is there.
# Without a password, because amara has none on gull.
Cmnd_Alias COLLECTOR = \
    /usr/bin/systemctl restart station-collect.service, \
    /usr/bin/journalctl -u station-collect.service --no-pager
amara ALL=(root) NOPASSWD: COLLECTOR
END
give "$roles/base/files/size.conf" <<'END'
[Journal]
SystemMaxUse=64M
END
give "$roles/base/files/time.conf" <<'END'
[Time]
NTP=10.20.0.1
END
give "$roles/base/handlers/main.yml" <<'END'
- name: Restart the journal
  systemd_service:
    name: systemd-journald
    state: restarted

- name: Restart the clock
  systemd_service:
    name: systemd-timesyncd
    state: restarted

- name: Reload the SSH server
  systemd_service:
    name: ssh
    state: reloaded

- name: Load the firewall
  systemd_service:
    name: nftables
    state: reloaded
END
give "$roles/base/tasks/main.yml" <<'END'
# What every server needs: small settings, accounts, logins, the firewall.

- name: The directories for the settings exist
  file:
    path: "/etc/systemd/{{ item }}"
    state: directory
    mode: "0755"
  loop:
    - journald.conf.d
    - timesyncd.conf.d

- name: The journal uses at most 64 MB
  copy:
    src: size.conf
    dest: /etc/systemd/journald.conf.d/size.conf
    mode: "0644"
  notify: Restart the journal

- name: The clock follows the server of this network
  copy:
    src: time.conf
    dest: /etc/systemd/timesyncd.conf.d/station.conf
    mode: "0644"
  notify: Restart the clock

- name: The groups exist with their old numbers
  group:
    name: "{{ item.name }}"
    gid: "{{ item.gid }}"
  loop:
    - name: devs
      gid: 1002
    - name: ssh-users
      gid: 1005

# Write two tasks here: the accounts of Amara and Tomas,
# and the directory /srv/team.


- name: learner may log in with SSH
  user:
    name: learner
    groups: ssh-users
    append: true

- name: The SSH server only accepts keys
  copy:
    src: 00-station.conf
    dest: /etc/ssh/sshd_config.d/00-station.conf
    mode: "0644"
    validate: sshd -t -f %s
  notify: Reload the SSH server

- name: Amara may restart the collector
  copy:
    src: amara
    dest: /etc/sudoers.d/amara
    mode: "0440"
    validate: visudo -cf %s

# Write two tasks here: the rules of the firewall,
# and the service that loads them.

END

# on: gull
let_in "$PUBLIC"
