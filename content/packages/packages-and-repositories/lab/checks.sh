# The package that brought ssh-keygen. dpkg -S prints it in front of a colon.
answer_owner() {
  dpkg -S /usr/bin/ssh-keygen | cut -d: -f1
}
# In the list of packages, every package has a line that begins with "Package:".
answer_covered() {
  grep -c '^Package:' /srv/mirror/Packages
}
