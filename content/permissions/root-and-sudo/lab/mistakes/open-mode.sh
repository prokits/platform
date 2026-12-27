# fails at: Owned by root:root with mode 644
file=/etc/station/station.conf
chmod o+w "$file"
as learner sed 's/imperial/metric/' "$file" > /run/edited
as learner tee "$file" < /run/edited >/dev/null
