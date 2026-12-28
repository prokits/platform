# fails at: The file belongs to root, and only root can change it
file=/etc/station/station.conf
as learner cp "$file" station.conf.new
as learner sed -i 's/imperial/metric/' station.conf.new
mv station.conf.new "$file"
