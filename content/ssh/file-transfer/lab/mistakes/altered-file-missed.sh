# fails at: desk: the files have the same contents as on gull
# Compared by size and time alone. One of the two altered files has both from gull.
# on: desk
as "$L" rsync -a --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
