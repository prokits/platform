# on: gull
# 1. Somebody else reads from the serial line of the sensor.
"$HOME_L/broken" 1
sleep 1
systemctl stop sensor-debug

# 2. The rule for the packets that gull sends to itself is missing.
"$HOME_L/broken" 2
sed -i '/# 3\. Ping/i\    # 2. What gull sends to itself\n    iif "lo" accept\n' /etc/nftables.conf
nft -c -f /etc/nftables.conf
systemctl reload nftables

# 3. The first name server does not exist.
"$HOME_L/broken" 3
sed -i '/10\.20\.0\.9$/d' /etc/resolv.conf
echo '127.0.1.1 gull.station.internal gull' >> /etc/hosts
