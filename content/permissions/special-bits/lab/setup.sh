getent group devs >/dev/null || groupadd devs || exit 1
for person in amara tomas; do
  getent passwd "$person" >/dev/null ||
    useradd -m -s /bin/bash -G devs "$person" || exit 1
done

if [[ ! -e /srv/team ]]; then
  install -d -g devs -m 0775 /srv/team || exit 1
fi

# A copy of find with setuid that only root can run. If the learner has removed it, it does not come back.
if [[ ! -e /run/team-audit-started ]]; then
  sample=/usr/local/lib/catalogue
  [[ ! -e $sample && ! -L $sample ]] || exit 1
  install -o root -g root -m 4700 /usr/bin/find "$sample" || exit 1
  touch /run/team-audit-started
fi
