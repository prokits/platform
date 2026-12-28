# fails at: desk: when gull refuses the login, the script says so and ends
# First away with the old copy, then a new one. On a night without gull there is none.
# on: desk
as "$L" rsync -ac --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
as "$L" mkdir -p "$HOME_L/bin"
as "$L" tee "$HOME_L/bin/fetch-readings" <<'SCRIPT'
#!/bin/bash
rm -rf ~/readings
mkdir ~/readings
scp -B -q -p 'gull:/var/lib/station/readings/*.csv' ~/readings/
SCRIPT
chmod 755 "$HOME_L/bin/fetch-readings"
