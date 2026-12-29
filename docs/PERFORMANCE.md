# CPU reference measurements

npm run benchmark samples one Gravity well midpoint per size with two identical opaque white buffers on Node 24.23.0, Darwin 21.6.0, Intel Core i7-4770HQ at 2.20 GHz and seed 161803. These timings exclude decoding, display and video delivery.

| Size | Current inverse pass ms | Previous Mirror + Vortex ms |
|---|---:|---:|
|640×360|55|106|
|1280×720|180|349|
|1920×1080|456|796|
|2560×1440|761|1397|
|3840×2160|1694|3265|
|4096×2160|1839|3343|

The two versions produce different pictures. These single samples do not establish a general speedup. Final process RSS was 267,796,480 bytes. It is not an isolated peak measurement. WebGPU has no measured result here.

The direct inverse pass avoids the full forward accumulation buffer. Radial assignment reuses one rank order. The preview worker caches assignment across parameter edits and queues only the latest pending seek. The Whirlpool shader retains its device, pipeline, inputs and staging buffer across frames, while returning one RGBA frame per draw.
