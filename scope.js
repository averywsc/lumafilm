// Normalized image coordinates are shared by the loupe and the 3D emulsion model.
let scopeControl
function gestures(node,pan,zoom,orbit,reset){
  const points=new Map()
  let previous=0
  function vector(){
    const [a,b]=points.values()
    if(!b)return {x:a.x,y:a.y,d:0,angle:0}
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y),angle:Math.atan2(a.y-b.y,a.x-b.x)}
  }
  node.onpointerdown=e=>{
    if(e.target.closest('button'))return
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    node.setPointerCapture(e.pointerId)
    if(points.size===1&&Date.now()-previous<300){reset();previous=0}
    else previous=Date.now()
  }
  node.onpointermove=e=>{
    if(!points.has(e.pointerId))return
    const a=vector()
    points.set(e.pointerId,{x:e.clientX,y:e.clientY})
    const b=vector()
    if(a.d&&b.d){
      zoom(b.d/a.d,b.x,b.y)
      if(orbit)orbit(b.angle-a.angle,(b.y-a.y)*.01)
    }else if(orbit&&e.shiftKey)orbit((b.x-a.x)*.012,(b.y-a.y)*.012)
    else pan(b.x-a.x,b.y-a.y)
  }
  node.onlostpointercapture=node.onpointerup=node.onpointercancel=e=>points.delete(e.pointerId)
  node.onwheel=e=>{e.preventDefault();zoom(Math.exp(-clamp(e.deltaY,-200,200)*.0035),e.clientX,e.clientY)}
}
function zoomFrame(host,c){
  let z=1,x=0,y=0
  function paint(){
    const dx=host.clientWidth*(z-1)/2,dy=host.clientHeight*(z-1)/2
    x=clamp(x,-dx,dx);y=clamp(y,-dy,dy)
    c.style.transform='translate('+x+'px,'+y+'px) scale('+z+')'
  }
  gestures(host,(a,b)=>{x+=a;y+=b;paint()},(s,X,Y)=>{
    const r=host.getBoundingClientRect(),next=clamp(z*s,1,20)
    x+=(X-r.left-r.width/2-x)*(1-next/z);y+=(Y-r.top-r.height/2-y)*(1-next/z)
    z=next;paint()
  },null,()=>{z=z>1?1:3;paint()})
}
function scope(){
  show('scope',nav('Grain microscope',round('scopeSettings','settings','Microscope settings'),btn('scopeDone','Done','pill'))+
    '<div class="center" id="modes">'+btn('scopeMode:photo','Photo','choice on')+btn('scopeMode:grain','Grain','choice')+
    '</div><div id="scopeView"><canvas></canvas><div id="mag"></div><div id="scale"></div>'+
    '<button id="mini" data-act="fullFrame"><div><img alt="" src="'+current.thumb+'"><b></b></div>Full frame</button></div>'+
    '<div class="center">'+btn('zoomOut','−','choice','Zoom out')+btn('zoomIn','+','choice','Zoom in')+'</div>'+
    '<div class="note" id="hint">Drag to pan. Pinch or scroll to zoom. Two fingers orbit. '+btn('got','Got it','')+'</div>')
  const area=el('scopeView'),c=$('#scopeView canvas'),g=c.getContext('2d')
  let x=.5,y=.5,z=1,grain=false,angle=.36,tilt=.68,W,H,w,h,spin=false,raf=0
  const scan=full,mono=!!profiles[current.stock].mono
  // Cached sprites for thousands of individual grains, shaded and depth sorted.
  const sprites=['#fa422c','#21d761','#2670ff','#c7c3bd'].map(col=>{
    const s=canvas(44,44),t=s.getContext('2d'),grad=t.createRadialGradient(15,12,0,22,22,22)
    grad.addColorStop(0,'#fff');grad.addColorStop(.26,col);grad.addColorStop(.72,col);grad.addColorStop(1,'#090908')
    t.fillStyle=grad;t.beginPath();t.arc(22,22,21.8,0,Math.PI*2);t.fill()
    return s
  })
  function particles(){
    const rx=clamp(Math.floor(scan.width*x),0,scan.width-1),ry=clamp(Math.floor(scan.height*y),0,scan.height-1)
    const data=scan.getContext('2d').getImageData(rx-20,ry-20,41,41).data
    let seed=76521
    function random(){seed=seed*16807%2147483647;return seed/2147483647}
    const sa=Math.sin(angle),ca=Math.cos(angle),st=Math.sin(tilt),ct=Math.cos(tilt)
    const grains=[],mag=Math.min(W,H)*.7*z/640
    for(let i=0;i<5100;i++){
      const a=random()*2-1,b=random()*2-1,k=i%3,dep=(k-1)*.145+(random()-.5)*.15
      const p=4*((20+Math.floor(b*20))*41+20+Math.floor(a*20))
      const power=data[p+k]/255
      const radius=(.013+random()*.025)*(.72+power*.72)*(.8+current.scan.grain/425)*Math.pow(profiles[current.stock].grain,.29)
      if(random()>.27+power*.65)continue
      const X=a*ca-b*sa,Y=b*ca+a*sa,Z=Y*st+dep*ct,scale=mag/(1.3-.23*Z)
      grains.push([Z,W/2+X*scale,H/2+(Y*ct-dep*st)*scale,scale*radius,mono?3:k])
    }
    grains.sort((a,b)=>a[0]-b[0])
    for(const [Z,u,v,r,k] of grains){
      g.globalAlpha=clamp(.87+Z*.2,.52,1)
      g.drawImage(sprites[k],u-r,v-r,r*2,r*2)
    }
    g.globalAlpha=1
  }
  function draw(){
    raf=0
    const factor=Math.min(devicePixelRatio,2)
    W=Math.round(area.clientWidth*factor);H=Math.round(area.clientHeight*factor)
    if(c.width!==W||c.height!==H){c.width=W;c.height=H}
    const f=Math.min(W/scan.width,H/scan.height)*z
    w=scan.width*f;h=scan.height*f
    const dx=Math.min(.5,W/(2*w)),dy=Math.min(.5,H/(2*h))
    x=clamp(x,dx,1-dx);y=clamp(y,dy,1-dy)
    g.fillStyle='black';g.fillRect(0,0,W,H)
    if(grain)particles()
    else g.drawImage(scan,W/2-w*x,H/2-h*y,w,h)
    el('mag').textContent='Zoom '+(z<10?Number(z.toFixed(1)):Math.round(z))+'×'+(grain?' · 3D':'')
    el('scale').textContent='≈ '+Math.round(5000/z)+' μm'
    const r=$('#mini b')
    Object.assign(r.style,{width:dx*200+'%',height:dy*200+'%',left:(x-dx)*100+'%',top:(y-dy)*100+'%'})
    $('#mini div').style.background='black'
  }
  function paint(){if(!raf)raf=requestAnimationFrame(draw)}
  function orbit(a,b){if(grain){angle+=a;tilt=clamp(tilt+b,-1.55,1.55);paint()}}
  function pan(a,b){
    if(spin&&grain)return orbit(a*.012,b*.012)
    x-=a/area.clientWidth*W/w;y-=b/area.clientHeight*H/h;paint()
  }
  function zoomBy(s,X,Y){
    const nz=clamp(z*s,grain?128:1,grain?2048:256)
    if(X!==undefined&&!grain){
      const r=area.getBoundingClientRect()
      x+=((X-r.left)/r.width-.5)*W/w*(1-z/nz)
      y+=((Y-r.top)/r.height-.5)*H/h*(1-z/nz)
    }
    z=nz;paint()
  }
  function mode(v){
    grain=v;z=grain?640:1
    all('#modes button').forEach((b,i)=>b.classList.toggle('on',i===Number(grain)));paint()
  }
  gestures(area,pan,zoomBy,orbit,()=>mode(false))
  scopeControl=(a,id)=>{
    if(a==='scopeMode')mode(id==='grain')
    if(a==='zoomOut')zoomBy(1/1.6)
    if(a==='zoomIn')zoomBy(1.6)
    if(a==='got'){el('hint').hidden=true;paint()}
    if(a==='fullFrame'){x=y=.5;mode(false)}
    if(a==='scopeSettings')popup('Grain microscope','<p>Grain models the red, green and blue layers using the scan at the center of the view. The scale assumes a 35 mm film frame and is approximate.</p><p>Twist with two fingers or hold Shift while dragging to rotate. Double-tap to return to the full photo.</p>'+btn('orbit',spin?'Drag to pan':'Drag to rotate','action primary'))
    if(a==='orbit'){spin=!spin;if(!grain)mode(true);closePopup()}
  }
  const ro=new ResizeObserver(()=>{if(!area.isConnected){ro.disconnect();return}paint()})
  ro.observe(area);draw()
}
