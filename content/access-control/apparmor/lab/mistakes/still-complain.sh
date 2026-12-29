# fails at: A profile is in force for the process
cat > /etc/apparmor.d/station-files <<'END'
abi <abi/4.0>,
include <tunables/global>
profile station-files /usr/local/bin/station-files flags=(complain) {
  include <abstractions/base>
  include <abstractions/python>
  /usr/local/bin/station-files r,
  /usr/bin/python3.13 ix,
  network inet stream,
  /var/lib/station/readings/*.csv r,
}
END
apparmor_parser -r /etc/apparmor.d/station-files
systemctl restart station-files
