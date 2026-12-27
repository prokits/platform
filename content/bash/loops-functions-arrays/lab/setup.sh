dir=$HOME_L/incoming-check
day=$READINGS/2026-12-12.csv
head -4 "$day" | give "$dir/-west.csv"
head -3 "$day" | give "$dir/north pier.csv"
sed -n '2,4p;4q' "$day" | give "$dir/south pier.csv"
awk 'NR==1; NR==2 {a=$0} NR==3 {print; print a; exit}' "$day" |
  give "$dir/east.csv"
head -3 "$day" | sed '3s/,[^,]*$//' | give "$dir/short.csv"
give "$dir/blank.csv" </dev/null
