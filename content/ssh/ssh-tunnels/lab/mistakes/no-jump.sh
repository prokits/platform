# fails at: desk: `~/.ssh/config` contains an entry for mast
# The address of mast is right, but the entry does not say how to get there, so ssh tries it directly from desk.
# on: desk
printf '\nHost mast\n    HostName 10.30.0.2\n' | as "$L" tee -a "$HOME_L/.ssh/config"
