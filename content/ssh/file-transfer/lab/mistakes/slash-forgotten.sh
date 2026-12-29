# fails at: desk: `~/readings` has the same file names as gull
# Without the slash at the end: the directory itself is copied, into the copy.
# on: desk
as "$L" rsync -a --delete gull:/var/lib/station/readings "$HOME_L/readings/"
