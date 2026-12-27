# fails at: One saved pipeline
as learner bash -c 'grep gale | tail -n 3 | cut -d, -f1 > ~/last-gales' < "$READINGS/2026-12-08.csv"
