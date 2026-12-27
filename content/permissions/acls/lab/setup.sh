getent group devs >/dev/null || groupadd devs || exit 1
for person in amara tomas; do
  getent passwd "$person" >/dev/null ||
    useradd -m -s /bin/bash -G devs "$person" || exit 1
done

if [[ ! -e /srv/notice ]]; then
  echo 'Wind in knots' > /srv/notice
  chown pat:devs /srv/notice
  chmod 640 /srv/notice
fi

if [[ ! -e /var/log/station ]]; then
  install -d -o pat -g pat -m 700 /var/log/station || exit 1
  as pat sh -c 'umask 077; echo "collector started" > /var/log/station/old.log'
fi
