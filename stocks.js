// IDs are stored with each negative. Append new entries without reordering them.
// Tone anchors use input levels 0, 32, 64, 128, 192, 224, 255.
// Dye bias is specified independently in shadows, middle tones and highlights.
const profiles=[
  {name:'Liminal 640T',group:'Night',iso:640,note:'Cool shadows and a warm rim around lights.',grain:1,glow:1},
  {name:'Impossible 640T',group:'Night',iso:640,note:'Amber light, warm reds and a wider glow.',grain:1,glow:1.23},
  {name:'Technoir BW',group:'B&W',iso:400,note:'Deep blacks and punchy, silver highlights.',grain:1.35,glow:1,mono:[.23,.66,.11]},
  {name:'Neon 800T',group:'Night',iso:800,note:'Violet shadows and pink neon trails.',
    tone:[4,20,50,125,205,232,248],bias:[8,-3,20,9,-6,13,5,-6,5],sat:1.26,glow:1.38,halo:[1,.16,.56],bloom:[1,.79,1.12],radius:1.24,grain:1.12},
  {name:'Harbour 500T',group:'Night',iso:500,note:'Petrol blues, deep teal and copper light.',
    tone:[2,21,56,124,192,221,241],bias:[-10,8,10,-9,6,4,13,3,-11],sat:.98,glow:1.1,halo:[1,.37,.06],grain:.86,teal:.38},
  {name:'Sol 200',group:'Daylight',iso:200,note:'Honey highlights and sun-warmed greens.',
    tone:[8,33,70,142,207,233,248],bias:[6,1,-4,10,4,-11,4,0,-14],sat:1.1,glow:.78,halo:[1,.56,.14],grain:.73,green:.24},
  {name:'Alpine 50D',group:'Daylight',iso:50,note:'Clear blues and crisp slide-film contrast.',
    tone:[1,16,48,127,207,236,251],bias:[-2,0,3,-3,0,6,2,2,1],sat:1.33,glow:.38,radius:.65,grain:.29,vign:.25},
  {name:'Coast 100D',group:'Daylight',iso:100,note:'Airy aquas, pale skies and lifted shadows.',
    tone:[15,48,86,154,213,235,248],bias:[-9,4,7,-12,5,4,4,4,-2],sat:.9,glow:.72,grain:.47,teal:.42,vign:.15},
  {name:'Meadow 400D',group:'Daylight',iso:400,note:'Forest greens and muted earth tones.',
    tone:[7,28,58,126,199,228,244],bias:[-2,5,0,-6,7,-6,3,4,-8],sat:.9,glow:.65,green:-.43,grain:.95},
  {name:'Linen 160',group:'Portrait',iso:160,note:'Natural skin tones and creamy whites.',
    tone:[10,42,82,150,207,230,246],bias:[1,0,2,6,2,-2,4,1,-4],sat:.82,glow:.55,grain:.43,vign:.19,skin:.8},
  {name:'Petal 400',group:'Portrait',iso:400,note:'Rose midtones and soft backlit edges.',
    tone:[16,47,82,144,203,226,242],bias:[6,-2,6,12,-1,5,9,1,-2],sat:.79,glow:1.08,halo:[1,.51,.49],bloom:[1,.87,.92],radius:1.4,grain:.72,skin:.52},
  {name:'Umber 320',group:'Portrait',iso:320,note:'Bronze skin, rich browns and soft gold.',
    tone:[4,23,56,130,195,222,238],bias:[4,-1,-4,14,2,-11,10,4,-11],sat:.73,glow:.79,grain:.76,skin:.63,vign:.51},
  {name:'Silver 100',group:'B&W',iso:100,note:'Fine grain and long, luminous greys.',
    tone:[6,36,75,143,204,230,247],mono:[.4,.53,.07],glow:.66,grain:.39,vign:.21},
  {name:'Metro 3200',group:'B&W',iso:3200,note:'Coarse grain and hard streetlight contrast.',
    tone:[2,11,38,127,218,243,253],mono:[.14,.52,.34],glow:1.03,grain:1.83,texture:1.9,vign:.55},
  {name:'Ember IR',group:'Special',iso:400,note:'False-colour crimson foliage and cyan skies.',
    tone:[7,24,57,134,203,234,249],bias:[5,-2,4,3,1,4,4,1,-1],sat:1.13,glow:.85,grain:.9,teal:.36,infra:true},
  {name:'Instant 600',group:'Special',iso:600,note:'Faded blacks and a soft cream cast.',
    tone:[27,49,75,134,189,213,231],bias:[1,4,1,7,1,-5,11,5,-10],sat:.73,glow:1.05,grain:1.01,vign:.75,radius:1.58,texture:1.3},
  {name:'Bleach 250',group:'Special',iso:250,note:'Muted colour with dense, metallic shadows.',
    tone:[0,13,44,129,218,241,251],bias:[0,0,4,-4,1,4,0,1,-1],sat:.36,glow:.5,grain:1.13,vign:.4},
  {name:'Cross 100',group:'Special',iso:100,note:'Blue shadows and acidic yellow highlights.',
    tone:[6,21,57,141,221,242,253],bias:[-6,3,21,1,9,-4,9,5,-25],sat:1.29,glow:.68,grain:.82,teal:.2}
]
const stocks=profiles.map(p=>p.name)
// Monotone cubic interpolation gives smooth roll-off through the shoulder.
function stockCurve(a){
  const x=[0,32,64,128,192,224,255]
  const slope=a.slice(1).map((v,i)=>(v-a[i])/(x[i+1]-x[i]))
  const tangent=a.map((_,i)=>i===0?slope[0]:i===6?slope[5]:2/(1/slope[i-1]+1/slope[i]))
  const table=new Float32Array(1536)
  for(let j=0;j<6;j++){
    const width=x[j+1]-x[j]
    for(let k=0;k<width;k++){
      const t=k/width,s=1-t
      table[k+x[j]]=a[j]*s*s*(1+2*t)+a[j+1]*t*t*(1+2*s)+width*s*t*(s*tangent[j]-t*tangent[j+1])
    }
  }
  for(let i=255;i<table.length;i++)table[i]=255-(255-a[6])*Math.exp((255-i)*tangent[6]/(255-a[6]))
  return table
}
for(const p of profiles)if(p.tone)p.curve=stockCurve(p.tone)
