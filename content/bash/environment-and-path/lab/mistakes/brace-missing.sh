# fails at: There is a command today
# check: today
as learner tee -a .bashrc >/dev/null <<'END'
today() {
  tail -n 5 "/var/lib/station/readings/$(date +%F).csv"
END
