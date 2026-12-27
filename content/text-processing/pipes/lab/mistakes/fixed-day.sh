# fails at: Last three gale times on 20 December
as learner bash -c 'echo "grep gale /var/lib/station/readings/2026-12-08.csv | tail -n 3 | cut -d, -f1" > ~/last-gales'
