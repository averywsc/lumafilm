'use strict'
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s)),el=id=>document.getElementById(id)
const paths={
 settings:'M3 6h10m4 0h4M3 12h4m4 0h10M3 18h11m4 0h3 M17 6a2 2 0 1 1-4 0 2 2 0 1 1 4 0M11 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0M18 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 camera:'M3 6h4l2-3h6l2 3h4q1 0 1 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 1-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
 flip:'M3 6h4l2-3h6l2 3h4q1 0 1 2v10q0 2-2 2H4q-2 0-2-2V8q0-2 1-2ZM8 12a4 4 0 0 1 7-2l1 1m0-3v3h-3m3 3a4 4 0 0 1-7 2l-1-1m0 3v-3h3',
 import:'M12 2v13m-5-5 5 5 5-5M8 6H6l-4 7v7q0 1 2 1h16q2 0 2-1v-7l-4-7h-2M2 13h5l2 4h6l2-4h5',
 off:'M3 3l18 18M10 6l4-5-1 8h5l-2 3m-3 4-4 6 1-8H5l3-4',
 bolt:'M14 2 5 14h6l-1 8 9-13h-6z',photos:'M6 3h15v15H6ZM2 6v16h16M6 15l5-5 3 3 2-2 5 5M16 7h1',
 close:'M5 5l14 14M19 5 5 19',info:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M10 11h2v6m-2 0h4M12 7v.5',
 back:'M15 4l-8 8 8 8',next:'M9 4l8 8-8 8',play:'M6 4v16l13-8z',pause:'M6 4h4v16H6zM14 4h4v16h-4z',
 export:'M12 15V2m-5 5 5-5 5 5M7 9H5q-1 0-1 2v9q0 2 2 2h12q2 0 2-2v-9q0-2-1-2h-2',
 scope:'M8 3H5Q3 3 3 5v3m0 8v3q0 2 2 2h3m8 0h3q2 0 2-2v-3m0-8V5q0-2-2-2h-3',check:'M4 12l5 5 11-11',
 scan:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M7 10h5m-2.5-2.5v5M13 15h4'
}
const icon=n=>`<svg aria-hidden="true" class="ico" viewBox="0 0 24 24" fill="${['play','pause','bolt'].includes(n)?'currentColor':'none'}" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.55"><path d="${paths[n]}"/></svg>`
const btn=(a,t,c='action',label='')=>`<button class="${c}" data-act="${a}" ${label?'aria-label="'+label+'"':''}>${t}</button>`
const round=(a,n,title)=>btn(a,icon(n),'round',title)
const nav=(t,l='',r=btn('close','Done','pill'))=>`<div class="nav"><div>${l}</div><h2>${t}</h2><div>${r}</div></div>`
const signed=(v,n=1)=>(v>=0?'+':'')+v.toFixed(n)
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
const page=el('page'),finder=el('finder'),feed=el('feed'),sample=el('sample')
const defaults={stock:0,format:'JPEG',quality:'Standard',fast:false,haptic:true,manual:false,iso:640,speed:125,save:false,aspect:0,notify:false,favourites:[],...baseScan}
let demo=sample,draftStock=0
let pref={...defaults},db,items=[],current,editing=false,picked=new Set(),savedScroll=0,screen='camera',busy=false
let stream=null,facing='environment',zoom=1,ev=0,flash=0,bright=.4,dev=false,draft,full,editSrc,toastTimer,loopTimer,renderId=0
const ratios=[2/3,3/4,1,9/16],ratioLabels=['3:2','4:3','1:1','16:9']
const speeds=[15,30,60,125,250,500,1000,2000],isos=[100,200,400,640,800,1600,3200]
try{Object.assign(pref,JSON.parse(localStorage.getItem('lumafilm1')))}catch{}
function savePrefs(){try{localStorage.setItem('lumafilm1',JSON.stringify(pref))}catch{}}
function buzz(ms=12){if(pref.haptic)navigator.vibrate?.(ms)}
function toast(message,duration=2500){
  clearTimeout(toastTimer);el('toast').textContent=message;el('toast').hidden=false
  toastTimer=setTimeout(()=>el('toast').hidden=true,duration)
}
function popup(title,html){
  el('sheet').innerHTML=nav(title)+html;el('shade').hidden=false
  el('sheet').scrollTop=0
}
function closePopup(){el('shade').hidden=true;el('sheet').innerHTML=''}
function show(name,html){
  el('toast').hidden=true
  if(name!=='scope'&&name!=='frame')full=null
  if(name!=='scan')editSrc=null
  renderId++;screen=name;page.hidden=name==='camera';page.className=name;page.innerHTML=html||''
  el('camera').hidden=!page.hidden
  if(name==='camera'){layout();preview()}
  else if(name==='gallery'||name==='frame'||name==='scope')stopLive()
}
const setting=(key,label,choices)=>`<label class="row">${label}<select data-pref="${key}">${choices.map((s,i)=>`<option value="${key==='stock'?i:s}" ${pref[key]===(key==='stock'?i:s)?'selected':''}>${s}</option>`).join('')}</select></label>`
const toggle=(key,label,obj=pref)=>`<label class="row">${label}<input type="checkbox" data-pref="${key}" ${obj[key]?'checked':''}></label>`
const row=(a,t,r=icon('next'))=>btn(a,t+r,'row')
const value=(k,v)=>['glow','grain'].includes(k)?v+'%':signed(v,2)+' stops'
function range(k,t,min,max,step,obj){
  const v=obj[k]
  return `<label class="range"><span class="between">${t}<output>${value(k,v)}</output></span><input aria-label="${t}" data-pref="${k}" type="range" min="${min}" max="${max}" step="${step}" value="${v}" style="--p:${100*(v-min)/(max-min)}%"></label>`
}
const scanTools=obj=>range('exposure','Film exposure',-4,3,.05,obj)+toggle('match','Match scan brightness',obj)+range('lift','Scan lift',-1,3,.05,obj)+
 '<div class="chips">'+[0,1,2,3].map(i=>btn('lift:'+i,i?'−'+i+' + lift':'Normal','choice')).join('')+'</div>'+range('glow','Glow',0,200,1,obj)+range('grain','Grain',0,200,1,obj)
