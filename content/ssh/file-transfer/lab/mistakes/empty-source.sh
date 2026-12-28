# fails at: desk: the script updates the copy
# A source that exists and is empty. rsync makes the copy just as empty, and says that all went well.
as "$L" mkdir -p "$HOME_L/readings"
# on: desk
as "$L" rsync -ac --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
as "$L" mkdir -p "$HOME_L/bin"
as "$L" tee "$HOME_L/bin/fetch-readings" <<'SCRIPT'
#!/bin/bash
rsync -a --delete -e 'ssh -o BatchMode=yes' gull:readings/ ~/readings/
SCRIPT
chmod 755 "$HOME_L/bin/fetch-readings"
