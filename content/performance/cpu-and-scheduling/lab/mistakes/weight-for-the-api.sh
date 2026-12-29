# fails at: The forecast has a low weight
# A higher weight for the API helps only the API.
systemctl set-property station-api CPUWeight=1000
systemctl set-property thumbs CPUQuota=20%
