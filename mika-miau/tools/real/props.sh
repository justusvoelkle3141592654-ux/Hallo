#!/bin/sh
# Reduces the Poly Haven models for the browser (fewer triangles, 512 px WebP textures).
# sh tools/real/props.sh <fetch.mjs work folder> <out folder>   (needs npx and @gltf-transform/cli)
set -e
src=$1; out=$2; mkdir -p "$out"
opt() { # id simplify-ratio simplify-error (ratio 1 = keep all triangles)
  f=$(ls "$src/models/$1/"*.gltf)
  simplify=true; [ "$2" = "1" ] && simplify=false
  npx gltf-transform optimize "$f" "$out/$1.glb" --compress false --texture-compress webp --texture-size 512 \
    --join false --flatten false --instance false --palette false --simplify $simplify --simplify-ratio "$2" --simplify-error "$3"
}
opt Barrel_01 1 0.002
opt barrel_03 1 0.002
opt wooden_crate_01 1 0.002
opt metal_trash_can 1 0.002
opt street_lamp_01 0.4 0.002
opt rock_moss_set_01 0.15 0.02
opt rock_moss_set_02 0.15 0.02
opt namaqualand_boulder_02 0.04 0.02
