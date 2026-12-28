# on: desk
# A key that a script can use. If yours has a passphrase and an agent holds it, it stays as it is.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
let_in "$PUBLIC"

# on: desk
script=$HOME_L/bin/fetch-readings
as "$L" mkdir -p "$HOME_L/bin"
[ ! -e "$script" ] || mv "$script" "$script.old"

# --rsh is the long form of -e. BatchMode: ssh never asks. If it would have to, it ends with an error, and so does rsync.
as "$L" tee "$script" > /dev/null <<'SCRIPT'
#!/bin/bash
# Bring ~/readings up to date. What gull no longer has goes here too.
rsync --archive --delete --itemize-changes \
  --rsh='ssh -o BatchMode=yes' \
  gull:/var/lib/station/readings/ ~/readings/
SCRIPT
chmod 755 "$script"

# Once by hand with checksums, for the file whose size and time say nothing. The script does not need that every night.
with_agent rsync --archive --delete --itemize-changes --checksum --rsh='ssh -o BatchMode=yes' \
  gull:/var/lib/station/readings/ "$HOME_L/readings/"
with_agent "$script"
