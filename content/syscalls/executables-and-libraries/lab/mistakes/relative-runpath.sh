# fails at: It starts without any variable
cd "$HOME_L/programs" && as "$L" gcc -o wind source/wind.c -Llib -lunits -Wl,-rpath,lib
