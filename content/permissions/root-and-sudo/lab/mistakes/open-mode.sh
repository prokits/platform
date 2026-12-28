# fails at: The file belongs to root, and only root can change it
file=/etc/station/station.conf
chmod o+w "$file"
as learner sed 's/imperial/metric/' "$file" > /run/edited
as learner tee "$file" < /run/edited >/dev/null
