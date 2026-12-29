# fails at: Both settings are still there after a restart
systemctl set-property --runtime forecast CPUWeight=10
systemctl set-property --runtime thumbs CPUQuota=20%
