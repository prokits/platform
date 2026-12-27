as learner /bin/bash <<'SHELL'
mkdir -p ~/bin
cp --update=none ~/.profile ~/.profile.before-bin
cp --update=none ~/.bashrc ~/.bashrc.before-bin

# Debian's .profile already adds ~/bin when it exists.
grep -Fxq 'export EDITOR=nano' ~/.profile ||
  printf '\nexport EDITOR=nano\n' >> ~/.profile

if ! grep -Fxq '# Five station readings' ~/.bashrc; then
  cat >> ~/.bashrc <<'END'

# Five station readings
unalias today 2>/dev/null
today() {
  tail -n 5 "/var/lib/station/readings/$(date +%F).csv"
}
END
fi
bash -n ~/.profile && bash -n ~/.bashrc
SHELL
