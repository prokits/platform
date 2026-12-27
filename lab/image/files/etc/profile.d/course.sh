# Closing the page is like pulling this machine's plug, and bash saves its history only when it exits.
# So on gull it adds each command to ~/.bash_history as soon as it has run.
[ -n "$BASH_VERSION" ] && PROMPT_COMMAND='history -a'

# A serial line starts without two settings that every terminal window has: show Ctrl+C as ^C and an arrow key as ^[[A,
# and let Ctrl+W and Ctrl+V work outside bash.
[ -t 0 ] && stty echoctl iexten
