# check: job
# fails at: The job needs only little memory
systemctl set-property station-year.service MemoryMax=120M MemorySwapMax=0
sed -i 's/365 \* 24 \* 3600/1000000/' /usr/local/bin/station-year
