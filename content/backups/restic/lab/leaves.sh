# What lesson 15.3 leaves behind, for 15.4, 15.5, 16.4 and chapter 23:
#
#   gull  restic, installed. /root/restic.env and /root/restic.pass, both root's and 600. `set -a; . /root/restic.env` is all
#         that restic needs. root's key ~/.ssh/id_ed25519 without a passphrase, and desk's host key in ~/.ssh/known_hosts.
#   desk  The account backup-gull, with /srv/backup for its home and no shell. gull's key can do sftp and nothing else, and
#         the rule for it, /srv/backup/.ssh/authorized_keys, belongs to root. The repository /srv/backup/gull, 700, belongs to
#         backup-gull. In it are two snapshots of /etc, /srv/team and /var/lib/station, made when this script ran.
#
# A learner's own repository stays if it has this address and opens, and gets the snapshots that it lacks. Files that do not
# lead there are put aside as *.yours.

# How many snapshots have all three directories? Fails if the repository does not open.
complete() {
  local list
  list=$(set -a; . /root/restic.env && timeout 25 restic snapshots --json --no-lock < /dev/null 2> /dev/null) || return 1
  jq '[.[] | .paths | select(index("/etc") and index("/srv/team") and index("/var/lib/station"))] | length' <<< "$list" 2> /dev/null
}
address() { (set -a; . /root/restic.env > /dev/null 2>&1; echo "$RESTIC_REPOSITORY"); }

