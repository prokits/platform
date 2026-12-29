# check: job
# fails at: The numbers are right
systemctl set-property station-year.service MemoryMax=60M MemorySwapMax=0
sed -i -e '/BEGIN {/,/^  }/d' -e 's/\$8 == "ok"/$1 != "time"/' /usr/local/bin/station-year
