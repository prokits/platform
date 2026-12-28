# fails at: Both services see the files of gull read-only
# Under [Unit] systemd does not know these lines and passes over them.
d=/etc/systemd/system
mkdir -p $d/station-{api,collect}.service.d
cat > $d/station-api.service.d/sandbox.conf <<'UNIT'
[Unit]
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
DeviceAllow=/dev/ttyS1
PrivateNetwork=yes
NoNewPrivileges=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
MemoryMax=32M
UNIT
systemctl daemon-reload
systemctl restart station-api station-collect
sleep 1
