# fails at: The copy has the same contents as the original
as learner bash <<'END'
cd ~/quoting
f="gust log.csv"
mv "$f" "gust log $(date +%F).csv"
END
