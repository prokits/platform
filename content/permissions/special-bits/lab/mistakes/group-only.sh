# fails at: New files belong to the group devs
# check: charts
mkdir /srv/charts
chgrp devs /srv/charts
chmod 1775 /srv/charts
