# fails at: No other user can change the job
as learner chmod u+x nightly/save-summary
as learner sed -i "s|^day-summary |/usr/local/bin/day-summary |" nightly/save-summary
chmod 777 nightly/out
