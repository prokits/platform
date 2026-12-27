# fails at: It holds three absolute paths
as learner sh -c 'printf "%s\n" /usr/local/bin/station-collect etc/station/station.conf var/lib/station/readings > ~/paths.txt'
