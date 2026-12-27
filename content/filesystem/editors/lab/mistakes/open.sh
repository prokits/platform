# fails at: No swap file for the copy
as learner cp /etc/station/station.conf station.conf.new
as learner tmux new -d 'vim -c "%s/imperial/metric/" -c w station.conf.new'
wait_for 30 grep -qx 'units = metric' station.conf.new
