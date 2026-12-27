give "$HOME_L/interpreters/sh-test" 755 <<'SCRIPT'
#!/bin/sh
[[ -d /tmp ]]
SCRIPT
give "$HOME_L/interpreters/nope" 755 <<'SCRIPT'
#!/bin/nope
SCRIPT
printf '#!/bin/bash\r\n' | give "$HOME_L/interpreters/crlf" 755
