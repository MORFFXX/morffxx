# Motion

Clamp local progress u=(t−delay·field)/(1−delay). Delay is capped at 0.9. The field uses a seeded spatial sine or a 32-bit avalanche hash for permutation. Start from linear interpolation of matched pixel centers. Normalize both axes by the short edge. Each stage displaces the running position with gain strength·sin(πu).

Bloom attracts toward radius 0.51√(i/N) and angle iπ(3−√5) plus rotation. Spiral uses four arms with seeded angular jitter. Vortex rotates by gain·rate·exp(−2r). Wave offsets x then y by coupled sine and cosine. Scatter uses two hashed streams with sinusoidal modulation. These effects are analytical. The endpoint fast path copies normalized bytes exactly.

Whirlpool uses centered coordinates d in short-edge units. The isolated Direct pass evaluates pull = strength · sin(πu) · max(0, 1−4|d|²)². It samples the image pair at (1+0.6·pull) R(−rate·pull)d using premultiplied bilinear weights. The rim has zero slope and the entire footprint lies inside the image. Local time uses the seeded field at the output pixel. For a composed graph the forward stage instead rotates source particles and compresses their radius by a factor 1−0.42·pull using a 0.6 short-edge support. These are distinct approximations. Adding an active stage can change coverage.
