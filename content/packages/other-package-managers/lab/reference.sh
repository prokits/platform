# What a sudo in the wrong place may have left: files of root's in your own directory.
chown -R learner:learner /home/learner/.local /home/learner/station 2>/dev/null

# The source belongs to root, so work on a copy. What was in ~/station already is kept, with a number after its name.
as learner mkdir -p /home/learner/station
as learner cp --backup=numbered /usr/local/src/station/* /home/learner/station/
cd /home/learner/station

# The line for --check gets what the line "listening on" has: %s for the address, %d for the port.
as learner sed -i '/configuration OK/s/OK\\n"/OK, %s:%d\\n", conf.api_address, conf.api_port/' api.c
grep -n 'configuration OK' api.c

# "install" needs "all", so this builds first. No sudo: everything it writes is below your own directory.
as learner make install PREFIX=/home/learner/.local

# Was the station's own program overwritten? Then build it again from the source that nobody has changed.
if [[ $(/usr/local/bin/station-api --check 2>&1) != "station-api: configuration OK" ]]; then
  cp -r /usr/local/src/station /run/station-again
  make -C /run/station-again install
  rm -r /run/station-again
  systemctl restart station-collect station-api
fi
as learner /home/learner/.local/bin/station-api --check
