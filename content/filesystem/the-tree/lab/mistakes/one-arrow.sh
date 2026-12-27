# fails at: It holds three absolute paths
# Each > empties the file, so only the last line is left.
as learner sh -c 'echo /usr/local/bin/station-collect > ~/paths.txt; echo /etc/station/station.conf > ~/paths.txt; echo /var/lib/station/readings > ~/paths.txt'
