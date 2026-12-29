answer_builtin() { grep -c =y "/boot/config-$(uname -r)"; }

check_usb() {
  local plan
  stage "The kernel cannot load the module any more"
  plan=$(modprobe -n -v usb-storage 2>&1)
  ! grep -q 'insmod .*usb-storage' <<< "$plan" || {
    grep -rqsE '^[[:space:]]*blacklist[[:space:]]+usb.storage' /etc/modprobe.d && fail "The line \`blacklist\` only stops the automatic loading. \`sudo modprobe usb-storage\` still loads the module, and so can another module that needs it. A line with \`install\` replaces the loading by another command."
    fail "\`modprobe usb-storage\` would still load the module. The settings for this are in files in \`/etc/modprobe.d\`, whose names end with \`.conf\`."
  }
  stage "The module is not in the kernel now"
  ! lsmod | grep -q '^usb_storage' || fail "The module \`usb_storage\` is still loaded from before. Remove it with \`sudo modprobe -r usb-storage\`, or restart gull."
  stage "Other modules can still be loaded"
  modprobe -n -v dummy 2>&1 | grep -q insmod || fail "The module \`dummy\` cannot be loaded any more, so your setting stops more than \`usb-storage\`. Look at the files in \`/etc/modprobe.d\`."
}

check_panic() {
  local value
  stage "The setting is in force"
  value=$(sysctl -n kernel.panic)
  [[ $value == 10 ]] || fail "The value of \`kernel.panic\` is $value at the moment."
  stage "The setting is in force again after a restart"
  sysctl -qw kernel.panic=0
  /usr/lib/systemd/systemd-sysctl 2> /dev/null
  value=$(sysctl -n kernel.panic)
  sysctl -qw kernel.panic=10
  [[ $value == 10 ]] || fail "After a restart, the value of \`kernel.panic\` would be $value. The settings are read from files in \`/etc/sysctl.d\` whose names end with \`.conf\`."
}
