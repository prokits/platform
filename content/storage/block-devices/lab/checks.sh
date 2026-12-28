# The image is /var/tmp/disk.img. Without one, the answers are those of the image in the lesson's transcripts.

# The byte at which partition two begins. The kernel uses the number that it read when the loop device was created, so
# this number decides where the line of the learner was written.
answer_place() {
  local loop first=()
  for loop in $(losetup --noheadings --output NAME --associated /var/tmp/disk.img 2>/dev/null); do
    first+=("$(cat "/sys/class/block/${loop##*/}p2/start" 2>/dev/null)")
  done
  [ -n "${first[*]}" ] || first=(51200)
  for start in ${first[*]}; do echo $((start * 512)); done
}

# The second header is in the last sector of the disk.
answer_copy() {
  local bytes
  bytes=$(stat -c %s /var/tmp/disk.img 2>/dev/null) || bytes=67108864
  echo $((bytes / 512 - 1))
}
