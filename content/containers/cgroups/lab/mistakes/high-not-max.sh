# fails at: The slice has the three limits
cat > /etc/systemd/system/experiments.slice <<'END'
[Slice]
MemoryHigh=64M
CPUQuota=30%
TasksMax=30
END
systemctl daemon-reload
