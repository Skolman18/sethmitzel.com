#!/bin/sh
# the whole house: sh build.sh RAYS OUT.bin . 4 rays to have a look (about 3 minutes), 36 for the finished one (a long time)
set -e; set -o pipefail 2>/dev/null || true; cd "$(dirname "$0")"
gcc -O3 -march=native -fopenmp bake.c -lm -o /tmp/bake 2>/dev/null; gcc -O3 -march=native -fopenmp see.c -lm -o /tmp/see 2>/dev/null
python3 house.py /tmp/house.npz | tail -1; python3 space.py /tmp/house.npz /tmp/cam.bin; python3 look_for.py /tmp/house.npz 60000 250
python3 pack.py /tmp/house.npz "$1" "$2" /tmp/cam.bin | tail -3