function meterFace(){
  let ticks=''
  for(let i=-22;i<=22;i++)ticks+=`<path transform="rotate(${i*6} 50 50)" d="M50 7v${i%4?3:6}" stroke="${i>15?'#ec623c':'#dfd9c7'}" stroke-width="${i%4?.8:1.35}"/>`
  el('meter').innerHTML=ticks+`<g font-size="13" font-family="Georgia" fill="#e8e4d7"><text x="21" y="76">L</text><text x="24" y="36">M</text><text x="64" y="36">H</text><text x="39" y="78" font-size="7" letter-spacing="2">EV</text></g><g id="needle"><path d="M47 54 50 13 53 54Z" fill="#ec4933"/><circle cx="50" cy="51" r="4" fill="#aa3022"/></g>`
}
function layout(){
  const well=el('well'),r=ratios[pref.aspect],w=Math.min(well.clientWidth*(r<.7?.815:.92),(well.clientHeight-22)*r)
  finder.style.width=w+'px';finder.style.height=w/r+'px'
}
new ResizeObserver(layout).observe(el('well'))
function meter(){
  const iso=pref.manual?pref.iso:profiles[pref.stock].iso
  const speed=pref.manual?pref.speed:stream?Math.round(30+bright*220):125
  el('iso').textContent=dev?'—':iso;el('speed').textContent=dev?'—':'1/'+speed+' s'
  el('needle').style.transform='rotate('+clamp(-102+bright*183+exposure()*21,-128,128)+'deg)'
}
function exposure(){
  return ev+(pref.manual?Math.log2(pref.iso/640*125/pref.speed):0)+(flash===1||flash===2&&bright<.27?1:0)
}
function labels(){
  el('stock').textContent=stocks[pref.stock]
  el('aspect').textContent=ratioLabels[pref.aspect];el('ev').textContent=signed(ev);el('zoom').textContent=zoom+'x'
  el('flash').innerHTML=icon(flash?'bolt':'off')+'<small>'+['Off','On','Auto'][flash]+'</small>'
  el('flip').querySelector('small').textContent=facing==='environment'?'Rear':'Front'
  el('source').innerHTML=stream?'LIVE':'DEMO '+icon('shuffle')
  el('source').disabled=!!stream
  el('live').hidden=!!stream
  meter()
}
let small
function preview(){
  clearTimeout(loopTimer)
  if(screen!=='camera'||dev||!demo.naturalWidth||document.hidden||browsing)return
  if(stream&&!feed.videoWidth){loopTimer=setTimeout(preview,120);return}
  small=fitted(stream?feed:demo,stream?500:900,ratios[pref.aspect],zoom,stream&&facing==='user',small)
  if(stream){
    const d=small.getContext('2d').getImageData(0,0,small.width,small.height).data
    let sum=0
    for(let p=0;p<d.length;p+=400)sum+=d[p+1]
    bright=.65*bright+.35*sum/(255*Math.ceil(d.length/400))
  }else bright=demo===sample?.39:.68
  meter()
  film(small,pref.stock,pref,exposure(),el('preview'))
  if(stream)loopTimer=setTimeout(preview,50)
}
let resumeCamera=false,camRequest=0
function stopLive(){
  camRequest++;if(stream)stream.getTracks().forEach(t=>t.stop())
  stream=null;feed.srcObject=null;labels()
}
async function live(){
  stopLive();const request=camRequest
  if(!navigator.mediaDevices?.getUserMedia){camHelp();return}
  el('live').textContent='Opening camera…'
  try{
    const s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:3840},height:{ideal:2160}}})
    if(request!==camRequest){s.getTracks().forEach(t=>t.stop());return}
    stream=s;feed.srcObject=s;await feed.play()
    if(request!==camRequest)return
    facing=s.getVideoTracks()[0].getSettings().facingMode||facing
    resumeCamera=true;labels();preview()
  }catch(e){
    if(request===camRequest){stopLive();resumeCamera=false;camHelp();preview()}
  }finally{el('live').innerHTML=icon('camera')+'Use camera'}
}
function camHelp(){popup('Camera unavailable','<p>Allow camera access in your browser and open Lumafilm on HTTPS or localhost. You can also import photos or shoot the demo scene.</p>'+btn('import',icon('import')+'Import photos','action primary')+btn('close','Use demo'))}
function camera(){
  dev=false;el('develop').hidden=true;finder.hidden=false
  show('camera');labels();updateQueue()
  if(resumeCamera&&!stream)live()
}
function makeTexture(){
  const c=canvas(180,180),g=c.getContext('2d'),d=g.createImageData(180,180)
  for(let i=0;i<d.data.length;i+=4){d.data[i]=d.data[i+1]=d.data[i+2]=Math.random()*255;d.data[i+3]=255}
  g.putImageData(d,0,0);document.documentElement.style.setProperty('--texture','url('+c.toDataURL()+')')
}
function openDB(){
  return new Promise((ok,no)=>{
    const r=indexedDB.open('Lumafilm',1)
    r.onupgradeneeded=()=>{r.result.createObjectStore('frames',{keyPath:'id'});r.result.createObjectStore('originals')}
    r.onerror=no;r.onsuccess=()=>{db=r.result;ok()}
  })
}
function readDB(store,id){
  return new Promise((ok,no)=>{
    const s=db.transaction(store).objectStore(store),r=id?s.get(id):s.getAll()
    r.onsuccess=()=>ok(r.result);r.onerror=no
  })
}
const volatile=new Map()
let storageWarning=false
function persist(item,original,remove=false){
  if(remove)volatile.delete(item.id)
  const fail=()=>{if(original&&!remove)volatile.set(item.id,original);if(!storageWarning){toast('Storage unavailable. Export new photos before closing.',6000);storageWarning=true}}
  if(!db){fail();return}
  try{
    const tx=db.transaction(['frames','originals'],'readwrite'),s=tx.objectStore('frames'),o=tx.objectStore('originals')
    tx.onabort=fail
    if(remove){s.delete(item.id);o.delete(item.id)}
    else{s.put(item);if(original)o.put(original,item.id)}
  }catch{fail()}
}
async function original(item){
  const b=volatile.get(item.id)||await readDB('originals',item.id)
  if(!b)throw Error('Missing original')
  return decode(b)
}
const scanValues=()=>Object.fromEntries(Object.keys(baseScan).map(k=>[k,pref[k]]))
const maxSize=()=>pref.quality==='Maximum'?4096:2160
async function add(c,kind,developed=false,sourceFile=null){
  const shot=kind==='Camera'||kind==='Demo',date=Date.now()
  const item={id:date+'-'+Math.random().toString(36).slice(2),date,kind,scan:scanValues(),stock:pref.stock,ev:shot?exposure():0,
    iso:shot?el('iso').textContent:null,speed:shot?el('speed').textContent:null,w:c.width,h:c.height,progress:developed?1:0,paused:false}
  const thumb=film(fitted(c,670),item.stock,item.scan,item.ev)
  item.thumb=thumb.toDataURL('image/jpeg',.92)
  const b=sourceFile||await blob(c,'image/jpeg',.99)
  items.unshift(item);persist(item,b);roll();updateQueue()
}
function roll(){
  const img=$('#roll img')
  img.hidden=!items.length;$('#roll i').hidden=!!items.length
  if(items.length)img.src=items[0].thumb
}
async function capture(){
  if(dev){camera();return}
  if(busy||!sample.naturalWidth||stream&&!feed.videoWidth)return
  busy=true;buzz(30)
  try{
    const c=fitted(stream?feed:demo,maxSize(),ratios[pref.aspect],zoom,stream&&facing==='user')
    finder.animate([{opacity:.14},{opacity:1}],{duration:320})
    await add(c,stream?'Camera':'Demo')
  }finally{busy=false}
}
el('files').onchange=async e=>{
  const files=Array.from(e.target.files);e.target.value=''
  if(!files.length)return
  let n=0
  for(const f of files){
    try{
      const i=await decode(f),c=fitted(i,maxSize())
      const keep=/^image\/(png|jpeg|webp)$/.test(f.type)&&c.width===i.naturalWidth&&c.height===i.naturalHeight
      await add(c,'Import',false,keep?f:null);n++
    }catch{}
  }
  gallery();toast(n===files.length?n+' added to the light table':n+' of '+files.length+' imported. Try JPEG or PNG.')
}

