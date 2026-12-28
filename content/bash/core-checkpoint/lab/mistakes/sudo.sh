# fails at: It runs without your settings
as learner chmod u+x nightly/save-summary
as learner sed -i "s|^day-summary |sudo /usr/local/bin/day-summary |" nightly/save-summary
chown learner nightly/out
