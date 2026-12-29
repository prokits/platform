# on: gull
"$HOME_L/drill" start
sleep 3

# Who is connected to the API? The camera of Tomas. So stop it now, and do not start it with the next restart.
ss -tnp | grep 8080
systemctl disable --now camera

# Tomas does not need the test pictures.
rm -r /var/lib/camera

# Is everything still fine after a power failure?
# restart

# The report. The times are in the log of the watchman and in the journal of sudo.
started=$(cat /var/lib/course/drill/started)
at() { date -d "@$((started + $1))" +%H:%M; }
as learner tee "$HOME_L/incident.md" > /dev/null <<END
# Incident on $(date '+%-d %B')

## What happened
A new service for pictures of the harbour blocked the API of gull. The display showed no new readings.

## Effect
The harbour office had no display for about two minutes. No readings were lost.

## Timeline
- $(at 0) Tomas starts the service camera
- $(at 20) First alarm: the page gets no reading
- $(at 60) The connection of the camera to the API is found
- $(at 90) The camera is stopped and disabled, and the display works again

## Causes
- The camera keeps its connection to the API open and never sends anything.
- The API answers only one program at a time, and it waits without a limit.
- The camera saves a picture every second and never deletes one.

## What we change
- The API closes a connection after 5 seconds without a request (Amara, this week).
- The camera deletes pictures that are older than one hour (Tomas, before the next start).
END
