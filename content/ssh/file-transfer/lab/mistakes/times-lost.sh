# fails at: desk: the files have the same times as on gull
# -r in place of -a: the contents are right, and what was copied has the time of the copying.
# on: desk
as "$L" rsync -rc --delete gull:/var/lib/station/readings/ "$HOME_L/readings/"
