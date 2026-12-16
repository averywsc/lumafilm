// Lumafilm — film response, halation and scan. All paths use the same renderer.
const baseScan={exposure:0,lift:0,match:false,glow:100,grain:85}
function canvas(w,h){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c
}
function fitted(image,max,aspect,zoom=1,flip=false,c=null){
  const w=image.videoWidth||image.naturalWidth||image.width,h=image.videoHeight||image.naturalHeight||image.height
  aspect=aspect||w/h
  const cw=Math.min(w,h*aspect),ch=cw/aspect,scale=Math.min(1,max/Math.max(cw,ch))
  const W=Math.max(1,Math.round(cw*scale)), H=Math.max(1,Math.round(ch*scale))
  if(!c)c=canvas(W,H)
  if(c.width!==W||c.height!==H){c.width=W;c.height=H}
  const g=c.getContext('2d',{willReadFrequently:true})
  g.save()
  if(flip){g.translate(W,0);g.scale(-1,1)}
  g.drawImage(image,(w-cw/zoom)/2,(h-ch/zoom)/2,cw/zoom,ch/zoom,0,0,W,H)
  g.restore()
  return c
}
function blob(c,type='image/jpeg',q=.965){return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(Error('Cannot encode image')),type,q))}
async function decode(b){
  const i=new Image(), url=URL.createObjectURL(b)
  try{i.src=url;await i.decode();return i}finally{URL.revokeObjectURL(url)}
}
// Three separable box passes approximate a Gaussian, including on iOS Canvas.
function blurPass(a,b,w,h,r){
  for(let y=0;y<h;y++){
    const k=y*w
    let sum=a[k]*(r+1)
    for(let j=1;j<=r;j++)sum+=a[k+Math.min(j,w-1)]
    for(let x=0;x<w;x++){
      b[x*h+y]=sum/(2*r+1)
      sum+=a[k+Math.min(w-1,x+r+1)]-a[k+Math.max(0,x-r)]
    }
  }
}
function diffuse(field,w,h,r){
  let a=field.slice(),b=new Float32Array(a.length)
  for(let j=0;j<3;j++){
    blurPass(a,b,w,h,r);blurPass(b,a,h,w,r)
  }
  return a
}
function smooth(x){return x<=0?0:x>=1?1:x*x*(3-2*x)}
function highlight(r,g,b,gain){
  const l=(.22*r+.67*g+.11*b)*gain, peak=Math.max(r,g,b)*gain
  return .7*smooth((l-125)/113)+.3*smooth((peak-180)/74)
}
function film(src,stock,scan,ev=0,out=null,seed=3119){
  const w=src.width,h=src.height,m=Math.max(w,h)
  out=out||canvas(w,h)
  if(out.width!==w||out.height!==h){out.width=w;out.height=h}
  const ctx=out.getContext('2d'),frame=src.getContext('2d',{willReadFrequently:true}).getImageData(0,0,w,h),d=frame.data
  const recipe=profiles[stock],bw=!!recipe.mono,warm=stock===1
  const gr=scan.grain*.01*recipe.grain,glow=scan.glow*.01*recipe.glow
  const radius=recipe.radius||1,haloColor=recipe.halo||(bw?[1,1,1]:[1,.41,.09])
  const light=recipe.bloom||(bw?[1,1,1]:[1,1,1.08]),bias=recipe.bias
  const texture=recipe.texture||Math.max(.45,Math.min(1.25,recipe.grain))
  const falloff=recipe.vign??.37
  const stops=ev+scan.exposure
  const gain=Math.pow(2,.48*stops),lift=Math.pow(2,.45*(scan.lift-(scan.match?scan.exposure:0)))
  // Separate optical diffusion from the tighter warm backscatter at a highlight boundary.
  const step=Math.max(1,Math.ceil(m/780)),W=Math.ceil(w/step),H=Math.ceil(h/step)
  let tight,mid,wide
  if(glow){
    const f=new Float32Array(W*H)
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
      let energy=0
      const dx=Math.min(w-x*step,step),dy=Math.min(h-y*step,step)
      for(let j=0;j<dy;j++){
        let p=4*((y*step+j)*w+x*step)
        for(let k=0;k<dx;k++,p+=4)energy+=highlight(d[p],d[p+1],d[p+2],gain)
      }
      f[y*W+x]=energy/(dx*dy)
    }
    tight=diffuse(f,W,H,Math.max(1,Math.round(m/step*.004*radius)))
    mid=diffuse(f,W,H,Math.max(2,Math.round(m/step*.012*radius)))
    wide=diffuse(f,W,H,Math.max(3,Math.round(m/step*.042*radius)))
  }
  const curve=new Float32Array(1536)
  for(let i=0;i<curve.length;i++){
    if(recipe.curve){curve[i]=Math.min(255,recipe.curve[i]*lift);continue}
    const v=Math.max(0,(i-9)*(bw?1.19:1.105))
    const shoulder=v<182?v:182+70*(1-Math.exp((182-v)/70))
    curve[i]=Math.min(255,shoulder*lift)
  }
  let state=seed|1
  function noise(){state^=state<<13;state^=state>>>17;state^=state<<5;return state/2147483648}
  const grainLine=new Float32Array(w)
  function bilinear(field,i,j,u,v){
    return (field[i]*(1-u)+field[i+1]*u)*(1-v)+(field[j]*(1-u)+field[j+1]*u)*v
  }
  for(let y=0,p=0;y<h;y++){
    const fy=Math.max(0,Math.min(H-1,(y+.5)/step-.5)),row=(fy|0)*W,vy=(y/h-.5)**2
    const next=Math.min(row+W,(H-1)*W),vFrac=fy-(fy|0)
    let last=0
    for(let x=0;x<w;x++,p+=4){
      let r=d[p],g=d[p+1],b=d[p+2],lum=r*.23+g*.66+b*.11
      const shadow=1-smooth((lum*gain-20)/165),vign=1-falloff*(vy+(x/w-.5)**2)**1.55
      const exp=gain*vign
      let skin=0
      if(bw){
        const weights=recipe.mono
        r=g=b=r*weights[0]+g*weights[1]+b*weights[2]
      }
      else if(bias){
        // Reduce shifts in warm skin midtones. Target foliage and water independently.
        skin=(recipe.skin||0)*smooth((r-b)/46)*smooth((r-g+4)/25)*smooth((g-b+8)/22)
        const sat=recipe.sat+(1-recipe.sat)*skin
        const leaves=Math.max(0,Math.min(g-b,(g-r)*1.8+Math.max(0,g-b)*.35))
        const blue=Math.max(0,Math.min(b-r,b-g))
        r=lum+(r-lum)*sat;g=lum+(g-lum)*sat;b=lum+(b-lum)*sat
        if(recipe.infra){
          const red=Math.min(1,leaves/58)
          r+=leaves*1.35+red*48;g-=leaves*.72+red*28;b+=leaves*.22
        }else if(recipe.green){r+=leaves*recipe.green;b-=leaves*recipe.green*.44}
        if(recipe.teal)g+=blue*recipe.teal
      }
      else if(warm){r=r*1.09+5;g=g*.96+1;b=b*.88+9*shadow}
      else{r=r*.975-5*shadow;g=g*1.01+2*shadow;b=b*1.035+7*shadow}
      r=curve[Math.min(1535,Math.max(0,r*exp|0))]
      g=curve[Math.max(0,Math.min(1535,g*exp|0))]
      b=curve[Math.max(0,Math.min(1535,b*exp|0))]
      if(bias){
        const level=(r*.23+g*.66+b*.11)/255
        const lo=1-smooth(level*2),hi=smooth(level*2-1),md=(1-hi-lo)*(1-skin*.6)
        r+=bias[0]*lo+bias[3]*md+bias[6]*hi
        g+=bias[1]*lo+bias[4]*md+bias[7]*hi
        b+=bias[2]*lo+bias[5]*md+bias[8]*hi
      }
      if(glow){
        const fx=Math.max(0,Math.min(W-1,(x+.5)/step-.5)),ix=Math.min(W-2,fx|0),u=fx-ix
        const i=row+ix,j=next+ix,mask=highlight(d[p],d[p+1],d[p+2],gain)
        const near=step===1||W===1?tight[row+(fx|0)]:bilinear(tight,i,j,u,vFrac)
        const soft=step===1||W===1?mid[row+(fx|0)]:bilinear(mid,i,j,u,vFrac)
        const far=step===1||W===1?wide[row+(fx|0)]:bilinear(wide,i,j,u,vFrac)
        const halo=glow*(82*Math.max(0,near-mask)+48*Math.max(0,soft-mask))
        const bloom=glow*(soft*48+far*68)*(1-.77*mask)
        r+=(bloom*light[0]+halo*haloColor[0])*(1-r/255)
        g+=(bloom*light[1]+halo*haloColor[1])*(1-g/255)
        b+=(bloom*light[2]+halo*haloColor[2])*(1-b/255)
      }
      if(gr){
        const n=noise()+noise(),amount=gr*(3+7*Math.sqrt(Math.max(0,1-(g/128-1)**2)))
        const v=(n+.34*texture*(last+grainLine[x]))*amount
        const corr=Math.max(0,texture-1)*.46
        last=n+corr*last;grainLine[x]=n+corr*grainLine[x]
        r+=v;g+=v;b+=v
        if(!bw){r+=noise()*amount*.52;g+=noise()*amount*.32;b+=noise()*amount*.68}
      }
      d[p]=r;d[p+1]=g;d[p+2]=b
    }
  }
  ctx.putImageData(frame,0,0)
  return out
}
// Baseline little-endian uncompressed RGB TIFF.
function tiff(c){
  const w=c.width,h=c.height,bytes=w*h*3,buf=new ArrayBuffer(152+bytes),v=new DataView(buf)
  const short=(o,n)=>v.setUint16(o,n,true),long=(o,n)=>v.setUint32(o,n,true)
  short(0,0x4949);short(2,42);long(4,8);short(8,11)
  let k=10
  function tag(id,type,val,n=1){short(k,id);short(k+2,type);long(k+4,n);long(k+8,val);k+=12}
  tag(256,4,w);tag(257,4,h);tag(258,3,146,3);tag(259,3,1);tag(262,3,2)
  tag(273,4,152);tag(274,3,1);tag(277,3,3);tag(278,4,h);tag(279,4,bytes);tag(284,3,1)
  short(146,8);short(148,8);short(150,8)
  const d=c.getContext('2d').getImageData(0,0,w,h).data,o=new Uint8Array(buf)
  for(let p=0,j=152;p<d.length;p+=4){o[j++]=d[p];o[j++]=d[p+1];o[j++]=d[p+2]}
  return new Blob([buf],{type:'image/tiff'})
}
