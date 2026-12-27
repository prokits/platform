# fails at: Owned by root:root with mode 644
file=/etc/station/station.conf
as learner cp "$file" station.conf.new
as learner sed -i 's/imperial/metric/' station.conf.new
mv station.conf.new "$file"
