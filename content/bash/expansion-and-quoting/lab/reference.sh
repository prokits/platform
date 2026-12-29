as learner bash <<'END'
cd ~/quoting
f="gust log.csv"
cp "$f" "gust log $(date +%F).csv"
END
