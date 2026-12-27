# fails at: Search path in the interactive shell
as learner bash -c 'echo "export EDITOR=vim" >> ~/.profile'
as learner tee -a .bashrc >/dev/null <<'END'
PATH="$HOME/bin:$PATH"
END
