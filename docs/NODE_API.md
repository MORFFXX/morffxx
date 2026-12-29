# Stage contract

stage(type,id,strength,rate) creates a leaf or group. IDs use 1–64 letters, digits, underscores or hyphens. Parent is null or a Group ID. Strength ranges from zero to one. Rate ranges from −12 to 12. Bloom and Spiral rotate, Vortex twists, Wave changes frequency and Scatter oscillates. enabled is Boolean. Use group(graph,ids,newID) or edit(graph,ids,patch) and retain the returned graph. Use compile to obtain enabled effective leaves. No dangling parents, duplicate IDs or cycles are allowed. Maximum 64 stages including groups.

Whirlpool rotates and pulls the central disk inward. See MATHEMATICS.md for its direct and composed paths. SDK definitions provide type-specific descriptions, parameter labels, ranges, steps and defaults. The desktop client reads these from GET contract. Graph errors now include node index, ID and offending group reference. editMaster(file, operation) edits a full master or asset-free preset.
