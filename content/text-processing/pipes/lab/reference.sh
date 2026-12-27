# With no file argument, grep reads whichever day bash receives on standard input.
as learner tee "$HOME_L/last-gales" >/dev/null <<'PIPELINE'
grep gale | tail -n 3 | cut -d, -f1
PIPELINE
