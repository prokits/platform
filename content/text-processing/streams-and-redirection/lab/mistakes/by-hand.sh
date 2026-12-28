# fails at: The file problems.txt contains the error messages
as learner bash -c "find /etc/station /etc/ld.so.conf.d -name '*.conf' > /dev/null; find /etc -name '*.conf' > ~/conf-files.txt 2> /dev/null; echo none > ~/problems.txt"
