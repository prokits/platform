# after: boot-and-kernel/rescue-modes
# A service for PAM that no program uses. If it has a mistake, nobody is locked out.
if [[ ! -e /etc/pam.d/practice ]]; then
  cat > /etc/pam.d/practice <<'END'
# A service for practice. No program uses this file.
auth	[success=1 default=ignore]	pam_unix.so
auth	requisite			pam_deny.so
auth	required			pam_permit.so
account	required			pam_unix.so
END
  install -d /var/lib/course
  (cd /etc/pam.d && sha256sum common-* sudo sudo-i su su-l sshd login) > /var/lib/course/pam
fi
