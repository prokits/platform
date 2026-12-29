# check: limit
# fails at: The job cannot fill the swap file
systemctl set-property station-year.service MemoryMax=60M
