#!/usr/bin/env bash
# Run from mouse-alone with the original review photos in reviews/refs.
set -eu
mkdir -p public/assets/paintings
refs="$PWD/reviews/refs"
cd public/assets/paintings

# Rectify the four inner corners of each print, excluding the overlapping frame.
magick "$refs/8.JPG" -auto-orient -resize '964x1714!' \
  -define distort:viewport=512x768+0+0 -distort Perspective \
  '54,294 0,0  780,398 511,0  781,1470 511,767  108,1690 0,767' \
  -strip -quality 90 arch.webp
magick "$refs/9.JPG" -auto-orient -resize '1714x964!' \
  -define distort:viewport=768x512+0+0 -distort Perspective \
  '78,12 0,0  1698,145 767,0  1340,938 767,511  280,914 0,511' \
  -strip -quality 90 sunset.webp

# Corner coordinates in a normalized 500 x 281 preview, clockwise from top left.
print() {
  magick "$refs/$1.JPG" -auto-orient -resize '2000x1124!' \
    -define distort:viewport="${3}x${4}+0+0" -distort Perspective \
    "$(($5*4)),$(($6*4)) 0,0  $(($7*4)),$(($8*4)) $3,0 \
     $(($9*4)),$((${10}*4)) $3,$4  $((${11}*4)),$((${12}*4)) 0,$4" \
    -strip -quality 88 "$2.webp"
}
print 1 storm 640 448 64 28 397 34 385 260 75 260
print 2 field 480 360 84 51 366 51 367 260 84 260
print 4 willows 480 320 84 36 406 42 430 263 62 266
print 5 snow 480 360 88 11 414 19 425 254 110 262
print 3 mountain 224 320 165 17 235 19 234 117 167 117
print 3 bouquet 280 320 287 3 400 3 390 129 277 129
print 3 tulips 192 288 426 30 469 33 464 113 420 111
print 3 mill 160 160 147 171 179 170 178 199 148 200
print 3 village 320 240 213 174 316 170 313 239 212 249
print 3 tree 224 320 359 187 408 184 402 255 355 263
magick "$refs/kitchen.png" -crop 226x310+12+0 +repage -strip -quality 94 ../backsplash.webp
