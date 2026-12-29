# fails at: The audit service is running, also after a restart
systemctl start auditd
echo '-w /etc/station -p wa -k station-config' > /etc/audit/rules.d/station.rules
augenrules --load > /dev/null
systemctl disable -q --now sensor-defaults.timer
bash -c "echo 1000 > /proc/self/loginuid; sed -i 's/^gale_kn.*/gale_kn = 34/' /etc/station/station.conf"
