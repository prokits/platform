as "$L" mkdir -p "$HOME_L/bin"
dir=$HOME_L/coast

# Ten minutes of measurements from one of our own days, dated as 12 December.
part() {
  sed -n "1p;3001,3060p;3060q" "$READINGS/$1.csv" | sed "s/$1/2026-12-12/"
}
part 2026-12-10 | give "$dir/west.csv"
part 2026-12-14 | give "$dir/north pier.csv"
part 2026-12-15 | tail -n +2 | give "$dir/south pier.csv"
part 2026-12-16 | head -c -21 | give "$dir/harbour.csv"
# This station sent its two halves in the wrong order.
part 2026-12-18 | awk 'NR == 1 { print; next } NR <= 31 { first = first $0 "\n"; next } { print } END { printf "%s", first }' |
  give "$dir/east.csv"
give "$dir/lighthouse.csv" </dev/null
give "$dir/stations.txt" <<'END'
271 west
272 east
273 north pier
274 south pier
275 harbour
276 lighthouse
277 breakwater
END
