# fails at: It runs without your settings
as learner chmod u+x nightly/save-summary
as learner sed -i "s|^day-summary |/usr/local/bin/day-summary |" nightly/save-summary
