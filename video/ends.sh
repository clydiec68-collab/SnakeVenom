#!/bin/bash
# first and last frame of every plate, for a quick check
mkdir -p out/ends; while read k d; do echo "$k $d"; done < out/plates.txt | nice xargs -P4 -L1 bash -c 'a=${0%_*}; b=${0##*_}; [ -f out/ends/$0.b.jpg ] || PAGE="plates.html?sp=$a&shot=$b&secs=$1" node render.mjs still 0.05 out/ends/$0.a.jpg $(echo "$1-0.1"|bc) out/ends/$0.b.jpg'
# blurred backgrounds behind the tables
mkdir -p out/bg; for k in russells_4:dark inland_0:inland forest_0:forest gaboon_0:gaboon indian_0:indian sawscaled_0:sawscaled mamba_0:mamba birdsnake_0:birdsnake brown_0:brown russells_0:russells krait_0:krait dubois_0:dubois terciopelo_0:terciopelo; do ffmpeg -y -v error -i out/ends/${k%:*}.b.jpg -vf "gblur=sigma=26,eq=brightness=-0.04" -q:v 3 out/bg/${k#*:}.jpg; done
