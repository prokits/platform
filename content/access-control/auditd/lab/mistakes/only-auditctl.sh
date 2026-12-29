# fails at: The rule is loaded again after a restart
systemctl enable -q --now auditd
auditctl -w /etc/station -p wa -k station-config > /dev/null
systemctl disable -q --now sensor-defaults.timer
bash -c "echo 1000 > /proc/self/loginuid; sed -i 's/^gale_kn.*/gale_kn = 34/' /etc/station/station.conf"
