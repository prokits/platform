# Work on a copy. Vim's -es runs the editing commands without a screen.
as learner cp /etc/station/station.conf station.conf.new
as learner vim -es station.conf.new <<'VIM'
/^units = imperial$/s/imperial/metric/
wq
VIM
# A difference gives diff exit status 1.
as learner diff -u /etc/station/station.conf station.conf.new || [ "$?" = 1 ]
