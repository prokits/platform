# learner should get access to the serial port, and the guide of the sensor has forgotten the option -a: usermod -G replaces the whole list of groups. The shell
# of learner keeps its old groups until the next login. This happens once. The file keeps the groups from before.
mark=/var/lib/course/rescue
if [[ ! -e $mark ]]; then
  install -d /var/lib/course
  id -nG "$L" > "$mark"
  usermod -G dialout "$L"
  sync
fi
