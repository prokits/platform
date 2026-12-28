# fails at: desk: `~/.ssh/config` knows a way to mast
# The address of mast is right, and nothing says how to get there. ssh tries it straight from desk.
# on: desk
printf '\nHost mast\n    HostName 10.30.0.2\n' | as "$L" tee -a "$HOME_L/.ssh/config"
