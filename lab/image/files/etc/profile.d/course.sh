# Closing the page is like pulling this machine's plug, and bash saves its history only when it exits.
# So on gull it adds each command to ~/.bash_history as soon as it has run.
[ -n "$BASH_VERSION" ] && PROMPT_COMMAND='history -a'
