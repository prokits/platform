# End the text after the current line, before sscanf measures how long it is.
sed -i 's/^        if (sscanf/        *end = 0;\n        if (sscanf/' "$HOME_L/gusts.c"
as learner bash -c 'cd && gcc -g -O1 -o gusts gusts.c'
