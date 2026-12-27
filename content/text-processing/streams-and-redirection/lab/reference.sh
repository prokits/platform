# The missing day gives wc status 1 on both runs.
as learner bash -c '
  cd /var/lib/station/readings || exit 1
  wc -l 2026-12-12.csv 2026-11-29.csv > ~/counts 2> ~/errors
  wc -l 2026-12-12.csv 2026-11-29.csv > ~/audit 2>&1
  [ "$?" -eq 1 ]
'
