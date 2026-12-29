# fails at: The lock ends after 15 minutes
cat > /etc/pam.d/practice <<'END'
auth	requisite			pam_faillock.so preauth
auth	[success=1 default=ignore]	pam_unix.so
auth	[default=die]			pam_faillock.so authfail
auth	sufficient			pam_faillock.so authsucc
account	required			pam_unix.so
END
printf 'deny = 5
unlock_time = 15
' >> /etc/security/faillock.conf