const pending=()=>items.filter(i=>i.progress<1)
const active=()=>pending().reverse().find(i=>!i.paused)
const pct=i=>Math.floor(i.progress*100)+'%'
const stage=i=>i.paused?'Paused · saved':i.progress===1?'Developed':i.progress<.1?'Return light through the base':i.progress<.82?'Develop silver & form dye':'Fix & scan the frame'
const duration=()=>pref.fast?1250:42000
let lastTick=Date.now(),lastSave=0,showing
async function developed(i){
  if(pref.notify&&typeof Notification!=='undefined'&&Notification.permission==='granted'){
    try{new Notification('Lumafilm',{body:stocks[i.stock]+' is ready on the light table.'})}catch{}
  }
  if(pref.save)try{await exportItem(i)}catch{toast('Open the frame to export it manually.')}
}
function tick(){
  const now=Date.now(),dt=now-lastTick;lastTick=now
  const i=active()
  if(!i||document.hidden)return
  i.progress=Math.min(1,i.progress+Math.min(dt,500)/duration())
  if(now-lastSave>1000||i.progress===1){persist(i);lastSave=now}
  if(i.progress===1){
    buzz(20);developed(i)
    if(screen==='gallery')refreshGrid()
    if(screen==='frame'&&current===i)frame(i)
    if(!dev)toast('Frame developed')
  }
  updateQueue()
}
function updateQueue(){
  const jobs=pending(),a=active(),i=a||jobs[0],wait=jobs.filter(j=>!j.paused&&j!==a).length
  el('progress').hidden=!i
  el('live').style.bottom=i?'15%':'6%'
  if(i){
    el('p-text').textContent=pct(i)+' '+stage(i)
    el('p-wait').textContent=wait+' waiting'
    $('#progress b').style.width=pct(i)
  }
  if(dev&&items.length){
    const j=i||showing||items[0]
    if(showing!==j){
      showing=j
      all('#bath img').forEach(img=>img.src=j.thumb)
    }
    el('todo').textContent=String(jobs.length).padStart(2,'0')
    el('wait').textContent=String(wait).padStart(2,'0')
    el('estimate').textContent=!i?'DEVELOPED':!a?'PAUSED':'≈ '+Math.ceil(jobs.reduce((s,k)=>s+(k.paused?0:1-k.progress),0)*duration()/1000)+' SEC'
    el('paused').textContent=jobs.filter(k=>k.paused).length+' PAUSED  ·  0 NEED ATTENTION'
    el('phase').textContent=stage(j).toUpperCase();el('done').textContent=pct(j)
    $('#bath b').style.width=pct(j)
    const p=(j.progress-.21)*205
    $('#bath .negative').style.maskImage='linear-gradient(145deg,transparent '+(p-27)+'%,black '+(p+18)+'%)'
  }
  if(screen==='gallery'){
    el('queue').hidden=!i
    if(i){
      el('qcount').textContent=a?jobs.length+(jobs.length===1?' photo':' photos')+' to develop':'Photos paused · progress saved'
      el('run').innerHTML=icon(a?'pause':'play')+(a?'Pause queue':'Start queue')
      all('.status span').forEach(s=>{
        const j=jobs.find(k=>k.id===s.dataset.id)
        if(j)s.textContent=j===a||j.paused?pct(j)+' · '+stage(j):'Waiting'
      })
    }
  }
  if(el('frameProgress')&&current)el('frameProgress').textContent=pct(current)+' · '+stage(current)
}
function development(){
  if(!pending().length){gallery();return}
  show('camera');dev=true;showing=null;stopLive()
  finder.hidden=true;el('develop').hidden=false
  el('develop').innerHTML=`<div class="between">DEVELOPMENT <span style="color:#df3d20">●</span></div>
    <div class="counts"><div>TO DEVELOP<div class="lcd" id="todo"></div></div><div>WAITING<div class="lcd" id="wait"></div></div></div>
    <div>EST. QUEUE TIME<div class="lcd" id="estimate"></div></div>
    <div id="paused"></div><strong>CAMERA OFF<br>TAP ANY PANEL TO RETURN</strong>
    <div id="bath"><img alt=""><img class="negative" alt=""><div class="meterbar"><div class="between"><span id="phase"></span><span id="done"></span></div><div class="track"><b></b></div></div></div>`
  el('develop').onclick=camera;updateQueue()
}
function gallery(restore=false){
  dev=false;editing=false;picked.clear()
  if(!restore)savedScroll=0
  const left='<div class="pill group">'+btn('camera',icon('close'),'','Camera')+btn('help',icon('info'),'','About the light table')+'</div>'
  const right='<div class="pill group">'+btn('import',icon('import'),'','Import photos')+'<button data-act="edit" id="edit">Edit</button></div>'
  show('gallery',nav('Light table',left,right)+`<div id="queue"><div class="between"><div><div class="label">Development</div><div class="muted" id="qcount"></div></div><button class="pill" id="run" data-act="run"></button></div>
    <button class="action" id="fast" data-act="fast"></button></div>
    <div id="grid" class="scroll"></div><div class="center" id="deleteBar" hidden style="padding:10px 18px calc(12px + var(--foot))">${btn('selectAll','Select all')}${btn('remove','Delete','action danger')}</div>`)
  refreshGrid();el('grid').scrollTop=savedScroll
}
function refreshGrid(){
  el('fast').innerHTML=icon(pref.fast?'check':'bolt')+(pref.fast?'Fast develop mode · On':'Fast develop mode')
  el('edit').textContent=editing?'Done':'Edit';el('deleteBar').hidden=!editing
  el('grid').innerHTML=items.map(i=>`<div class="cell">
    <button class="tile ${picked.has(i)?'selected':''}" style="--ar:${i.w/i.h}" data-act="open:${i.id}" aria-label="Open ${stocks[i.stock]} frame"><img loading="lazy" src="${i.thumb}" alt=""></button>
    <div class="caption">${stocks[i.stock]}</div>
    ${i.progress<1?`<div class="status"><span data-id="${i.id}"></span>${round('pause:'+i.id,i.paused?'play':'pause',i.paused?'Resume frame':'Pause frame')}</div>`:''}
  </div>`).join('')||'<div style="grid-column:1/-1;text-align:center;padding-top:25%"><p>Your light table is empty</p>'+btn('import','Import photos','action primary')+'</div>'
  updateQueue()
}
function renderFrame(i,image,max=4096){return film(fitted(image,max),i.stock,i.scan,i.ev)}
async function frame(i){
  if(screen==='gallery')savedScroll=el('grid').scrollTop
  current=i;full=null
  const ready=i.progress===1
  show('frame',nav('Frame',round('back','back','Light table'),round('info','info','Frame information'))+
    `<div class="scroll"><div id="frameImage" style="--ar:${i.w/i.h}"><img src="${i.thumb}" alt="Film scan"></div>
    <div class="caption">${stocks[i.stock]}</div><div class="muted">${new Date(i.date).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})} · ${i.kind}</div>`+
    (ready?'<div class="center">'+btn('scan',icon('scan')+'Exposure & scan')+btn('scope',icon('scope')+'Grain microscope')+'</div>'+btn('export',icon('export')+'Export','action primary'):
    '<p id="frameProgress"></p>'+btn('finish','Develop now','action primary')+btn('development','Watch development'))+
    (ready&&navigator.canShare?btn('share',icon('export')+'Share photo'):'')+btn('remove','Delete frame','action danger')+'</div>')
  updateQueue()
  const id=renderId
  const image=await original(i)
  if(id!==renderId)return
  full=renderFrame(i,image)
  el('frameImage').replaceChildren(full)
  zoomFrame(el('frameImage'),full)
}
async function exportItem(i,share=false){
  const c=current===i&&full?full:renderFrame(i,await original(i))
  const type=pref.format
  const b=type==='TIFF'?tiff(c):await blob(c,'image/'+type.toLowerCase(),.98)
  const name='Lumafilm-'+stocks[i.stock].replaceAll(' ','-')+'-'+i.date+'.'+(type==='JPEG'?'jpg':type.toLowerCase())
  if(share){
    const payload={files:[new File([b],name,{type:b.type})]}
    if(!navigator.canShare?.(payload))return toast('Use Export to download this format.')
    try{await navigator.share(payload)}catch(e){if(e.name!=='AbortError')toast('Use Export to download the file.')}
    return
  }
  const a=document.createElement('a')
  a.href=URL.createObjectURL(b);a.download=name
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000)
}
function renderScan(){
  if(screen!=='scan'||!editSrc)return
  $('.scanView button').textContent='Original'
  film(editSrc,draftStock,draft,current.ev,el('scanCanvas'))
}
const stockRow=(id,index)=>row('stock','Film stock','<span class="filmRow"><span id="'+id+'">'+stocks[index]+'</span>'+icon('next')+'</span>')
async function scan(){
  draft={...current.scan};draftStock=current.stock;editSrc=null
  show('scan',nav('Exposure & scan',btn('cancel','Cancel','pill'),btn('saveScan','Save','pill'))+
    '<div class="scanView"><canvas id="scanCanvas"></canvas>'+btn('compare','Original','choice')+'</div>'+
    '<div class="scroll"><div class="box">'+stockRow('rescanName',draftStock)+'</div><div class="box" id="scanTools">'+scanTools(draft)+'</div>'+btn('copyScan','Save as a new frame','action primary')+'<div style="height:8px"></div>'+btn('reset','Reset to film defaults')+'</div>')
  const id=renderId,img=await original(current)
  if(id!==renderId)return
  editSrc=fitted(img,860);renderScan()
}
function settings(){
  show('settings',nav('Settings','',btn('camera','Done','pill'))+`<div class="scroll">
  <div class="box">${setting('format','Developed output',['JPEG','TIFF','PNG'])}</div>
  <p class="note">PNG and TIFF keep the scan lossless. TIFF uses more storage.</p>
  <h3>Film</h3><div class="box">${stockRow('settingsName',pref.stock)}${setting('quality','Capture resolution',['Standard','Maximum'])}</div>
  <p class="note">Standard keeps up to 2160 pixels on the long edge. Maximum keeps up to 4096, depending on the source.</p>
  <div class="box">${toggle('manual','Manual exposure')}${row('manual','ISO & shutter speed')}</div>
  <p class="note">Manual settings simulate exposure on the scan. The device controls physical shutter speed and focus.</p>
  <h3>Default scan settings</h3><div class="box" id="scanTools">${scanTools(pref)}</div>
  <p class="note">Glow adds soft bloom and warm edges around bright light. Your defaults apply to new frames.</p>
  <h3>Camera</h3><div class="box">${toggle('save','Download after development')}${toggle('haptic','Mechanical haptics')}${row('details','Camera details')}${stream?row('demo','Switch to demo'):''}</div>
  <h3>Development</h3><div class="box">${toggle('fast','Fast develop mode')}${toggle('notify','Notify when developed')}${row('stats','Development stats')}</div>
  <p class="note">Keep the app open to develop. Progress is saved when you leave. Notifications and vibration depend on your browser.</p>
  <h3>About Lumafilm</h3><div class="box">${row('privacy','Your photos & permissions')}${row('help','Using the light table')}<div class="row">Version <span>2.0</span></div></div>
  <p class="note">A digital simulation of film, developed on your device. No account, subscriptions or tracking.</p></div>`)
}
function manual(){
  popup('Manual exposure',toggle('manual','Manual exposure')+setting('iso','ISO',isos)+setting('speed','Shutter speed',speeds).replace(/>(\d+)<\/option>/g,'>1/$1 s</option>')+'<p>Simulates exposure without changing the camera hardware.</p>')
}
function handlePref(input){
  let key=input.dataset.pref
  if(!key)return
  const obj=screen==='scan'?draft:pref
  const val=input.type==='checkbox'?input.checked:typeof obj[key]==='number'?Number(input.value):input.value
  if(key==='ev')ev=Number(val);else obj[key]=val
  if(input.type==='range'){
    input.style.setProperty('--p',100*(val-input.min)/(input.max-input.min)+'%')
    input.parentElement.querySelector('output').textContent=value(key,Number(val))
  }
  if(screen==='scan'){renderScan();return}
  if(key==='iso'||key==='speed'){pref.manual=true;manual()}
  if(key==='notify'&&val){
    const denied=()=>{pref.notify=false;input.checked=false;savePrefs();toast('Notifications are unavailable in this browser.')}
    if(!('Notification'in window))denied()
    else Notification.requestPermission().then(p=>{if(p!=='granted')denied()}).catch(denied)
  }
  savePrefs();labels();preview()
}
document.addEventListener('input',e=>handlePref(e.target))
function back(){
  if(!el('shade').hidden)return closePopup()
  if(screen==='scan'||screen==='scope')frame(current)
  else if(screen==='frame')gallery(true)
  else if(screen!=='camera'||dev)camera()
}

