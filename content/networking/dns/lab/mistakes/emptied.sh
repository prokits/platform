# fails at: desk: `/etc/hosts` still has the lines that came with Debian
# `tee` without -a: one line, and the rest of the file is gone.
# on: desk
echo '10.20.0.2 station' | tee /etc/hosts
