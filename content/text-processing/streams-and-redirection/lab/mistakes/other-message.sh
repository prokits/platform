# fails at: The file problems.txt contains the error messages
sh -c "find /etc -name '*.conf' 2>/dev/null" > /dev/null
as learner bash -c "find /etc -name '*.conf' > ~/conf-files.txt 2> /dev/null; ls /etc/nothing 2> ~/problems.txt; true"
