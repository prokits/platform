# fails at: There is a copy with today's date in its name
as learner bash <<'END'
cd ~/quoting
f="gust log.csv"
cp "$f" 'gust log $(date +%F).csv'
END
