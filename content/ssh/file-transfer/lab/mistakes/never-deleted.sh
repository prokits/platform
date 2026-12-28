# fails at: desk: `~/readings` has the same file names as gull
# No --delete: the day that gull has put into its archive stays on desk.
# on: desk
as "$L" rsync -ac gull:/var/lib/station/readings/ "$HOME_L/readings/"
