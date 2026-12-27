# fails at: desk: `/etc/hosts` still has the lines that came with Debian
# Every line with the domain in it is deleted, and desk's own is one of them.
# on: desk
sed -i '/station\.internal/d' /etc/hosts
echo '10.20.0.2 station' >> /etc/hosts
