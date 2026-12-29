# fails at: The slice has the three limits
cat > /etc/systemd/system/experiments.slice <<'END'
[Slice]
MemoryMax=64M
CPUQuota=30%
END
systemctl daemon-reload
