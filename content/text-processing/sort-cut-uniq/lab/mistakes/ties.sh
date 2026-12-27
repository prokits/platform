# fails at: Every complete day once, in date order
as learner bash -c 'sort -t, -k3,3nr /var/lib/station/readings/*08.csv |
  head -3 | cut -d, -f1,3 | cut -c1-10,21- | uniq > ~/daily-max-gust.csv'