async function act(action,b){
  const [a,id]=action.split(':'),item=items.find(j=>j.id===id)
  if(a!=='capture')buzz()
  if(browsing)return libraryAction(a,id)
  if(dev&&['flip','zoom','flash','manual','meter','settings','stock'].includes(a))camera()
  switch(a){
    case 'settings':settings();break
    case 'stock':libraryOpen();break
    case 'scene':
      if(!stream){const next=demo===sample?el('day'):sample;await next.decode();demo=next;preview()}
      break
    case 'meter':popup('Exposure',range('ev','Exposure compensation',-3,3,.1,{ev})+btn('zero','Reset exposure'));break
    case 'zero':ev=0;closePopup();labels();preview();break
    case 'manual':manual();break
    case 'ratio':pref.aspect=(pref.aspect+1)%ratios.length;savePrefs();layout();labels();preview();break
    case 'zoom':zoom=zoom===1?1.5:zoom===1.5?2:zoom===2?3:1;labels();preview();break
    case 'flash':flash=(flash+1)%3;labels();preview();toast('Simulated flash · '+['Off','On','Auto'][flash],1300);break
    case 'live':await live();break
    case 'flip':facing=facing==='environment'?'user':'environment';await live();break
    case 'demo':stopLive();resumeCamera=false;camera();break
    case 'camera':camera();break
    case 'gallery':gallery();break
    case 'capture':await capture();break
    case 'development':development();break
    case 'close':closePopup();break
    case 'back':gallery(true);break
    case 'import':closePopup();el('files').click();break
    case 'edit':editing=!editing;picked.clear();refreshGrid();break
    case 'selectAll':picked=picked.size===items.length?new Set():new Set(items);refreshGrid();break
    case 'open':
      if(editing){if(picked.has(item))picked.delete(item);else picked.add(item);refreshGrid()}
      else await frame(item)
      break
    case 'remove':
      if(screen==='frame')picked=new Set([current])
      if(!picked.size)return toast('Select frames to delete.')
      popup('Delete '+picked.size+(picked.size===1?' frame?':' frames?'),'<p>The local originals and scans will be removed. Exported files will stay on your device.</p>'+btn('confirm','Delete permanently','action danger')+btn('close','Cancel'));break
    case 'confirm':
      for(const j of picked)persist(j,null,true)
      items=items.filter(j=>!picked.has(j));picked.clear();current=null;full=null;roll();closePopup();gallery(true);break
    case 'pause':item.paused=!item.paused;persist(item);refreshGrid();break
    case 'run':{const paused=!!active();pending().forEach(j=>{j.paused=paused;persist(j)});refreshGrid();break}
    case 'fast':pref.fast=!pref.fast;savePrefs();refreshGrid();break
    case 'finish':current.progress=1;current.paused=false;persist(current);developed(current);await frame(current);break
    case 'scan':await scan();break
    case 'cancel':await frame(current);break
    case 'copyScan':case 'saveScan':{
      if(!editSrc||busy)return
      busy=true
      try{
        const from=current,copy=a==='copyScan',view=renderId
        const originalBlob=copy?(volatile.get(from.id)||await readDB('originals',from.id)):null
        if(view!==renderId)return
        if(copy&&!originalBlob)throw Error('Missing original')
        const date=Date.now()
        const target=copy?{...from,date,id:date+'-'+Math.random().toString(36).slice(2),kind:'Rescan'}:from
        target.stock=draftStock;target.scan={...draft}
        target.thumb=film(fitted(editSrc,670),target.stock,draft,target.ev).toDataURL('image/jpeg',.92)
        if(copy)items.unshift(target)
        persist(target,originalBlob);roll();await frame(target)
      }finally{busy=false}
      break}
    case 'reset':draft={...baseScan};el('scanTools').innerHTML=scanTools(draft);renderScan();break
    case 'compare':
      if(!editSrc)return
      if(b.textContent==='Original'){el('scanCanvas').getContext('2d').drawImage(editSrc,0,0);b.textContent='Scan'}
      else{renderScan();b.textContent='Original'}break
    case 'lift':{
      const obj=screen==='scan'?draft:pref
      Object.assign(obj,{exposure:-Number(id),lift:Number(id),match:false});el('scanTools').innerHTML=scanTools(obj)
      savePrefs();renderScan();break}
    case 'export':
      b.disabled=true
      try{await exportItem(current);toast(pref.format+' export ready')}finally{b.disabled=false}break
    case 'share':await exportItem(current,true);break
    case 'scope':if(full)scope();else toast('Preparing scan…');break
    case 'scopeDone':await frame(current);break
    case 'scopeMode':case 'scopeSettings':case 'zoomIn':case 'zoomOut':case 'fullFrame':case 'orbit':case 'got':scopeControl(a,id);break
    case 'info':popup('Frame information',`<p>${stocks[current.stock]} · ${current.kind}<br>${current.w} × ${current.h} px<br>${current.iso?'ISO '+current.iso+' · '+current.speed+'<br>':''}Exposure ${signed(current.ev+current.scan.exposure,2)} stops<br>Scan lift ${signed(current.scan.lift,2)} stops<br>Glow ${current.scan.glow}% · Grain ${current.scan.grain}%</p>`);break
    case 'stats':popup('Development stats','<p>'+items.length+' frames on the light table<br>'+pending().length+' left to develop<br>'+pending().filter(j=>j.paused).length+' paused<br>'+(items.length-pending().length)+' developed</p>');break
    case 'privacy':popup('Your photos','<p>Camera access starts when you choose Use camera or switch lenses. Photos stay in this browser’s local storage. Clearing site data removes the light table. Export photos to keep a separate copy.</p>');break
    case 'details':popup('Camera details','<p>'+(stream?feed.videoWidth+' × '+feed.videoHeight+' px · '+(facing==='user'?'Front':'Rear'):'Demo scene · 1024 × 1536 px')+'<br>Digital zoom · '+zoom+'×<br>Aspect ratio · '+ratioLabels[pref.aspect]+'</p><p>ISO, meter, shutter and flash are simulated. Use Import to develop an existing photo at its original aspect ratio.</p>');break
    case 'help':popup('Light table','<p>Take a photo or import one. Tap its progress bar on the camera to watch the negative turn into a scan.</p><p>Pause individual frames or the entire queue here. Fast develop mode speeds up all active frames. Open a frame to develop it instantly, adjust its glow, explore the grain and export it.</p>');break
  }
}
document.addEventListener('click',e=>{
  if(e.target===el('shade'))return closePopup()
  const b=e.target.closest('[data-act]')
  if(b)act(b.dataset.act,b).catch(err=>{console.error(err);toast('Could not complete that action. Please try again.')})
})
finder.addEventListener('pointerdown',e=>{
  if(e.target.closest('button'))return
  const rect=finder.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top,f=el('focus')
  f.hidden=true;void f.offsetWidth;f.hidden=false;f.style.left=x+'px';f.style.top=y+'px'
  const track=stream?.getVideoTracks()[0]
  if(track&&track.getCapabilities?.().pointsOfInterest){
    track.applyConstraints({advanced:[{pointsOfInterest:[{x:x/rect.width,y:y/rect.height}]}]}).catch(()=>{})
  }
})
document.addEventListener('keydown',e=>{
  if(browsing){
    if(e.key==='Escape')libraryClose(false)
    else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();stepStock(e.key==='ArrowRight'?1:-1)}
    return
  }
  if(e.key==='Escape')back()
  if(e.code==='Space'&&screen==='camera'&&el('shade').hidden&&e.target===document.body){e.preventDefault();capture()}
})
document.addEventListener('visibilitychange',()=>{
  lastTick=Date.now()
  if(document.hidden){if(active())persist(active());if(stream)stopLive()}
  else if(screen==='camera'&&!dev){if(resumeCamera)live();else preview()}
})
window.addEventListener('pagehide',()=>{if(active())persist(active());stopLive()})
async function init(){
  makeTexture();meterFace();all('[data-icon]').forEach(n=>n.innerHTML=icon(n.dataset.icon));labels();layout()
  await sample.decode();preview()
  try{await openDB();items=(await readDB('frames')).sort((a,b)=>b.date-a.date)}catch{toast('Temporary session. Export your photos before leaving.',5000)}
  if(!items.length&&!pref.started){
    await add(fitted(sample,1600),'Sample',true);pref.started=true;savePrefs()
  }
  roll();updateQueue();lastTick=Date.now();setInterval(tick,120)
  if('serviceWorker'in navigator&&location.protocol!=='file:')navigator.serviceWorker.register('./sw.js').catch(()=>{})
}
