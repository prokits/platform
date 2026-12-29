# The profile names everything that the program needs. All the rest is forbidden, also for a request with ../ in its path.
cat > /etc/apparmor.d/station-files <<'END'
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
apparmor_parser -r /etc/apparmor.d/station-files
systemctl restart station-files
wait_for 10 curl -s -o /dev/null http://127.0.0.1:8081/
