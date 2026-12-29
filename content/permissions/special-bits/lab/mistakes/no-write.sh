# fails at: Amara and Tomas can create files, and other users cannot
# check: charts
mkdir /srv/charts
chgrp devs /srv/charts
chmod g+s,+t /srv/charts
