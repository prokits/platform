# after: boot-and-kernel/rescue-modes
# A small service that gives out the files with the readings. It has a common hole: it does not check the path of a request.
if [[ ! -e /etc/systemd/system/station-files.service ]]; then
  cat > /usr/local/bin/station-files <<'END'
#!/usr/bin/python3
"""Give out the files with the readings: GET /2027-01-12.csv"""
import socket

ROOT = "/var/lib/station/readings"
server = socket.create_server(("127.0.0.1", 8081), reuse_port=True)
while True:
    client, _ = server.accept()
    with client:
        path = client.recv(4096).decode().split(" ")[1]
        try:
            with open(ROOT + path, "rb") as file:
                body, status = file.read(), "200 OK"
        except OSError as error:
            body, status = f"{error}\n".encode(), "404 Not Found"
        head = f"HTTP/1.0 {status}\r\nContent-Length: {len(body)}\r\n\r\n"
        client.sendall(head.encode() + body)
END
  chmod 755 /usr/local/bin/station-files
  cat > /etc/systemd/system/station-files.service <<'END'
[Unit]
Description=Gives out the files with the readings
After=network.target

[Service]
User=station
ExecStart=/usr/local/bin/station-files
Restart=on-failure
RestartSec=2

[Install]
WantedBy=multi-user.target
END
  install -d /var/lib/course
  sha256sum /usr/local/bin/station-files > /var/lib/course/station-files
  systemctl daemon-reload
  systemctl enable -q --now station-files
fi
# The beginning of a profile. It is still in complain mode, and it does not mention the readings.
give "$HOME_L/station-files" <<'END'
abi <abi/4.0>,
include <tunables/global>

profile station-files /usr/local/bin/station-files flags=(complain) {
  include <abstractions/base>
  include <abstractions/python>

  # The program itself, and Python, which runs it.
  /usr/local/bin/ r,
  /usr/local/bin/station-files r,
  /usr/bin/python3.13 ix,

  network inet stream,

  # Which files may it give out?
}
END
