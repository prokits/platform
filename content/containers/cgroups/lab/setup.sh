# after: boot-and-kernel/rescue-modes
# Two programs for the experiments. busy uses the processor as much as it can, and copies starts more and more copies of itself.
give "$HOME_L/busy.sh" 755 <<'END'
#!/bin/sh
# Count as fast as possible, without an end.
n=0
while true; do n=$((n + 1)); done
END
give "$HOME_L/copies.py" 755 <<'END'
#!/usr/bin/python3
# Never run this without a limit for the number of processes.
import os, time

while True:
    try:
        os.fork()      # Make a copy of this process.
    except OSError:
        time.sleep(1)  # Not possible. Try again later.
END
