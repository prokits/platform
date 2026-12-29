# The libraries and the address go into the script build. The limits and the two rules for safety go into the unit.
cat >> /home/learner/box/build <<'END'
cp /lib/i386-linux-gnu/libc.so.6 /lib/ld-linux.so.2 lib/
sed -i 's/^api_listen.*/api_listen = 0.0.0.0:8080/' etc/station/station.conf
END
sed -i 's|^"$@" &|su -s /bin/sh station -c "exec $*" \&|' /home/learner/box/init
sed -i '/^NetworkN/a MemoryMax=16M\nTasksMax=20\nCPUQuota=20%\nNoNewPrivileges=yes\nDevicePolicy=closed' /home/learner/box/box.service
/home/learner/box/build
install -m 755 /home/learner/box/enter /usr/local/sbin/enter
install -m 644 /home/learner/box/box.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable -q --now box
