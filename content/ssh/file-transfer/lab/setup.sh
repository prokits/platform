# after: networking/dns ssh/ssh-basics ssh/ssh-keys
# ~/readings on desk: a copy of gull's readings that is no longer right. It is made only if there is none, because the home
# directory outlives a reload, and by then the learner may have put it in order. Whoever wants the old state back removes it
# and loads the page again.
#
# About 13 MB. The page keeps a home directory of up to 20 MB, so a second copy must not stay in there.
# on: desk
new=$HOME_L/.readings-new
if [ ! -e "$HOME_L/readings" ]; then
  rm -rf "$new"
  mkdir "$new"
  setsid -f timeout 50 bash -c "nc -l 10.20.0.3 4273 | tar -C '$new' --no-same-owner -xzf - && touch '$new/.whole'" > /dev/null 2>&1 < /dev/null
  for _ in {1..50}; do [ -z "$(ss -Hltn 'sport = 4273')" ] || break; sleep 0.1; done
  tell COPY wanted
fi

# on: gull
if [ "$COPY" = wanted ]; then
  # The copy is one of yesterday morning. Then 6 December still was a file of its own. Since last night it is in the archive.
  old=$(mktemp -d)
  { echo 'time,wind_kn,gust_kn,dir_deg,temp_c,pressure_hpa,wave_m,flag'; zcat /srv/archive/2026-12.csv.gz | grep '^2026-12-06'; } > "$old/2026-12-06.csv"
  touch -d '2026-12-06 23:59:50' "$old/2026-12-06.csv"
  cd "$READINGS"
  { ls 2026-12-??.csv 2027-01-0[1-4].csv; ls -- *.csv.gz; } 2> /dev/null |
    tar -cf - -T - -C "$old" 2026-12-06.csv | gzip -1 | nc -N -w 10 10.20.0.3 4273
  rm -r "$old"
fi

# on: desk
new=$HOME_L/.readings-new
if [ "$COPY" = wanted ]; then
  for _ in {1..100}; do [ ! -e "$new/.whole" ] || break; sleep 0.1; done
  [ -e "$new/.whole" ] || { echo "The readings could not be copied from gull to desk."; exit 1; }
  rm "$new/.whole"
  cd "$new"

  # Yesterday at nine this file ended here. That is what a copy made then looks like.
  sed -i '/^2027-01-04T09:00:10Z/,$d' 2027-01-04.csv
  touch -d '2027-01-04 09:00:00.310' 2027-01-04.csv

  # One gust in each of these two has its digits the wrong way round, so the size is the same. The first file has kept its
  # time as well, and the second has an older one than on gull.
  touch -r 2026-12-24.csv .time
  sed -i '/^2026-12-24T11:06:20Z/s/,12\.8,/,21.8,/' 2026-12-24.csv
  touch -r .time 2026-12-24.csv
  rm .time
  sed -i '/^2026-12-30T11:26:20Z/s/,11\.3,/,13.1,/' 2026-12-30.csv
  touch -d '2026-12-30 23:59:50' 2026-12-30.csv

  chown -Rh "$L:$L" .
  chmod 755 .
  touch -d '2027-01-04 09:00' .
  mv -T "$new" "$HOME_L/readings"
fi
