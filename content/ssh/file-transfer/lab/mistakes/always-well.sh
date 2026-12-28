# fails at: desk: when gull refuses the login, the script says so and ends
# The last command decides on the exit status of a script, and here that is echo.
# on: desk
as "$L" rsync -ac --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
as "$L" mkdir -p "$HOME_L/bin"
as "$L" tee "$HOME_L/bin/fetch-readings" <<'SCRIPT'
#!/bin/bash
rsync -a --delete -e 'ssh -o BatchMode=yes' gull:/var/lib/station/readings/ ~/readings/
echo "Readings fetched."
SCRIPT
chmod 755 "$HOME_L/bin/fetch-readings"
