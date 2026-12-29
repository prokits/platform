# fails at: The search has a limit for the old disk
mkdir -p /etc/systemd/system/tide-search.service.d
printf '[Service]\nIOSchedulingClass=idle\n' > /etc/systemd/system/tide-search.service.d/idle.conf
systemctl daemon-reload
systemctl restart tide-search
sleep 2
