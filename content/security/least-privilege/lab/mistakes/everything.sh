# fails at: Amara cannot do anything else as root
# The line from half of all guides. It works, and it is root.
cat > /etc/sudoers.d/amara <<'RULES'
amara ALL=(ALL) NOPASSWD: ALL
RULES
chmod 440 /etc/sudoers.d/amara
