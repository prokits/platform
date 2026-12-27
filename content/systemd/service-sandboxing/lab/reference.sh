# Each list follows from what the program needs. Everything else is taken away.
# The API reads its settings and the readings, and answers on 127.0.0.1.
mkdir -p /etc/systemd/system/station-{api,collect}.service.d
cat > /etc/systemd/system/station-api.service.d/sandbox.conf <<'UNIT'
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
RestrictNamespaces=yes
MemoryMax=32M
UNIT

# The collector reads its settings and one serial port, and writes the readings.
cat > /etc/systemd/system/station-collect.service.d/sandbox.conf <<'UNIT'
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
RestrictNamespaces=yes
MemoryMax=32M
UNIT

systemctl daemon-reload
systemctl restart station-api station-collect
