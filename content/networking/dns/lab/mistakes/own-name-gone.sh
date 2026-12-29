# fails at: desk: the lines from Debian are still in `/etc/hosts`
# Every line with the domain in it is deleted, and desk's own is one of them.
# on: desk
sed -i '/station\.internal/d' /etc/hosts
echo '10.20.0.2 station' >> /etc/hosts
