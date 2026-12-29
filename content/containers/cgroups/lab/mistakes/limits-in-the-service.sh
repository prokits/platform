# fails at: The slice has the three limits
systemd-run -q --unit=test --slice=experiments.slice -p MemoryMax=64M -p CPUQuota=30% -p TasksMax=30 sleep 1000
