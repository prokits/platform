# check: trace
# fails at: The trace shows the call that failed
as "$L" strace -o "$HOME_L/api-fail.trace" cat /etc/hostname > /dev/null
