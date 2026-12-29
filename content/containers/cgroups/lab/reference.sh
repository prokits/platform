# One group for all the experiments. The limits are valid for everything together that is started in it.
cat > /etc/systemd/system/experiments.slice <<'END'
[Unit]
Description=Programs that we are still testing

[Slice]
MemoryMax=64M
CPUQuota=30%
TasksMax=30
END
systemctl daemon-reload
