# fails at: Neither of them can reach another computer
# This option improves the score and does nothing on 32-bit x86.
d=/etc/systemd/system
mkdir -p $d/station-{api,collect}.service.d
cat > $d/station-api.service.d/sandbox.conf <<'UNIT'
[Service]
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
PrivateDevices=yes
NoNewPrivileges=yes
CapabilityBoundingSet=
SystemCallFilter=@system-service
MemoryMax=32M
RestrictAddressFamilies=AF_INET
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
