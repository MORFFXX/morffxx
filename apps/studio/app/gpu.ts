// Storage and copy flags from the WebGPU specification.
export async function mirror(w: number, h: number) {
  const gpu = (navigator as Navigator & { gpu?: any }).gpu;
  const adapter = await gpu?.requestAdapter();
  if (!adapter) return;
  const device = await adapter.requestDevice();
  try {
    const size = w * h * 4;
    const output = device.createBuffer({ size, usage: 128 | 4 }),
      read = device.createBuffer({ size, usage: 8 | 1 });
    const module = device.createShaderModule({
      code: `
@group(0) @binding(0) var<storage,read_write> result:array<u32>;
@compute @workgroup_size(64)
fn main(@builtin(global_invocation_id) gid: vec3<u32>){
let i=gid.x;
if(i<${w * h}u){ result[i]=i+${w - 1}u-2u*(i%${w}u); }
}`,
    });
    const pipeline = await device.createComputePipelineAsync({
      layout: "auto",
      compute: { module, entryPoint: "main" },
    });
    const encoder = device.createCommandEncoder(),
      pass = encoder.beginComputePass();
    pass.setPipeline(pipeline);
    pass.setBindGroup(
      0,
      device.createBindGroup({
        layout: pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: output } }],
      }),
    );
    pass.dispatchWorkgroups(Math.ceil((w * h) / 64));
    pass.end();
    encoder.copyBufferToBuffer(output, 0, read, 0, size);
    device.queue.submit([encoder.finish()]);
    await read.mapAsync(1);
    const map = new Uint32Array(read.getMappedRange().slice(0));
    read.unmap();
    if (!map.every((x, i) => x === i + w - 1 - 2 * (i % w))) return;
    return map;
  } finally {
    device.destroy();
  }
}

// Cache the pipeline, input pixels and staging buffer for the lifetime of a preview pair.
export async function createWhirlpool(
  w: number,
  h: number,
  a: Uint8Array,
  b: Uint8Array,
) {
  const gpu = (navigator as Navigator & { gpu?: any }).gpu;
  const adapter = await gpu?.requestAdapter();
  if (!adapter) return;
  const device = await adapter.requestDevice();
  let lost = false;
  device.lost.then(() => {
    lost = true;
  });
  try {
    const module = device.createShaderModule({
      code: `
@group(0) @binding(0) var<storage,read> source:array<u32>;
@group(0) @binding(1) var<storage,read> dest:array<u32>;
@group(0) @binding(2) var<storage,read_write> outputPixels:array<u32>;
@group(0) @binding(3) var<storage,read> settings:array<f32>;
const dims=vec2u(${w}u,${h}u);
fn premul(color:u32)->vec4f{
  let v=unpack4x8unorm(color);
  return vec4f(v.rgb*v.a,v.a);
}
fn samplePair(p:vec2i,t:f32)->vec4f{
  let xy=vec2u(clamp(p,vec2i(0),vec2i(dims)-vec2i(1)));
  let i=xy.y*dims.x+xy.x;
  return mix(premul(source[i]),premul(dest[i]),t);
}
@compute @workgroup_size(8,8)
fn main(@builtin(global_invocation_id) id:vec3u){
 if(any(id.xy>=dims)){return;}
 let p=vec2f(id.xy);
 let size=vec2f(dims);
 let center=(size-vec2f(1.0))*0.5;
 let d=p-center;
 let side=min(size.x,size.y);
 let timing=0.5+0.5*sin(6.0*p.x/size.x+4.0*p.y/size.y+settings[1]);
 let u=clamp((settings[0]-settings[2]*timing)/(1.0-settings[2]),0.0,1.0);
 let rim=max(0.0,1.0-4.0*dot(d,d)/(side*side));
 let pull=sin(3.14159265359*u)*settings[3]*rim*rim;
 let angle=settings[4]*pull;
 let pos=center+(1.0+0.6*pull)*(cos(angle)*d+sin(angle)*vec2f(d.y,-d.x));
 let xy=vec2i(floor(pos));
 let f=fract(pos);
 let top=mix(samplePair(xy,u),samplePair(xy+vec2i(1,0),u),f.x);
 let bottom=mix(samplePair(xy+vec2i(0,1),u),samplePair(xy+vec2i(1,1),u),f.x);
 let color=mix(top,bottom,f.y);
 outputPixels[id.y*dims.x+id.x]=pack4x8unorm(vec4f(color.rgb/max(color.a,1e-10),color.a));
}`,
    });
    const pipeline = await device.createComputePipelineAsync({
      layout: "auto",
      compute: { module, entryPoint: "main" },
    });
    const size = w * h * 4;
    const create = (usage: number, bytes = size) =>
      device.createBuffer({ size: bytes, usage });
    const buffers = [
      create(128 | 8),
      create(128 | 8),
      create(128 | 4),
      create(128 | 8, 20),
    ];
    const read = create(1 | 8);
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: buffers.map((buffer, binding) => ({
        binding,
        resource: { buffer },
      })),
    });
    device.queue.writeBuffer(buffers[0], 0, a);
    device.queue.writeBuffer(buffers[1], 0, b);
    return {
      dispose: () => device.destroy(),
      async draw(
        t: number,
        seed: number,
        delay: number,
        strength: number,
        rate: number,
      ) {
        if (lost) throw Error("GPU device lost");
        device.queue.writeBuffer(
          buffers[3],
          0,
          new Float32Array([t, seed % 31, delay, strength, rate]),
        );
        const encoder = device.createCommandEncoder(),
          pass = encoder.beginComputePass();
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, group);
        pass.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8));
        pass.end();
        encoder.copyBufferToBuffer(buffers[2], 0, read, 0, size);
        device.queue.submit([encoder.finish()]);
        await read.mapAsync(1);
        try {
          if (lost) throw Error("GPU device lost");
          return new Uint8ClampedArray(read.getMappedRange().slice(0));
        } finally {
          read.unmap();
        }
      },
    };
  } catch (error) {
    device.destroy();
    throw error;
  }
}
