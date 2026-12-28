# fails at: The copy says units = metric
as learner cp /etc/station/station.conf station.conf.new
as learner sh -c 'echo "units = metric" >> station.conf.new'
