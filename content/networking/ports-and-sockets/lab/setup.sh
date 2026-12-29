# after: networking/dns
# Two things on gull: a port that a filter guards, and the station's page on the address where the week has left it.
# desk only has to be there.

# Whatever comes to port 7001 is thrown away without a word. leaves.sh takes this rule out again.
nft delete table inet try 2> /dev/null
nft -f - <<'RULES'
table inet try {
  chain in {
    type filter hook input priority 0;
    tcp dport 7001 drop comment "for the lesson on ports and sockets"
  }
}
RULES

# The page is on 127.0.0.1 when this lesson is opened for the first time. A later lesson may have opened it to the network
# already, and then there would be nothing to find. Only once: after that the site is the learner's.
mark=/var/lib/course/ports
site=/etc/nginx/sites-available/station
if [[ ! -e $mark ]]; then
  # Not if a later chapter has built on it.
  if ! grep -qE '^[^#]*(location|ssl|return)' $site && ss -Htln 'sport = 80' | grep -qv '127\.0\.0\.1:80'; then
    sed -i -E 's/^([[:space:]]*listen[[:space:]]+)([^;]*[:[:space:]])?80;/\1127.0.0.1:80;/' $site
    nginx -t -q 2> /dev/null && systemctl restart nginx
  fi
  mkdir -p "${mark%/*}" && touch $mark
fi
true

# on: desk
[ -d "$HOME_L" ]
