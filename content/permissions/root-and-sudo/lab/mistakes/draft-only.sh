# fails at: The station's settings say metric
as learner sed 's/imperial/metric/' /etc/station/station.conf |
  as learner tee station.conf.new >/dev/null
