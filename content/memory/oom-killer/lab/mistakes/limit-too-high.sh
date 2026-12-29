# check: limit
# fails at: The job has a memory limit
systemctl set-property station-year.service MemoryMax=300M MemorySwapMax=0
