# after: systemd/writing-a-service systemd/the-journal
# The two services are as lesson 8.3 leaves them, and what they may do is the learner's to change. This is a short name
# for a long command, to try an option of systemd on any program before it goes into a unit.
give "$HOME_L/try" 755 <<'SCRIPT'
#!/bin/bash
# Run one command as a service of its own, as the user station.
# Options for systemd go first:
#   ./try -p ProtectHome=yes ls /home
exec sudo systemd-run --quiet --pipe --uid=station "$@"
SCRIPT
