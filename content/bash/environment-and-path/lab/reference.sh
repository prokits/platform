as learner /bin/bash <<'SHELL'
mkdir -p ~/bin
cp --update=none ~/.profile ~/.profile.old
cp --update=none ~/.bashrc ~/.bashrc.old

# Debian's .profile adds ~/bin by itself when the directory exists.
grep -Fxq 'export EDITOR=nano' ~/.profile ||
  printf '\nexport EDITOR=nano\n' >> ~/.profile

if ! grep -q '^today()' ~/.bashrc; then
  cat >> ~/.bashrc <<'END'

today() {
  tail -n 5 "/var/lib/station/readings/$(date +%F).csv"
}
END
fi
bash -n ~/.profile && bash -n ~/.bashrc
SHELL
