# fails at: cron may run the script
as learner sed -i "s|^day-summary |/usr/local/bin/day-summary |" nightly/save-summary
chown learner nightly/out
