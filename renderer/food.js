// Local-space food materials and relief for the Lapis stretch rig (Three r128).
// Coordinates below are in drawing units, x measured from the centre.
window.LapisFood = function (T, scale) {
  'use strict';
  const linear = hex => new T.Color(hex).convertSRGBToLinear();
  const recipes = {
    // base colour, grain strength, gloss, surface pattern
    lapis: [0xf35879, .09, .62, 1], serimuka: [0x74b438, .18, .42, 2],
    talam: [0x45983c, .12, .52, 3], keklapis: [0xf3bf53, .41, .09, 4],
    onde: [0x76ac3d, .55, .21], ladoo: [0xf99d16, .67, .23],
    koci: [0x508336, .24, .09, 5], hinompuka: [0x71903e, .24, .32, 5],
    pelita: [0x517931, .18, .42, 6], celorot: [0x95a448, .23, .37, 7],
    angku: [0xdf3024, .15, .65, 8], bahulu: [0xe7a345, .53, .08, 9],
    bulan: [0xc87529, .35, .33, 10], tart: [0xf2bb58, .42, .18, 11],
    kapit: [0xe4a34e, .39, .1, 12], huat: [0xf490a8, .42, .07, 13],
    ketayap: [0x78b039, .48, .21, 14], apambalik: [0xd08a31, .51, .16, 15],
    karipap: [0xe29a3e, .54, .22, 16], mysorepak: [0xf3b440, .69, .14, 17],
    pinjaram: [0xbd6627, .54, .26, 18], putu: [0xfaf0d9, .43, .12, 19],
    putupiring: [0xfff4df, .37, .12, 20], vadai: [0xb85c19, .73, .23, 21],
    cincin: [0x94451e, .42, .33, 22], jalebi: [0xf9740b, .17, .8],
    murukku: [0xd88627, .55, .19], kuihjala: [0xc89245, .42, .18]
  };
  function random(seed) {
    return () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  }
  // One small repeating noise field shared across all characters and outfits.
  const rng = random(74), data = Uint8Array.from({ length: 256 * 256 * 4 }, () => rng() * 256);
  const noise = new T.DataTexture(data, 256, 256, T.RGBAFormat);
  noise.wrapS = noise.wrapT = T.RepeatWrapping;
  noise.generateMipmaps = true;
  noise.minFilter = T.LinearMipmapLinearFilter;
  noise.magFilter = T.LinearFilter;
  noise.needsUpdate = true;

  const surface = `
    vec3 p = foodPosition;
    vec2 uvFood = (p.xy + p.z * vec2(.71,-.83)) / 256.;
    vec2 uvCross = (p.xy + p.z * vec2(-.87,.67)) / 256.;
    vec4 fine = .65*texture2D(grains, uvFood * 1.35) + .65*texture2D(grains, uvCross * 1.51) - .65;
    vec4 crumb =  .6*texture2D(grains, uvFood * .47) + .6*texture2D(grains, uvCross * .39) - .6;
    float mottling = texture2D(grains,uvFood*.14).r - .5;
    float x = p.x, y = p.y + .24*sin(.29*x+.18*p.z) + .24*crumb.r;
    float a = atan(p.x, p.z + .0001);
    vec2 q = vec2(x,y-65.);
    float r = length(q);
    float theta = atan(q.y,q.x+.0001);
    vec3 cream = vec3(.91,.82,.69);
    vec3 food = diffuseColor.rgb;
    if (pattern == 1) {
      float layer = (y-18.)/12.;
      food = y < 30. ? vec3(.76,.019,.071) : mix(food,vec3(1.,.84,.79),mod(floor(layer),2.));
      food *= .76 + .24*smoothstep(0.,.09,abs(fract(layer+.5)-.5));
    } else if (pattern == 2 && y>68.) {
      food = cream * (.93 + crumb.r*.58 + fine.g*.34);
    } else if (pattern == 3 && y<49.) food = cream;
    else if (pattern == 4) {
      float row = (y-20.)/13.7;
      float cell = mod(floor((x+30.)/15.) + floor(row),4.);
      if (cell == 0.) food = vec3(.78,.068,.043);
      if (cell == 2.) food = vec3(.083,.35,.072);
      food *= .55+.45*smoothstep(0.,.16,fract(row*3.));
      if(abs(x)>28. || y<22. || y>100.) food = vec3(.41,.13,.027);
    } else if (pattern >= 5 && pattern <= 7) {
      float fold = pattern==7 ? y-a*2.55 : y+.48*abs(x);
      food *= .84 + .16*sin(fold*3.2) + .12*sin(fold*.6);
      if(pattern==5) food *= x<0. ? .78 : 1.12;
      if(pattern==6 && y<40.) food = cream;
      if(pattern==7 && y<34.) food = vec3(.32,.105,.033);
      if(pattern==7 && fract(fold/16.)<.09) food *= .52;
    } else if (pattern==8 || pattern==9 || pattern==10 || pattern==11) {
      float petals = pattern==9 ? 8. : 12.;
      food *= 1. - smoothstep(17.,36.,r)*(.31+.26*cos(theta*petals));
      if(pattern==11 && r<21.) food = vec3(.92,.206,.012);
    } else if(pattern==12) {
      vec2 grid = abs(fract((a*22.+vec2(y,-y))/12.)-.5);
      food *= .68+.39*smoothstep(.02,.15,min(grid.x,grid.y));
      if(y<18.) food*=.4;
    } else if(pattern==13) {
      if(y>70.) food=cream*(.82+.18*cos(a*32.));
      else food*=1.-.43*smoothstep(.72,1.,cos(4.*a))*(1.-smoothstep(20.,48.,y));
    } else if(pattern==14) food *= .74+.27*smoothstep(.01,.17,fract((y+.18*x)/21.));
    else if(pattern==15 && y>87.) food = vec3(.98,.61,.14);
    else if(pattern==16) food *= 1.-.34*smoothstep(.71,1.,length(vec2(x/38.,(102.-y)/72.)));
    else if(pattern==17) food *= y<40. ? .64 : 1.-.55*smoothstep(.23,.42,crumb.g);
    else if(pattern==18 && y>92.) food*=1.38;
    else if(pattern==19 || pattern==20) {
      if(y < (pattern==19 ? 36. : 47.)+2.*crumb.b) food=vec3(.32,.115,.037);
      if(pattern==20 && y>94.) food=vec3(.063,.29,.041);
      if(pattern==19) food*=.87+.13*cos(y+sin(a*10.));
    } else if(pattern==21 && crumb.r>.34) food*=vec3(.15,.47,.12);
    else if(pattern==22) food*=.8+.2*cos(r*1.5);
    food *= 1. + grain*(fine.r*1.3 + crumb.g + mottling*.8);
    food *= .98 - .23*smoothstep(72.,104.,y);
    vec4 clothes = mapTexelToLinear(texture2D(map,vUv));
    food = mix(food, clothes.rgb, clothes.a*smoothstep(-1.,1.,p.z));
    diffuseColor.rgb = mix(food, vec3(1.,.53,.064)*(.48+dot(food,vec3(.3,.5,.2))), gold);
  `;
  function material(id, map, golden) {
    const [color, grain, gloss, pattern = 0] = recipes[id];
    const m = new T.MeshPhongMaterial({ color: linear(color), map,
      shininess: 12 + gloss*68, specular: new T.Color().setScalar(gloss*.23) });
    m.onBeforeCompile = shader => {
      const params = { grains: noise, grain, pattern, gold: golden ? 1 : 0 };
      for (const key in params) shader.uniforms[key] = { value: params[key] };
      shader.vertexShader = 'varying vec3 foodPosition;\n' + shader.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
         foodPosition = vec3(position.x, -position.y, position.z) / ${scale} + vec3(0.,100.,0.);`);
      shader.fragmentShader = `varying vec3 foodPosition;
        uniform sampler2D grains;
        uniform int pattern;
        uniform float grain, gold;
      ` + shader.fragmentShader.replace('#include <map_fragment>', surface)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal = normalize(normal + grain*(fine.xyz*.69 + crumb.xyz*.43));`);
    };
    return m;
  }

  // Generate relief once per character. Instancing keeps hundreds of grains to one draw.
  const tau = 2*Math.PI, { sin, cos } = Math;
  const grainGeo = new T.SphereGeometry(1, 7, 5);
  function dress(id, shape, golden, outfit) {
    const group = new T.Group(), random01 = random(1729);
    group.scale.setScalar(scale);
    const point = (x,y,z) => new T.Vector3(x,100-y,z);
    const depth = (x,y) => shape.zAt ? shape.zAt(x*scale,(100-y)*scale)/scale : shape.front/scale;
    const finish = color => new T.MeshPhongMaterial({ color: linear(golden ? 0xffbc32 : color), shininess: 33 });
    function beads(color, count, place) {
      const mesh = new T.InstancedMesh(grainGeo,finish(color),count), obj = new T.Object3D();
      let used = 0;
      for (let i=0; i<count; i++) {
        const coords = place(i, i*tau/count);
        if (!coords) continue;
        const [x,y,z,w,h,d,angle=0,tilt=0] = coords;
        if (outfit && y>85) continue;
        obj.position.copy(point(x,y,z));
        obj.scale.set(w,h,d);
        obj.rotation.set(0,tilt,angle,'YXZ');
        obj.updateMatrix();
        mesh.setMatrixAt(used,obj.matrix);
        mesh.setColorAt(used,new T.Color().setScalar(.68+.45*random01()));
        used++;
      }
      mesh.count = used;
      group.add(mesh);
    }
    function cord(color, width, turns, path) {
      const n = Math.ceil(turns*64);
      const points = Array.from({ length:n+1 }, (_,i) => point(...path(i/n*tau*turns,i/n)));
      group.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),n,width,8),finish(color)));
    }
    if (id==='onde' || id==='ladoo') {
      const coconut = id==='onde';
      beads(coconut ? 0xfffbed : 0xffaf25, coconut ? 950 : 810, () => {
        const a = random01()*tau, v = 2*random01()-1, r = (coconut?36:34)*Math.sqrt(1-v*v);
        const x = r*sin(a), z = r*cos(a), y = (coconut?65:66)+v*(coconut?36:34);
        if (z>0 && Math.abs(x)<23 && y>51 && y<78) return;
        return [x,y,z,coconut?1+random01()*2:2,coconut ? .7:1.9,coconut ? .73:1.6,random01()*tau,a];
      });
    }
    if (id==='serimuka' || id==='apambalik' || id==='mysorepak') {
      const rice = id==='serimuka', nuts = id==='apambalik';
      beads(rice?0xfff5db:nuts?0xb16524:0xe5932e, rice?225:80, () => {
        const x = (random01()-.5)*(nuts?69:51), y = nuts?89+random01()*9:rice?70+random01()*27:43+random01()*53;
        if(!rice && !nuts && Math.abs(x)<20 && y<72) return;
        return [x,y,depth(x,y)-.32, rice?2.1:1.3,1,.9,random01()*tau];
      });
    }
    // Small toppings follow the surface so that turning the rig reveals their thickness.
    if (id==='ladoo' || id==='vadai') {
      const sweet = id==='ladoo';
      beads(sweet ? 0x92a53e : 0x46622b, sweet ? 12 : 24, (_,a) => {
        const r = 24+random01()*6, x = r*cos(a), y = 66-r*sin(a);
        const z = depth(x,y);
        if (z < 2 || (Math.abs(x)<20 && y>50 && y<80)) return;
        return [x,y,z,2.6,1.05,.84,a+.6];
      });
    }
    if (id==='putupiring' || id==='putu') {
      const top = id==='putu' ? 30 : 42;
      beads(0xfff9e7,90,(_,a)=>{
        const y = top+1+random01()*6;
        const r = depth(0,y);
        return [r*sin(a),y,r*cos(a),1.8,.63,.8,a*3,a];
      });
    }
    if (id==='karipap') beads(0xe2993e,32,i=>{
      const a = Math.PI*(i+.5)/32;
      return [36*cos(a),101-69*sin(a),5,5,3.2,4,a+.65];
    });
    if (id==='tart' || id==='bahulu') {
      const tart = id==='tart';
      beads(tart?0xf5bc58:0xe49e41,tart?12:8,(_,a)=>
        [26*cos(a),65-26*sin(a),0,12,tart?9:13,8,a]);
    }
    if (id==='angku' || id==='bulan' || id==='tart') {
      const ang = id==='angku';
      cord(ang?0xf33623:id==='tart'?0xffbd47:0xeb9039,1.55,1,a=>{
        const r = (id==='tart'?22:27)+1.6*cos(12*a);
        const x=r*cos(a), y=65-r*sin(a);
        return [x,y,depth(x,y)-.38];
      });
    }
    if (id==='murukku' || id==='jalebi' || id==='kuihjala') {
      const lace = id==='kuihjala', syrup = id==='jalebi';
      cord(lace?0xf8c56c:syrup?0xff7408:0xe4902d,lace?1.18:syrup?4.4:3.3,lace?32:2.55,(a,t)=>{
        const r = lace?27+9*sin(a*2.14):18+17*t;
        return [r*cos(a),65-r*sin(a),lace?6+1.7*cos(a*3.07):5+1.6*sin(a*4)];
      });
    }
    if (id==='putu') cord(0xfff4dd,1.05,20,(a,t)=>{
      const y=38+61*t+1.1*sin(a*9), r=depth(0,y)-.55;
      return [r*sin(a),y,r*cos(a)];
    });
    if (id==='hinompuka') cord(0xb98245,1.3,1,a=>[30*sin(a),39+2*cos(a),14*cos(a)]);
    if (id==='kapit' || id==='ketayap') {
      const roll = id==='ketayap';
      cord(roll?0x924516:0xa56024,1.8,2.7,(a,t)=>{
        const r = (roll?17:15)*t;
        return [r*cos(a),(roll?21:15)+.17*r,r*sin(a)];
      });
    }
    return group;
  }
  return { material, dress };
};
