# check: limit
# fails at: The job has a memory limit
sed -i 's/^\[Unit\]/[Unit]\nMemoryMax=60M\nMemorySwapMax=0/' /etc/systemd/system/station-year.service
systemctl daemon-reload
