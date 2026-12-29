# check: job
# fails at: The job ends without an error
systemctl set-property station-year.service MemoryMax=60M MemorySwapMax=0
