# fails at: desk: the lines from Debian are still in `/etc/hosts`
# `tee` without -a: one line, and the rest of the file is gone.
# on: desk
echo '10.20.0.2 station' | tee /etc/hosts
