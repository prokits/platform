# fails at: The strongest gust for each date
# The whole timestamp decides the order before the gust gets a say.
as learner bash -c 'cd /var/lib/station/readings
  LC_ALL=C sort -t, -k1,1 -k3,3nr *.csv |
    uniq -w10 | grep "^2" | cut -d, -f1,3 |
    cut -c1-10,21- > ~/daily-max-gust.csv'
