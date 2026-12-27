# fails at: Search path in the login shell
as learner tee -a .profile >/dev/null <<'END'
PATH="~/bin:$PATH"
export EDITOR=nano
END
