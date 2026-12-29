# fails at: desk: the script ends with an error if it cannot log in
# Nothing forbids ssh to ask. As long as the key works, nobody notices.
# on: desk
as "$L" rsync -ac --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
as "$L" mkdir -p "$HOME_L/bin"
as "$L" tee "$HOME_L/bin/fetch-readings" <<'SCRIPT'
#!/bin/bash
rsync -a --delete gull:/var/lib/station/readings/ ~/readings/
SCRIPT
chmod 755 "$HOME_L/bin/fetch-readings"
