# fails at: The program that belongs to no package has no setuid
# check: audit
chmod u-s /usr/local/lib/catalogue
cp /usr/bin/id /srv/id
chmod u+s /srv/id
