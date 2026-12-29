# check: limit
# fails at: The job has a memory limit
systemctl set-property station-api.service MemoryMax=60M
