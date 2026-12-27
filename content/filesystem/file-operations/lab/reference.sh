# The quotes keep the pattern for find, which also looks in older/. cp -p keeps the times.
as learner sh -c '
  cd ~/incoming
  mkdir -p ~/archive bad
  find . -name "*.csv" -exec cp -p -t ~/archive {} +
  mv -- *.tmp bad/
  find ~/incoming -name "*handover*" > ~/found.txt
'
