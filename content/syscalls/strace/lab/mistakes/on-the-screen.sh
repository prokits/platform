# check: trace
# fails at: The trace is saved in your home directory
rm -f "$HOME_L/api-fail.trace"
strace -u station /usr/local/bin/station-api --check > /dev/null 2>&1 || true
