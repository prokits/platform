# on: desk
# Prepare a key that a script can use. If your key has a passphrase and an agent has it, nothing is changed.
key_for_reference
tell PUBLIC "$(cat "$HOME_L/.ssh/id_ed25519.pub")"

# on: gull
let_in "$PUBLIC"

# on: desk
script=$HOME_L/bin/fetch-readings
as "$L" mkdir -p "$HOME_L/bin"
[ ! -e "$script" ] || mv "$script" "$script.old"

# --rsh is the long form of -e. With BatchMode=yes, ssh never asks a question. If it cannot log in, it ends with an error, and
# then rsync also ends with an error.
as "$L" tee "$script" > /dev/null <<'SCRIPT'
#!/bin/bash
# Bring ~/readings up to date. Files that gull does not have any more are deleted here too.
rsync --archive --delete --itemize-changes \
  --rsh='ssh -o BatchMode=yes' \
  gull:/var/lib/station/readings/ ~/readings/
SCRIPT
chmod 755 "$script"

# Run rsync once with checksums. This repairs the file that has the right size and time, but the wrong contents. The script
# does not need this every night.
with_agent rsync --archive --delete --itemize-changes --checksum --rsh='ssh -o BatchMode=yes' \
  gull:/var/lib/station/readings/ "$HOME_L/readings/"
with_agent "$script"
