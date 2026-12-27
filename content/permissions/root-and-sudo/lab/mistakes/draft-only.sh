# fails at: One metric setting in the live file
as learner sed 's/imperial/metric/' /etc/station/station.conf |
  as learner tee station.conf.new >/dev/null
