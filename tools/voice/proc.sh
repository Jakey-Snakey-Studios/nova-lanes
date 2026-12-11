#!/bin/bash
# raw Kokoro wav -> matched to the shipped D.E.N.I.S.E. lines: 44.1k mono, low cut, presence lift, compression, RMS about -16 dB, peaks under -2 dB
in=$1; out=$2
ffmpeg -v error -y -i "$in" -af "aresample=44100,highpass=f=170,equalizer=f=3000:t=q:w=0.8:g=3,highshelf=f=6500:g=-6,acompressor=threshold=-26dB:ratio=4:attack=4:release=70:makeup=1,volume=15dB,alimiter=limit=0.79:attack=3:release=40:level=false,adelay=50,apad=pad_dur=0.04" -ac 1 -ar 44100 "$out"
