# fails at: Both services do their work
# The drop-in of the collector, copied for the API without a change: the API has a network of its own, where nobody can reach it.
d=/etc/systemd/system
mkdir -p $d/station-collect.service.d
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
cp -r $d/station-collect.service.d $d/station-api.service.d
systemctl daemon-reload
systemctl restart station-api station-collect
sleep 1
