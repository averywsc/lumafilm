// Browse on a frozen frame so every emulsion sees exactly the same light.
Object.assign(paths,{
  heart:'M12 21 4 13C-3 6 6-1 12 6 18-1 27 6 20 13Z',
  squares:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  single:'M4 3h16v18H4z',
  split:'M4 4h16v16H4z M12 2v20 M16 8v8',
  shuffle:'M3 9a9 9 0 0 1 16-3l2 3m0-6v6h-6m6 6A9 9 0 0 1 5 18l-2-3m0 6v-6h6'
})
const catalog=el('library')
const groups=['All','Favourites','Night','Daylight','Portrait','B&W','Special']
let browsing=null
const two=n=>String(n).padStart(2,'0')
function libraryOpen(){
  const editingFrame=screen==='scan'
  const input=editingFrame?editSrc:small
  if(!input)return toast('Preparing preview…')
  clearTimeout(loopTimer)
  const index=editingFrame?draftStock:pref.stock
  browsing={index,input:fitted(input,870),params:editingFrame?draft:pref,ev:editingFrame?current.ev:exposure(),category:'All',grid:false,cache:new Map(),focus:document.activeElement}
  const top=nav('Film stocks',round('libCancel','close','Cancel film choice'),round('libGrid','squares','Show contact sheet'))
  catalog.innerHTML=top+`
    <div id="filters">${groups.map((name,i)=>btn('libGroup:'+i,i===1?icon('heart'):name,'filter',name)).join('')}</div>
    <div id="stockView">
      <canvas id="stockImage"></canvas>
      <div id="splitMask" hidden><canvas id="before"></canvas></div>
      <button class="round" data-act="libStep:-1" aria-label="Previous film">${icon('back')}</button>
      <button class="round" data-act="libStep:1" aria-label="Next film">${icon('next')}</button>
      <button data-act="libSplit" aria-label="Compare with original" aria-pressed="false">${icon('split')} Compare</button>
    </div>
    <div id="stockMeta" class="between">
      <div aria-live="polite"><div id="stockCode"></div><h2 id="stockName"></h2><div id="stockNote"></div></div>
      ${round('libStar','heart','Favourite film')}
    </div>
    <div id="strip"></div>
    <div class="shelfFoot">${btn('libUse',editingFrame?'Apply to frame':'Load film','action primary')}</div>`
  const old=el('before')
  old.width=input.width;old.height=input.height
  old.getContext('2d').drawImage(input,0,0)
  catalog.hidden=false
  el('camera').inert=page.inert=true
  let start=null
  const surface=el('stockView')
  surface.onpointerdown=e=>{
    if(e.target.closest('button'))return
    surface.setPointerCapture(e.pointerId)
    start=e.clientX
    if(!el('splitMask').hidden)splitAt(e.clientX)
  }
  surface.onpointermove=e=>{if(start!==null&&!el('splitMask').hidden)splitAt(e.clientX)}
  surface.onpointerup=e=>{
    if(start!==null&&el('splitMask').hidden&&Math.abs(e.clientX-start)>28)stepStock(e.clientX<start?1:-1)
    start=null
  }
  surface.onpointercancel=()=>{start=null}
  el('strip').addEventListener('wheel',e=>{
    if(browsing.grid||Math.abs(e.deltaX)>Math.abs(e.deltaY))return
    el('strip').scrollLeft+=e.deltaY;e.preventDefault()
  },{passive:false})
  catalog.querySelector('button').focus({preventScroll:true})
  fillShelf()
}
function splitAt(x){
  const rect=el('stockView').getBoundingClientRect()
  el('stockView').style.setProperty('--cut',clamp(100*(x-rect.left)/rect.width,2,98)+'%')
}
function libraryClose(apply){
  const {index,focus}=browsing
  browsing=null
  catalog.hidden=true;catalog.innerHTML=''
  el('camera').inert=page.inert=false
  if(apply){
    if(screen==='scan'){
      draftStock=index;el('rescanName').textContent=stocks[index];renderScan()
    }else{
      pref.stock=index;savePrefs();labels()
      if(el('settingsName'))el('settingsName').textContent=stocks[index]
    }
  }
  if(screen==='camera')preview()
  focus?.focus?.({preventScroll:true})
}
function fillShelf(){
  const s=browsing
  const ids=profiles.map((_,i)=>i).filter(i=>s.category==='All'||(s.category==='Favourites'?pref.favourites.includes(i):profiles[i].group===s.category))
  s.ids=ids
  if(!ids.includes(s.index)&&ids.length)s.index=ids[0]
  const empty=!ids.length
  catalog.classList.toggle('contact',s.grid)
  catalog.classList.toggle('empty',empty)
  const gridButton=$('[data-act="libGrid"]')
  gridButton.innerHTML=icon(s.grid?'single':'squares')
  gridButton.setAttribute('aria-label',s.grid?'Show large preview':'Show contact sheet')
  all('#filters button').forEach((b,i)=>b.setAttribute('aria-pressed',groups[i]===s.category))
  const strip=el('strip')
  strip.innerHTML=ids.map(i=>`<button class="stockCard" data-act="setStock:${i}" aria-label="${stocks[i]}">
    <div class="stockPrint"><canvas width="120" height="140"></canvas><span>${two(i+1)}</span>${pref.favourites.includes(i)?icon('heart'):''}</div>
    <span>${stocks[i]}</span></button>`).join('')||
    '<div class="noFaves">'+icon('heart')+'<h2>No favourites yet</h2><p>Tap the heart beside a film to keep it here.</p>'+btn('libGroup:0','Browse all films','action primary')+'</div>'
  if(empty)return
  focusStock()
  const src=fitted(s.input,245)
  const ordered=ids.slice().sort((a,b)=>Math.abs(a-s.index)-Math.abs(b-s.index))
  function paintCards(){
    if(s!==browsing||s.ids!==ids)return
    const begin=performance.now()
    while(ordered.length){
      const i=ordered.shift(),place=$('[data-act="setStock:'+i+'"] canvas')
      if(!s.cache.has(i))s.cache.set(i,film(src,i,s.params,s.ev))
      place.replaceWith(s.cache.get(i))
      if(performance.now()-begin>13)break
    }
    if(ordered.length)requestAnimationFrame(paintCards)
  }
  requestAnimationFrame(paintCards)
}
function focusStock(){
  const s=browsing,i=s.index,p=profiles[i]
  if(!s.ids.length)return
  el('stockName').textContent=p.name
  el('stockCode').textContent=p.group.toUpperCase()+'  /  ISO '+p.iso+'  ·  '+two(s.ids.indexOf(i)+1)+' OF '+two(s.ids.length)
  el('stockNote').textContent=p.note
  const star=$('[data-act="libStar"]')
  star.setAttribute('aria-pressed',pref.favourites.includes(i))
  star.setAttribute('aria-label',pref.favourites.includes(i)?'Remove from favourites':'Add to favourites')
  for(const card of all('.stockCard'))card.setAttribute('aria-pressed',card.dataset.act==='setStock:'+i)
  const chosen=$('.stockCard[aria-pressed="true"]')
  const strip=el('strip')
  if(s.grid){
    if(chosen.offsetTop<strip.scrollTop||chosen.offsetTop+chosen.offsetHeight>strip.scrollTop+strip.clientHeight)
      strip.scrollTop=chosen.offsetTop-5
  }else{
    strip.scrollLeft=chosen.offsetLeft+chosen.offsetWidth/2-strip.clientWidth/2
    film(s.input,i,s.params,s.ev,el('stockImage'))
  }
}
function stepStock(n){
  const s=browsing
  if(!s.ids.length)return
  s.index=s.ids[(s.ids.indexOf(s.index)+n+s.ids.length)%s.ids.length]
  focusStock()
}
function libraryAction(a,id){
  const s=browsing
  if(a==='libCancel'||a==='libUse')return libraryClose(a==='libUse')
  if(a==='libGroup'){s.category=groups[Number(id)];fillShelf()}
  if(a==='libGrid'){s.grid=!s.grid;fillShelf()}
  if(a==='libStep')stepStock(Number(id))
  if(a==='setStock'){
    s.index=Number(id)
    if(s.grid){s.grid=false;fillShelf()}else focusStock()
  }
  if(a==='libStar'){
    const fav=pref.favourites
    pref.favourites=fav.includes(s.index)?fav.filter(i=>i!==s.index):[s.index,...fav]
    savePrefs();fillShelf()
  }
  if(a==='libSplit'){
    el('splitMask').hidden=!el('splitMask').hidden
    el('stockView').style.setProperty('--cut','50%')
    $('[data-act="libSplit"]').setAttribute('aria-pressed',!el('splitMask').hidden)
  }
}
