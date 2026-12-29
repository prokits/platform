# fails at: The forecast has a low weight
# Written past systemd.
echo 10 > /sys/fs/cgroup/system.slice/forecast.service/cpu.weight
systemctl set-property thumbs CPUQuota=20%
