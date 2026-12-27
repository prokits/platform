# For a learner who leaves this lesson halfway: takes away its fault, and the name server that does not exist, so that desk
# finds gull again. The mark of setup.sh goes with the fault, and the fault comes back with the lesson. Finished work stays.
# only a part: the line for `station` is the learner's, and no later lesson needs it
# on: desk
if grep -qE '^10\.20\.0\.9[[:space:]].*gull' /etc/hosts; then
  sed -i '/^# gull has moved/d; /^10\.20\.0\.9[[:space:]].*gull/d' /etc/hosts
  rm -f /var/lib/course/dns
fi
if ! grep -qE '^nameserver[[:space:]]+10\.20\.0\.1$' /etc/resolv.conf; then
  printf 'search station.internal\nnameserver 10.20.0.1\noptions timeout:1 attempts:1\n' > /etc/resolv.conf
fi
true
