# fails at: The program itself is unchanged
sed -i 's|path = client.*|path = "/" + client.recv(4096).decode().split(" ")[1].split("/")[-1]|' /usr/local/bin/station-files
systemctl restart station-files
