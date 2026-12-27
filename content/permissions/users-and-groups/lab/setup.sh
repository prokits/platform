if ! getent passwd erik >/dev/null; then
  # Precomputed on gull with openssl passwd -6 lab-Erik34West.
  # This password belongs only to the disposable lab account.
  hash='$6$SUKj/yCKHEHNSzGD$09aBZmxS8yvv1q0psLaRQkhOgEVGEw8ccrr/'
  hash+='Pc0NoeE/a3vrVMQlnNUweUhj2DFlJ/8jAD3llWfUf608IO14Y/'
  useradd -m -s /bin/bash -p "$hash" erik || exit 1
  if [[ ! -e /srv/erik ]]; then
    install -d -o erik -g erik /srv/erik
    echo 'sensor = /dev/ttyS1' > /srv/erik/sensor
    echo 'Readings every ten seconds.' > /srv/erik/notes
    chown erik:erik /srv/erik/{sensor,notes}
  fi
fi