umask 077
count=
if [[ -e /root/restic.env && $(address) =~ ^sftp:(//)?backup-gull@desk(\.station\.internal)?(:|/)/srv/backup/gull/?$ ]] && command -v restic > /dev/null; then
  count=$(complete)
fi
tell COUNT "$count"
if [[ -n $count ]]; then
  for ((; count < 2; count++)); do
    (set -a; . /root/restic.env; timeout 28 restic backup -q /etc /srv/team /var/lib/station < /dev/null) || { echo "The backup of 15.3 failed."; exit 1; }
  done
  exit 0
fi

# What `apt install restic` does, in a third of the time. The list of manual pages is made anew with the next package.
dpkg-query -W -f '${db:Status-Abbrev}' restic 2> /dev/null | grep -q '^ii' ||
  dpkg --no-triggers --force-unsafe-io -i /srv/mirror/pool/restic_*.deb > /dev/null 2>&1 ||
  DEBIAN_FRONTEND=noninteractive apt-get install -y -qq restic > /dev/null 2>&1

key=/root/.ssh/id_ed25519
if ! ssh-keygen -y -P '' -f $key > /dev/null 2>&1; then
  for file in $key $key.pub; do [[ ! -e $file ]] || mv --backup=numbered $file $file.yours; done
  ssh-keygen -q -t ed25519 -N '' -C root@gull -f $key
fi
tell PUBLIC "$(ssh-keygen -y -P '' -f $key | cut -d ' ' -f 1,2) root@gull"

for file in /root/restic.env /root/restic.pass; do [[ ! -e $file ]] || mv --backup=numbered $file $file.yours; done
cat > /root/restic.env <<'SETTINGS'
RESTIC_REPOSITORY=sftp:backup-gull@desk:/srv/backup/gull
RESTIC_PASSWORD_FILE=/root/restic.pass
SETTINGS

# `restic init` measures how much work a guess at the password may cost, and that takes eleven seconds. So this repository was
# made once, on gull, and its `config` and its key are written down here. The password is no secret: it stands in the next
# line, for everybody who reads this. It is made for the lab, and good for nothing else.
echo 'PPxwPSYmN2pJDve05bNjbdyG7pwv9IG/' > /root/restic.pass
new=/run/course-restic
rm -rf $new
mkdir -p $new/{index,keys,locks,snapshots} $new/data/{0..9}{{0..9},{a..f}} $new/data/{a..f}{{0..9},{a..f}}
base64 -d > $new/config <<'CONFIG'
dIMVbXVucAIkufAmEwjf2uVI0LcD3yT+rdwRcj/d26SDMRBsPvBkQnRGsPwTlWnXPk65pCD86JBS
cMWvHyRdTfrErjd60o7ogsBKF0ktbfq0lm/UasakiFMxrG7xyD33e03QeDOaDnxU27qN7GUzGepA
DZraKIt6+NvdX+6dRhzmIggj6bxbIlFgrgU3BgMzVEqH+ZxH9VZwKic=
CONFIG
# The name of this file is the SHA-256 of what is in it, as with every file in a repository. So there is no newline.
base64 -d > $new/keys/4c735175688ab97ed96ee4a974b77bfa0e97cefe08f77e0078712c69bc46554a <<'KEY'
eyJjcmVhdGVkIjoiMjAyNy0wMS0wNVQxNDowNzozNy4wOTYyMDcxMjRaIiwidXNlcm5hbWUiOiJy
b290IiwiaG9zdG5hbWUiOiJndWxsIiwia2RmIjoic2NyeXB0IiwiTiI6ODE5MiwiciI6OCwicCI6
MSwic2FsdCI6IkdaZWNNZ0lFdEhXdjNiemdEdWN1QjdoYS9DNXlLM0dXemJWVTVmNXc0ZjNBb1R5
QmNOVU9iSU1kM2k1UVorK3ROOEljMTBPU2pYZzVqUWFEMGZUWk9nPT0iLCJkYXRhIjoiUHRKNnhp
cXFNRFZ6V2krUzk2TjFPRGtDWE80S0lkeVUwc3ZwN1lIbytabVBMdFdQaGNrVCtWYWVhc2FnU2Fy
Y1RCQ3NvRXYyUkkrTGtGVVJaZUxjZnhRVXVid29hbmJ1V0JLY2lzSHAwTkRnRGlURHkySk1GZk1r
bU1tV2FMKzNadm1xUjBrRHRhK05ocEFKM3IrNlRRL0tpejBpVHR4S0E4RVdGeDFZUkdxaHNIN3JJ
ZS93Zy8yWXFSdEl5S3FGbUpwMkVOaTE1a292Znora2xyaGVLQT09In0=
KEY

# Both backups go to a repository in memory, and that goes to desk in one piece. Over sftp the first one alone takes twice as
# long. restic cannot tell the difference: a repository is its files, wherever they were written.
for _ in 1 2; do
  RESTIC_PASSWORD_FILE=/root/restic.pass timeout 40 restic -r $new backup -q /etc /srv/team /var/lib/station < /dev/null ||
    { echo "The backup of 15.3 failed."; exit 1; }
done

# on: desk
if [[ -z $COUNT ]]; then
  home=/srv/backup repository=/srv/backup/gull
  if id backup-gull > /dev/null 2>&1; then
    usermod --home $home --shell /usr/sbin/nologin backup-gull
    passwd -q -l backup-gull
  else
    useradd --system --home-dir $home --shell /usr/sbin/nologin backup-gull
  fi
  install -d -o root -g root -m 755 $home $home/.ssh
  echo "restrict,command=\"internal-sftp\" $PUBLIC" > $home/.ssh/authorized_keys
  chown root:root $home/.ssh/authorized_keys
  chmod 644 $home/.ssh/authorized_keys

  [[ ! -d $repository || -z $(ls -A $repository) ]] || mv --backup=numbered -T $repository $repository.yours
  install -d -o backup-gull -g backup-gull -m 700 $repository
  rm -f /run/course-restic
  setsid -f timeout 40 bash -c "nc -l 10.20.0.3 4273 | runuser -u backup-gull -- tar -C $repository -xf - && touch /run/course-restic" > /dev/null 2>&1 < /dev/null
  for _ in {1..50}; do [[ -z $(ss -Hltn 'sport = 4273') ]] || break; sleep 0.1; done
  tell HOSTKEYS "$(cd /etc/ssh && cut -d ' ' -f 1,2 ssh_host_ed25519_key.pub ssh_host_ecdsa_key.pub ssh_host_rsa_key.pub)"
fi

# on: gull
if [[ -z $COUNT ]]; then
  tar -C /run/course-restic --owner=0 --group=0 -cf - . | nc -N -w 15 10.20.0.3 4273
  rm -r /run/course-restic
  known=/root/.ssh/known_hosts
  if ! ssh-keygen -F desk -f $known 2> /dev/null | awk '!/^[@#]/ { print $2, $3 }' | grep -qxF "$HOSTKEYS"; then
    ssh-keygen -R desk -f $known > /dev/null 2>&1
    [[ -z $(tail -c 1 $known 2> /dev/null) ]] || echo >> $known
    (umask 077; sed 's/^/desk /' <<< "$HOSTKEYS" >> $known)
  fi
fi

# on: desk
if [[ -z $COUNT ]]; then
  for _ in {1..100}; do [[ ! -e /run/course-restic ]] || break; sleep 0.1; done
  rm /run/course-restic || { echo "The repository of 15.3 did not get to desk."; exit 1; }
fi
true
