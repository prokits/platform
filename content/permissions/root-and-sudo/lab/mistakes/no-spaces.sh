# fails at: The station's settings say metric
sed -i 's/^units = imperial$/units=metric/' /etc/station/station.conf
