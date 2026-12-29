# check: panic
# fails at: The setting is in force
echo 'kernel.panic = 10' > /etc/sysctl.d/60-panic.conf
