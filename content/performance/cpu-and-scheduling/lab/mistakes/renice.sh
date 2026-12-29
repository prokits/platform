# fails at: The forecast has a low weight
# The nice value has no effect between two services.
renice -n 19 -p "$(pgrep -x forecast)"
systemctl set-property thumbs CPUQuota=20%
