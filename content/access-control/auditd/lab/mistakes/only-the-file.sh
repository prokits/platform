# fails at: The rule for the directory /etc/station is loaded
systemctl enable -q --now auditd
echo '-w /etc/station/station.conf -p wa -k station-config' > /etc/audit/rules.d/station.rules
augenrules --load > /dev/null
systemctl disable -q --now sensor-defaults.timer
bash -c "echo 1000 > /proc/self/loginuid; sed -i 's/^gale_kn.*/gale_kn = 34/' /etc/station/station.conf"
