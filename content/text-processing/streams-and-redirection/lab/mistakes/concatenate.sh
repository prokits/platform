# fails at: Both streams in write order
as learner bash -c '
  cd /var/lib/station/readings || exit 1
  wc -l 2026-12-12.csv 2026-11-29.csv > ~/counts 2> ~/errors
  cat ~/counts ~/errors > ~/audit
'
