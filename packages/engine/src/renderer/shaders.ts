export const MESH_SHADER = /* wgsl */ `
struct Uniforms {
  mvp: mat4x4<f32>,
  normalMat: mat4x4<f32>,
  color: vec4<f32>,
}

@group(0) @binding(0) var<uniform> u: Uniforms;

struct VSOut {
  @builtin(position) clip: vec4<f32>,
  @location(0) normal: vec3<f32>,
  @location(1) color: vec3<f32>,
}

@vertex
fn vs(@location(0) position: vec3<f32>, @location(1) normal: vec3<f32>) -> VSOut {
  var out: VSOut;
  out.clip = u.mvp * vec4<f32>(position, 1.0);
  out.normal = (u.normalMat * vec4<f32>(normal, 0.0)).xyz;
  out.color = u.color.xyz;
  return out;
}

@fragment
fn fs(input: VSOut) -> @location(0) vec4<f32> {
  let n = normalize(input.normal);
  let light = normalize(vec3<f32>(0.35, 0.85, 0.25));
  let ndotl = max(dot(n, light), 0.0);
  let hemi = n.y * 0.5 + 0.5;
  let sky = vec3<f32>(0.45, 0.47, 0.52);
  let ground = vec3<f32>(0.16, 0.17, 0.2);
  let ambient = mix(ground, sky, hemi);
  let lit = input.color * (ambient + ndotl * 0.7);
  return vec4<f32>(lit, 1.0);
}
`;
