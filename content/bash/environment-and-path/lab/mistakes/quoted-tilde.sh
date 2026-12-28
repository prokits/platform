# fails at: A new login finds the programs
# check: editor
as learner tee -a .profile >/dev/null <<'END'
PATH="~/bin:$PATH"
export EDITOR=nano
END
