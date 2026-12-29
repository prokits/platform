# check: trace
# fails at: The trace shows the call that failed
strace -e trace=%file,write -o "$HOME_L/api-fail.trace" /usr/local/bin/station-api --check 2> /dev/null
