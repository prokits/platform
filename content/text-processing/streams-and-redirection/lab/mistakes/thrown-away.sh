# fails at: The file problems.txt contains the error messages
as learner bash -c "find /etc -name '*.conf' > ~/conf-files.txt 2> /dev/null; true"
