# fails at: The services of gull are unchanged
cat > /etc/pam.d/practice <<'END'
auth	requisite			pam_faillock.so preauth
auth	[success=1 default=ignore]	pam_unix.so
auth	[default=die]			pam_faillock.so authfail
auth	sufficient			pam_faillock.so authsucc
account	required			pam_unix.so
END
sed -i '/pam_unix.so/i auth requisite pam_faillock.so preauth' /etc/pam.d/common-auth
printf 'deny = 5
unlock_time = 900
' >> /etc/security/faillock.conf
