# check: job
# fails at: The job still has its limit
sed -i '/BEGIN {/,/^  }/d' /usr/local/bin/station-year
