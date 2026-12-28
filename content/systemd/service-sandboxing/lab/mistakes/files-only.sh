# fails at: The result of systemd-analyze security is OK for both
# What the services see is small. What they may do has not changed.
d=/etc/systemd/system
mkdir -p $d/station-{api,collect}.service.d
cat > $d/station-api.service.d/sandbox.conf <<'UNIT'
[Service]
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
IPAddressDeny=any
IPAddressAllow=localhost
MemoryMax=32M
UNIT
cat > $d/station-collect.service.d/sandbox.conf <<'UNIT'
[Service]
ProtectSystem=strict
ReadWritePaths=/var/lib/station/readings
ProtectHome=yes
PrivateTmp=yes
DeviceAllow=/dev/ttyS1
PrivateNetwork=yes
MemoryMax=32M
UNIT
systemctl daemon-reload
systemctl restart station-api station-collect
sleep 1
