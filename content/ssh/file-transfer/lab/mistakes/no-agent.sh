# fails at: desk: `~/bin/fetch-readings` can run without you
# A key with a passphrase, and no agent. The learner types the passphrase each time, and the check cannot.
# on: desk
as "$L" rsync -ac --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
as "$L" mkdir -p "$HOME_L/bin"
as "$L" tee "$HOME_L/bin/fetch-readings" <<'SCRIPT'
#!/bin/bash
rsync -a --delete -e 'ssh -o BatchMode=yes' gull:/var/lib/station/readings/ ~/readings/
SCRIPT
chmod 755 "$HOME_L/bin/fetch-readings"
as "$L" ssh-keygen -q -p -P '' -N 'tern and plover' -f "$HOME_L/.ssh/id_ed25519"
