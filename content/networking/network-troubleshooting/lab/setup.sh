# after: networking/dns networking/ports-and-sockets
# tomas has begun to move the station to new addresses, and has stopped halfway: the router has not been changed yet. Three
# settings are ahead of their time, two on gull and one on desk. They go in once. Whoever has put one of them right and
# opens the lesson again does not find it wrong a second time.
#
# The scripts of the two lessons named above run before this one, and they put nginx and desk's name server in order. If
# they had to do that just now, the learner had not done it, and the fault goes in again. They have done it just now if
# the file is younger than lib.sh, which is written anew whenever a lesson is opened.
opened=/usr/local/lib/course/lib.sh
mark=/var/lib/course/new-addresses
site=/etc/nginx/sites-available/station
new=$([[ -e $mark ]] || echo yes)

# nginx was down already when the lesson was opened.
was_down() {
  local since
  since=$(systemctl show nginx -p InactiveEnterTimestamp --value)
  [[ -n $since ]] && (($(date -d "$since" +%s) < $(stat -c %Y $opened)))
}

if [[ $new ]]; then
  # The gateway, with the comment that a careful administrator leaves.
  sed -i -E '0,/^[[:space:]]*gateway[[:space:]]/s|^([[:space:]]*)gateway[[:space:]].*|\1# new router, see /srv/team/new-addresses.txt\n\1gateway 10.20.0.254|' /etc/network/interfaces
  systemctl restart networking
fi
if [[ $new ]] || { [[ $site -nt $opened ]] && was_down; }; then
  # A later chapter may have added to the site, so only the address of port 80 is touched. nginx does not start with it.
  sed -i -E '0,/^([[:space:]]*listen[[:space:]]+)([^;#]*[:[:space:]])?80;/s//\110.20.0.20:80;/' $site
  systemctl restart nginx 2> /dev/null
fi
if [[ $new ]]; then
  cat > /srv/team/new-addresses.txt <<'NOTE'
New addresses, from next week

router 10.20.0.1 to 10.20.0.254
gull 10.20.0.2 to 10.20.0.20

I have started to change the settings on gull and desk. But the router
still has its old address. It has to be changed first, so please use the
old addresses until then.
tomas
NOTE
  chown tomas:devs /srv/team/new-addresses.txt
  chmod 664 /srv/team/new-addresses.txt
  mkdir -p "${mark%/*}" && touch $mark
fi
true

# on: desk
opened=/usr/local/lib/course/lib.sh
mark=/var/lib/course/new-addresses
if [[ ! -e $mark || /etc/resolv.conf -nt $opened ]]; then
  sed -i -E 's/^nameserver[[:space:]].*/nameserver 10.20.0.254/' /etc/resolv.conf
  mkdir -p "${mark%/*}" && touch $mark
fi
true
