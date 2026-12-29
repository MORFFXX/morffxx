# Pixel assignment

Direct is identity. Mirror reverses columns. Permutation uses descending Fisher–Yates with the SDK integer hash of seed XOR index. Luminance ranks both inputs by 54R+183G+19B in encoded RGB. Radial maps increasing center distance to decreasing center distance with 16 bins per pixel radius. Counting sort uses 65,536 bins and raster ties, with the destination list reversed for radial. Strict assignment is distinct from collisions during reconstruction.

## Landscape-line experiment

Run `node --test tests/horizon.test.ts`. A 16×16 synthetic pair has opposite horizon slopes, equal sky areas and reversed contrast. Global luminance crosses the sky boundary for 240 pixels. Sorting by the known region first reduces crossings to zero while preserving a permutation. This deliberately favorable test assumes exact lines. It measures neither flow smoothness nor inferred perspective. Next compare unequal masks, occlusions, fine edges, neighboring displacement variation, temporal flicker and endpoints on real pairs before proposing a versioned Core option.
