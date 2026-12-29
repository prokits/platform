# Lesson 1.2: terminals, shells and the kernel.

# The learner may have started a second shell inside the first: ps then lists both.
answer_shell_pid() { pgrep -u "$L" -t ttyS0 -x bash; }

# The pseudo-terminals in use. With nobody logged in over SSH, the next one would be the first.
answer_ssh_tty() { ls /dev/pts/[0-9]* 2>/dev/null || echo /dev/pts/0; }
