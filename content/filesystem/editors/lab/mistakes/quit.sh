# fails at: The copy says units = metric
as learner cp /etc/station/station.conf station.conf.new
as learner vim -es station.conf.new <<'VIM'
%s/imperial/metric/
q!
VIM
