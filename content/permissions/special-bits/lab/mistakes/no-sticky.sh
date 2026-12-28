# fails at: Nobody can delete the files of somebody else
# check: charts
mkdir /srv/charts
chgrp devs /srv/charts
chmod 2775 /srv/charts
