# fails at: Both services do their work
# The same list for both: the collector finds no serial port and is started again and again.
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
NoNewPrivileges=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
MemoryMax=32M
UNIT
cat > $d/station-collect.service.d/sandbox.conf <<'UNIT'
[Service]
ProtectSystem=strict
ReadWritePaths=/var/lib/station/readings
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
PrivateNetwork=yes
NoNewPrivileges=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
MemoryMax=32M
UNIT
systemctl daemon-reload
systemctl restart station-api station-collect
sleep 1
