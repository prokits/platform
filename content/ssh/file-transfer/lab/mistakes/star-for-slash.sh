# fails at: desk: the script repairs the copy
# A star in place of the slash. The files are copied one by one, and --delete works only on whole directories.
# on: desk
as "$L" rsync -ac --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
as "$L" mkdir -p "$HOME_L/bin"
as "$L" tee "$HOME_L/bin/fetch-readings" <<'SCRIPT'
#!/bin/bash
rsync -a --delete -e 'ssh -o BatchMode=yes' 'gull:/var/lib/station/readings/*' ~/readings/
SCRIPT
chmod 755 "$HOME_L/bin/fetch-readings"
