# fails at: Every complete day once, in date order
as learner bash -c 'cd /var/lib/station/readings
  LC_ALL=C sort -t, -k1.1,1.10 -k3,3nr *.csv |
    uniq -w10 | grep "^2" | sort -t, -k3,3nr |
    cut -d, -f1,3 | cut -c1-10,21- > ~/daily-max-gust.csv'
