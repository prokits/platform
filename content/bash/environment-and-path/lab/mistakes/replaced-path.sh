# fails at: Search path in the interactive shell
as learner bash -c 'echo "export EDITOR=nano" >> ~/.profile'
as learner tee -a .bashrc >/dev/null <<'END'
if ! shopt -q login_shell; then
  PATH=~/bin
fi
END
