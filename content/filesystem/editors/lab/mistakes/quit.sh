# fails at: The saved value is metric
as learner cp /etc/station/station.conf station.conf.new
as learner vim -es station.conf.new <<'VIM'
%s/imperial/metric/
q!
VIM
