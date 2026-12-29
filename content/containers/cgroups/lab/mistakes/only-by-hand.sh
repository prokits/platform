# fails at: The slice has the three limits
mkdir /sys/fs/cgroup/experiments.slice
echo 64M > /sys/fs/cgroup/experiments.slice/memory.max
echo 30 > /sys/fs/cgroup/experiments.slice/pids.max
echo '30000 100000' > /sys/fs/cgroup/experiments.slice/cpu.max
