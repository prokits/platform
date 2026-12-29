# check: report
# fails at: There is more than one cause, and more than one change
# on: gull
"$HOME_L/drill" start
now=$(date +%H:%M)
as learner tee "$HOME_L/incident.md" > /dev/null <<END
# Incident
## What happened
The display stopped.
## Effect
No display.
## Timeline
$now Tomas starts the camera
- $now First alarm
- $now Camera found
- $now Camera stopped
## Causes
Tomas made a mistake.
## What we change
Tomas is more careful.
END
