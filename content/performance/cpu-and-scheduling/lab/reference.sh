# A low weight for the work that can wait, and a limit for the work that must not get more.
systemctl set-property forecast CPUWeight=10
systemctl set-property thumbs CPUQuota=20%
