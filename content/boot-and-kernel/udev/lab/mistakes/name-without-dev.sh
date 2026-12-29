# check: collector
# fails at: The settings contain the new name
sed -i -E 's|^([[:space:]]*sensor_device[[:space:]]*=[[:space:]]*).*|\1station-sensor|' /etc/station/station.conf
systemctl restart station-collect
