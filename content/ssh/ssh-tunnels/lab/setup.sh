# after: networking/dns networking/ports-and-sockets ssh/ssh-basics ssh/ssh-keys
# mast, the computer on the weather mast at the end of the pier. It hangs on gull by a cable of its own, 10.30.0.0/24, and
# nobody else can reach it. In truth it is a corner of gull: a network, a name, a process table and a home directory of its
# own around an sshd and a small web service. Lesson 21.1 explains such corners.
run=/run/mast

# It is there already when the lesson is opened again without a reload.
answers() { nc -z -w 1 10.30.0.2 22 && nc -z -w 1 10.30.0.2 80; } 2> /dev/null

if ! answers; then
  # What is left of one that was only half made.
  ip netns pids mast 2> /dev/null | xargs -r kill -9
  ip netns del mast 2> /dev/null
  ip link del mast0 2> /dev/null
  rm -rf $run
  mkdir -p $run/gull
  cp -a /etc/skel $run/home
  mkdir -m 700 $run/home/.ssh
  # Whoever may log in to gull may log in to mast: it reads the same authorized_keys, also when a key is added later.
  ln -s $run/gull/.ssh/authorized_keys $run/home/.ssh/authorized_keys
  chown -R "$L:$L" $run/home
  echo mast > $run/hostname
  printf '127.0.0.1\tlocalhost\n127.0.1.1\tmast\n10.30.0.1\tgull\n' > $run/hosts
  : > $run/utmp

  # The cable: one end on gull, the other on mast.
  ip netns add mast
  ip link add mast0 type veth peer name eth0 netns mast
  ip addr add 10.30.0.1/24 dev mast0
  ip link set mast0 up
  ip -n mast addr add 10.30.0.2/24 dev eth0
  ip -n mast link set eth0 up
  ip -n mast link set lo up

  # mast's host key has to be the same after every reload: desk remembers it, and mast itself is made anew each time. So it
  # is worked out from gull's own, which the saved machine keeps.
  {
    echo '-----BEGIN PRIVATE KEY-----'
    echo "302e020100300506032b657004220420$({ cat /etc/ssh/ssh_host_ed25519_key; echo mast; } | sha256sum | cut -c 1-64)" |
      xxd -r -p | base64
    echo '-----END PRIVATE KEY-----'
  } | (umask 077; cat > $run/host_key)

  cat > $run/sshd_config <<'CONFIG'
HostKey /run/mast/host_key
PidFile none
UsePAM no
PasswordAuthentication no
KbdInteractiveAuthentication no
PrintMotd no
PrintLastLog no
AcceptEnv LANG LC_*
Subsystem sftp internal-sftp
CONFIG

  # What http://10.30.0.2/ answers: the battery, and who has asked.
  cat > $run/answer <<'ANSWER'
while read -r line && [ -n "${line%$'\r'}" ]; do :; done
body="{\"name\":\"mast\",\"battery_v\":12.7,\"asked_by\":\"$SOCAT_PEERADDR\"}"
printf 'HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: %d\r\nConnection: close\r\n\r\n%s\n' $((${#body} + 1)) "$body"
ANSWER

  cat > $run/start <<'START'
# Runs as process 1 of mast.
mount --bind /home/learner /run/mast/gull
mount --bind /run/mast/home /home/learner
mount --bind /run/mast/hostname /etc/hostname
mount --bind /run/mast/hosts /etc/hosts
[ ! -e /run/utmp ] || mount --bind /run/mast/utmp /run/utmp
hostname mast
socat TCP-LISTEN:80,fork,reuseaddr EXEC:"bash /run/mast/answer" &
exec /usr/sbin/sshd -D -e -f /run/mast/sshd_config
START

  setsid -f ip netns exec mast unshare --uts --mount --pid --fork --kill-child --mount-proc bash $run/start > $run/log 2>&1 < /dev/null
fi

# gull knows mast by name, and whoever set mast up has written down its host key for everybody on gull.
grep -qw mast /etc/hosts || printf '10.30.0.2\tmast\n' >> /etc/hosts
echo "mast,10.30.0.2 $(ssh-keygen -y -f $run/host_key)" > /etc/ssh/ssh_known_hosts
for _ in {1..30}; do answers && break; sleep 0.1; done

# on: desk
[ -d "$HOME_L" ]
