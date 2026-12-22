// Surface of the 3D kuih (Three r128): each part's own colour, plus fine grain, gloss, festive clothes and the golden look.
// The shapes themselves are in models/. Coordinates below are in drawing units, x measured from the centre.
window.LapisFood = function (T, scale) {
  'use strict';
  const recipes = {
    // grain strength, gloss. Steamed kuih are smooth and moist; baked and fried ones are rough or glazed.
    lapis: [.07, .5], serimuka: [.12, .42], talam: [.08, .5], keklapis: [.3, .1],
    onde: [.16, .3], ladoo: [.42, .3], koci: [.16, .22], hinompuka: [.16, .28],
    pelita: [.1, .36], celorot: [.14, .3], angku: [.07, .65], bahulu: [.45, .1],
    bulan: [.32, .33], tart: [.36, .3], kapit: [.34, .14], huat: [.13, .2],
    ketayap: [.16, .28], apambalik: [.42, .22], karipap: [.42, .26], mysorepak: [.5, .16],
    pinjaram: [.44, .28], putu: [.26, .16], putupiring: [.14, .16], vadai: [.55, .24],
    cincin: [.38, .33], jalebi: [.14, .8], murukku: [.45, .22], kuihjala: [.34, .24]
  };
  // One small repeating noise field shared across all characters and outfits.
  let seed = 74;
  const rng = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const noise = new T.DataTexture(Uint8Array.from({ length: 256 * 256 * 4 }, () => rng() * 256), 256, 256, T.RGBAFormat);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.generateMipmaps = true;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.magFilter = T.LinearFilter;
  noise.needsUpdate = true;

  const surface = `
    #include <color_fragment>
    vec3 p = foodPosition;
    vec2 uvFood = (p.xy + p.z * vec2(.71,-.83)) / 256.;
    vec2 uvCross = (p.xy + p.z * vec2(-.87,.67)) / 256.;
    vec4 fine = .65*texture2D(grains, uvFood * 1.35) + .65*texture2D(grains, uvCross * 1.51) - .65;
    vec4 crumb = .6*texture2D(grains, uvFood * .47) + .6*texture2D(grains, uvCross * .39) - .6;
    float mottling = texture2D(grains, uvFood*.14).r - .5;
    vec3 food = diffuseColor.rgb;
    food *= 1. + grain*(fine.r*.8 + crumb.g*.7 + mottling*.6);
    food *= 1. - .16*smoothstep(80.,110.,p.y);
    if (dressed > .5) {   // clothes wrap round the kuih from the front
      vec4 cloth = sRGBToLinear(texture2D(clothes, vec2(.5 + atan(p.x, p.z)*34./120., 1. - p.y/120.)));
      food = mix(food, cloth.rgb, cloth.a);
    }
    diffuseColor.rgb = mix(food, vec3(1.,.53,.064)*(.48+dot(food,vec3(.3,.5,.2))), gold);
  `;
  // clothes: a texture 120 x 120 drawing units, or null
  function material(id, clothes, golden) {
    const [grain, gloss] = recipes[id];
    const m = new T.MeshPhongMaterial({ vertexColors: true, shininess: 12 + gloss*68, specular: new T.Color().setScalar(gloss*.2) });
    m.onBeforeCompile = shader => {
      const params = { grains: noise, clothes: clothes || noise, dressed: clothes ? 1 : 0, grain, gold: golden ? 1 : 0 };
      for (const key in params) shader.uniforms[key] = { value: params[key] };
      shader.vertexShader = 'varying vec3 foodPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         foodPosition = vec3(position.x, -position.y, position.z) / ${scale} + vec3(0.,100.,0.);`);
      shader.fragmentShader = `varying vec3 foodPosition;
        uniform sampler2D grains, clothes;
        uniform float grain, gold, dressed;
      ` + shader.fragmentShader.replace('#include <color_fragment>', surface)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal = normalize(normal + grain*(fine.xyz*.6 + crumb.xyz*.4));`);
    };
    return m;
  }
  return { material };
};
