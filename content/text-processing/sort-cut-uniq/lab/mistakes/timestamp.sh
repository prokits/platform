# fails at: One date and gust per row
as learner bash -c 'sort -t, -k3,3nr /var/lib/station/readings/*08.csv |
  head -1 | cut -d, -f1,3 > ~/daily-max-gust.csv'
