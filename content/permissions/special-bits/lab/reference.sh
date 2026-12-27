# Root owns both paths. Keep group write and give others read and search.
chgrp devs /srv/team
chmod 3775 /srv/team

# The local copy has no package owner. Leave installed programs alone.
if [[ -f /usr/local/lib/catalogue ]]; then
  chmod u-s /usr/local/lib/catalogue
fi
