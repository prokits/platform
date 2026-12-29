# fails at: desk: `~/bin/fetch-readings` can run without you
# The script is right, and nobody may run it.
# on: desk
as "$L" rsync -ac --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
as "$L" mkdir -p "$HOME_L/bin"
as "$L" tee "$HOME_L/bin/fetch-readings" <<'SCRIPT'
#!/bin/bash
rsync -a --delete -e 'ssh -o BatchMode=yes' gull:/var/lib/station/readings/ ~/readings/
SCRIPT
