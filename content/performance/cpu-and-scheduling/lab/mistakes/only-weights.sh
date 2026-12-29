# fails at: The pictures get no more than a fifth of the processor
# A low weight is not a limit.
systemctl set-property forecast CPUWeight=10
systemctl set-property thumbs CPUWeight=20
