#!/bin/bash
# Renders every snake clip the film needs, four at a time. Safe to stop and start again.
cd "$(dirname "$0")"; mkdir -p out/plates out/log
[ -f out/plates.txt ] || node plan.mjs plates > out/plates.txt
nice -n 5 xargs -a out/plates.txt -P4 -L1 bash -c 'a=${0%_*}; b=${0##*_}; [ -f out/plates/$0/done ] && exit; CANVAS=1 SECS=$1 PAGE="plates.html?sp=$a&shot=$b&secs=$1" node render.mjs film out/plates/$0 30 > out/log/$0.log 2>&1 && touch out/plates/$0/done'
echo finished; ls out/plates/*/done | wc -l
