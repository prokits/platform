# check: report
# fails at: The timeline begins with the change
# on: gull
"$HOME_L/drill" start
as learner tee "$HOME_L/incident.md" > /dev/null <<END
# Incident
## What happened
The display stopped.
## Effect
No display.
## Timeline
11:01 First alarm
11:02 Camera found
11:03 Camera stopped
11:04 All is well
## Causes
Tomas
## What we change
Nothing
END
