# fails at: Everything else is the same as in the original
as learner cp /etc/station/station.conf station.conf.new
as learner vim -es station.conf.new <<'VIM'
%s/imperial/metric/
%s/station-api/api/g
wq
VIM
