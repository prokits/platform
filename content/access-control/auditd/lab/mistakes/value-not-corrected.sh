# fails at: The threshold stays at 34 knots
systemctl enable -q --now auditd
echo '-w /etc/station -p wa -k station-config' > /etc/audit/rules.d/station.rules
augenrules --load > /dev/null
systemctl disable -q --now sensor-defaults.timer
