# fails at: The profile is loaded again after a restart of gull
cat > /root/station-files <<'END'
abi <abi/4.0>,
include <tunables/global>
profile station-files /usr/local/bin/station-files {
  include <abstractions/base>
  include <abstractions/python>
  /usr/local/bin/station-files r,
  /usr/bin/python3.13 ix,
  network inet stream,
  /var/lib/station/readings/*.csv r,
}
END
apparmor_parser -r /root/station-files
systemctl restart station-files
