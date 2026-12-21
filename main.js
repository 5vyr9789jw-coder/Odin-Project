const {Plugin,ItemView,MarkdownRenderer,Component}=require('obsidian')
const TYPE='odin-brain-graph'
module.exports=class Odin extends Plugin{
  onload(){
    this.registerView(TYPE,leaf=>new Brain(leaf))
    const show=async()=>{
      const ws=this.app.workspace, file=ws.getActiveFile()
      let leaf=ws.getLeavesOfType(TYPE)[0]
      if(!leaf){
        leaf=ws.getLeaf('tab')
        await leaf.setViewState({type:TYPE,active:true})
      }
      await ws.revealLeaf(leaf)
      if(file)leaf.view.previous=file
    }
    this.addRibbonIcon('brain','Brain Graph',show)
    this.addCommand({id:'open-odin',name:'Odin Projectを開く',callback:show})
  }
}
class Brain extends ItemView{
  getViewType(){return TYPE}
  getDisplayText(){return 'Brain Graph'}
  getIcon(){return 'brain'}
  async onOpen(){
    this.contentEl.empty()
    this.dispose=graph(this,this.contentEl.createDiv({cls:'odin-graph'}))
  }
  async onClose(){this.dispose?.();this.contentEl.empty()}
}

// Paired folded cortical surfaces with an inferior temporal lobe.
function cortex(i,n,angle,level){
  // Longitudinal stations, each with an arched outer wall and a flat medial face.
  const side=i%2?1:-1
  const x=level??(2*((Math.floor(i/2)+.5)/Math.ceil(n/2))-1)
  const t=angle??Math.PI*((Math.floor(i/2)*.61803398875+.25)%1)
  const {sin,cos,exp,pow,max}=Math
  const arch=pow(max(0,1-x*x),.42)
  const y=-cos(t),lateral=pow(max(0,sin(t)),.86)
  const temporal=exp(-((x+.13)**2)*6)*max(0,y)
  const sylvian=exp(-((y-.22+.39*x+.05*sin(7*x))**2)*100-3.5*x*x)
  const central=exp(-((x+.15*y-.04+.025*sin(9*y))**2)*260)*max(0,.35-y)
  const groove=sin(14*x+3*sin(4*t+x*2))+cos(13*t+2*sin(7*x))+.45*sin(23*x+8*t)
  const r=1-.065*exp(-groove*groove*4)-lateral*(.096*sylvian+.068*central)
  const width=1.012*arch*lateral*(1+.11*y+.035*x+.075*temporal)*r
  const height=.81*arch*y*r-.035*arch*lateral+.11*temporal*arch
  return [1.18*x-.055*arch*temporal,height-.18+.135*x-.155*max(0,y)*arch-.14*max(0,y)*arch*exp(-((x+.62)**2)*28)+.065*arch*exp(-lateral*lateral*85)*max(0,-y),side*(.018+width)]
}
function anatomy(){
  const lines=[]
  for(let side=0;side<2;side++){
    for(let j=0;j<=52;j++){
      let last
      for(let k=0;k<=86;k++){
        const x=-Math.cos(k*Math.PI/86),v=j*Math.PI/52
        const p=cortex(side,2,v+.053*Math.sin(v)*Math.sin(10*x+v*4),x)
        if(last)lines.push([last,p])
        last=p
      }
    }
    for(let j=1;j<30;j++){
      let last
      for(let k=0;k<=45;k++){
        const p=cortex(side,2,k*Math.PI/45,-Math.cos(j*Math.PI/30))
        if(last)lines.push([last,p])
        last=p
      }
    }
  }
  for(let s of [-1,1])for(let j=1;j<18;j++){
    const v=j*Math.PI/18
    let last
    for(let k=0;k<=40;k++){
      const u=k*Math.PI/20
      const p=[.55+.43*Math.sin(v)*Math.cos(u),.55+.265*Math.cos(v)+.054*Math.sin(v)*Math.cos(u)+.055*Math.sin(v)*Math.sin(u),s*(.383+.37*Math.sin(v)*Math.sin(u))]
      if(last)lines.push([last,p])
      last=p
    }
  }
  for(let j=0;j<22;j++){
    const t=j*Math.PI/11
    lines.push([[.14+.14*Math.cos(t),.24,.16*Math.sin(t)],[.26+.085*Math.cos(t),1.01,.09*Math.sin(t)]])
  }
  return lines
}
function graph(view,root){
  const {vault,workspace,metadataCache:cache}=view.app
  const canvas=root.createEl('canvas',{attr:{'aria-label':'脳の立体図。点を押してノートを表示'}})
  const pulse=root.createEl('canvas'),ctx=canvas.getContext('2d'),fx=pulse.getContext('2d')
  const top=root.createDiv({cls:'og-top'}),row=top.createDiv({cls:'og-row'})
  const search=top.createDiv({cls:'og-row'})
  const input=search.createEl('input',{attr:{type:'search',placeholder:'ノートを検索','aria-label':'全文検索'}})
  const stats=top.createDiv({cls:'og-stats'})
  const bottom=root.createDiv({cls:'og-bottom'})
  const help=bottom.createDiv({cls:'og-stats'})
  function hint(){help.setText((prefs.direct?'● で開く':'● でプレビュー')+'　ドラッグで回転　2本指で移動・拡大')}
  const bar=bottom.createDiv({cls:'og-row'})
  const sheet=root.createDiv({cls:'og-sheet'})
  sheet.hidden=true
  const prefs={brightness:100,direct:false,fields:false,heading:'#ffda57',ink:'#fff5d9'}
  const key='odin.graph.v4'
  try{Object.assign(prefs,view.app.loadLocalStorage(key)||{})}catch{}
  function save(){try{view.app.saveLocalStorage(key,prefs)}catch{}}
  let renderer
  function release(){if(renderer){renderer.unload();renderer=null}}
  const palette=['#ffdb47','#7cddff','#ff9564','#b9f58b','#c59aff','#ff90c0','#4df1cc']
  function field(f){
    const data=cache.getFileCache?.(f)?.frontmatter||{}
    const group=data['分野']||data.field||data.category||(Array.isArray(data.tags)?data.tags[0]:data.tags)||f.path.split('/').slice(0,-1)[0]
    return String(Array.isArray(group)?group[0]:group||'未分類')
  }
  function tint(name){
    if(!prefs.fields||name==='未分類')return palette[0]
    let h=0
    for(const c of name)h=(Math.imul(h,31)+c.codePointAt(0))>>>0
    return palette[1+h%6]
  }
  function appearance(){
    root.style.setProperty('--og-heading',prefs.heading)
    root.style.setProperty('--og-ink',prefs.ink)
    for(const layer of [canvas,pulse])layer.style.filter='brightness('+prefs.brightness+'%)'
  }
  appearance();hint()
  const mesh=anatomy(), fingers=new Map()
  let nodes=[],edges=[],rank=[],chosen=null,yaw=Math.PI/2,pitch=-.07,zoom=1,dx=0,dy=0
  let playing=!matchMedia('(prefers-reduced-motion: reduce)').matches,labels=true
  let disposed=false,seq=0,raf=0,timer,dirty=true,last=0,paths=[],tap,preview=null
  function button(el,text,fn){
    const b=el.createEl('button',{text});b.onclick=fn;return b
  }
  function invalidate(){
    dirty=true
    if(!raf&&!disposed)raf=requestAnimationFrame(frame)
  }
  function refresh(){
    const files=vault.getMarkdownFiles().slice().sort((a,b)=>a.path.localeCompare(b.path))
    nodes=files.map((f,i)=>({f,group:field(f),p:cortex(i,files.length),links:new Set()}))
    const lookup=new Map(nodes.map(n=>[n.f.path,n]))
    edges=[]
    for(const a of nodes)for(const path of Object.keys(cache.resolvedLinks[a.f.path]||{})){
      const b=lookup.get(path)
      if(!b||b===a)continue
      a.links.add(b);b.links.add(a)
      edges.push([a,b])
    }
    rank=nodes.slice().sort((a,b)=>b.links.size-a.links.size)
    chosen=lookup.get(chosen?.f.path)
    stats.setText(nodes.length+' ノート　·　'+edges.length+' リンク')
    invalidate()
  }
  refresh()
  const update=()=>{clearTimeout(timer);timer=setTimeout(refresh,350)}
  const refs=[[cache,'resolved'],[vault,'create'],[vault,'delete'],[vault,'rename']].map(([obj,key])=>[obj,obj.on(key,update)])
  const trail=[]
  let flight=null
  function clearRoute(){flight=null;trail.length=0}
  function snapshot(n){
    return {file:n.f,scroll:sheet.scrollTop,dx,dy,yaw,pitch,zoom}
  }
  function back(){
    const state=trail.pop()
    if(!state)return close()
    const n=nodes.find(item=>item.f===state.file)
    if(!n)return back()
    flight=null
    ;({dx,dy,yaw,pitch,zoom}=state)
    return show(n,false,state)
  }
  function related(n){
    flight=null
    trail.push(snapshot(n))
    panel('関連ノート',true,true)
    list([...n.links],true)
  }
  function close(){
    clearRoute()
    release();seq++;chosen=null;preview=null;sheet.hidden=true;sheet.empty();invalidate()
  }
  function panel(title,keep=false,listing=false){
    if(!keep)clearRoute()
    release();const token=++seq
    sheet.empty();sheet.hidden=false;sheet.scrollTop=0
    const header=sheet.createDiv({cls:'og-row'})
    if(trail.length)button(header,'戻る',back)
    header.createEl('strong',{text:title})
    if(!listing)button(header,'閉じる',close)
    return token
  }
  function list(items,linked=false){
    for(const n of items.slice(0,100))button(sheet,n.f.path,()=>show(n,true,null,linked))
  }
  async function show(n,focus=false,state=null,linked=false){
    if(!linked&&!state)clearRoute()
    if(prefs.direct&&!state&&!linked){close();await workspace.getLeaf('tab').openFile(n.f);return}
    chosen=n;preview=n.f
    const id=panel(n.f.basename,true)
    if(focus)flight={x:dx,y:dy,start:null}
    const group=sheet.createDiv({text:'● '+n.group})
    group.style.color=tint(n.group)
    const actions=sheet.createDiv({cls:'og-row'})
    button(actions,'ノートを開く',()=>workspace.getLeaf('tab').openFile(n.f))
    button(actions,'関連 '+n.links.size,()=>related(n))
    const body=sheet.createDiv({cls:'og-body markdown-rendered',text:'読み込み中…'})
    invalidate()
    try{
      const text=await vault.cachedRead(n.f)
      if(seq!==id)return
      body.empty()
      renderer=new Component()
      renderer.load()
      await MarkdownRenderer.render(view.app,text||'本文は空です',body,n.f.path,renderer)
      if(seq===id&&state)sheet.scrollTop=state.scroll
    }catch{if(seq===id)body.setText('ノートを読み込めませんでした')}
  }
  const norm=s=>s.normalize('NFKC').toLowerCase()
  async function find(){
    const words=norm(input.value).split(/\s+/).filter(Boolean)
    input.blur()
    const id=panel(words.length?'全文検索':'ノート一覧')
    if(!words.length){list(rank);return}
    const status=sheet.createDiv({text:'検索中…'}),hits=[]
    for(const n of nodes){
      if(id!==seq)return
      const title=norm(n.f.path)
      let body=''
      try{body=norm(await vault.cachedRead(n.f))}catch{continue}
      if(words.every(w=>title.includes(w)||body.includes(w)))hits.push({n,score:words.filter(w=>title.includes(w)).length})
    }
    if(id!==seq)return
    status.setText(hits.length+' 件（最大100件表示）')
    list(hits.sort((a,b)=>b.score-a.score).map(h=>h.n))
  }
  button(search,'検索',find)
  input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)find()}
  button(row,'設定',()=>{
    panel('表示と操作')
    function setting(title,key,type){
      const wrap=sheet.createEl('label',{cls:'og-row'})
      wrap.createEl('span',{text:title})
      const control=wrap.createEl('input',{attr:{type}})
      if(type==='checkbox')control.checked=prefs[key]
      else control.value=prefs[key]
      control.oninput=()=>{
        prefs[key]=type==='checkbox'?control.checked:control.value
        appearance();save();invalidate()
        if(key==='direct')hint()
      }
    }
    setting('タップですぐノートを開く','direct','checkbox')
    setting('分野ごとに色分け','fields','checkbox')
    setting('見出しの色','heading','color')
    setting('本文の色','ink','color')
    button(sheet,'関連ノート',()=>{
      const n=nodes.find(n=>n.f===(preview||view.previous))
      if(n&&preview){sheet.scrollTop=0;related(n)}
      else if(n){panel('関連ノート');list([...n.links],true)}
      else panel('先に点を選んでください')
    })
    button(sheet,'未解決リンクを検査',()=>{
      panel('未解決リンク')
      const status=sheet.createDiv();let count=0,i=0
      for(const [path,links] of Object.entries(cache.unresolvedLinks))for(const [link,k] of Object.entries(links)){
        count+=k;if(i++<100)sheet.createEl('p',{text:path+' → '+link+' × '+k})
      }
      status.setText(count+' 件（最大100項目表示）')
    })
  })
  row.createEl('span',{text:'明るさ'})
  const light=row.createEl('input',{attr:{type:'range',min:'25',max:'200',step:'5','aria-label':'明るさ'}})
  light.value=prefs.brightness
  const level=row.createEl('span',{text:prefs.brightness+'%'})
  light.oninput=()=>{prefs.brightness=Number(light.value);level.setText(light.value+'%');appearance()}
  light.onchange=save
  const label=button(row,'名称',()=>{labels=!labels;label.setAttribute('aria-pressed',String(labels));invalidate()})
  label.setAttribute('aria-pressed','true')
  function scale(k,x=0,y=0){
    flight=null
    const next=Math.max(.5,Math.min(12,zoom*k))
    dx=x+(dx-x)*next/zoom;dy=y+(dy-y)*next/zoom;zoom=next;invalidate()
  }
  button(bar,'−',()=>scale(.8));button(bar,'＋',()=>scale(1.25))
  button(bar,'リセット',()=>{flight=null;yaw=Math.PI/2;pitch=-.07;zoom=1;dx=dy=0;invalidate()})
  const play=button(bar,playing?'信号停止':'信号再生',()=>{playing=!playing;play.setText(playing?'信号停止':'信号再生');invalidate()})
  const gap=([a,b])=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)||1
  canvas.onpointerdown=e=>{
    flight=null
    canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e)
    tap=fingers.size===1?e:null
  }
  canvas.onpointermove=e=>{
    const old=fingers.get(e.pointerId);if(!old)return
    const before=[...fingers.values()]
    fingers.set(e.pointerId,e)
    const x=e.clientX-old.clientX,y=e.clientY-old.clientY
    if(fingers.size===2){
      const pair=[...fingers.values()],r=canvas.getBoundingClientRect()
      dx+=x/2;dy+=y/2
      scale(gap(pair)/gap(before),(pair[0].clientX+pair[1].clientX-r.width)/2-r.left,(pair[0].clientY+pair[1].clientY-r.height)/2-r.top)
    }else if(fingers.size===1){
      if(tap&&Math.hypot(e.clientX-tap.clientX,e.clientY-tap.clientY)<6)return
      tap=null;yaw+=x*.009;pitch=Math.max(-1.57,Math.min(1.57,pitch-y*.009));invalidate()
    }
  }
  canvas.onpointercancel=e=>{tap=null;fingers.delete(e.pointerId)}
  canvas.onpointerup=e=>{
    fingers.delete(e.pointerId)
    if(!tap)return
    tap=null
    const r=canvas.getBoundingClientRect()
    let d=18,hit
    for(const n of nodes){
      if(!n.screen)continue
      const [x,y,z]=n.screen
      const dist=Math.hypot(x+r.left-e.clientX,y+r.top-e.clientY)-z*.65
      if(dist<d){d=dist;hit=n}
    }
    if(hit)show(hit);else close()
  }
  canvas.onwheel=e=>{e.preventDefault();const r=canvas.getBoundingClientRect();scale(Math.exp(-e.deltaY*.002),e.clientX-r.left-r.width/2,e.clientY-r.top-r.height/2)}
  function draw(now){
    const w=root.clientWidth,h=root.clientHeight,dpr=Math.min(2,devicePixelRatio)
    if(!w||!h){paths=[];return}
    for(const c of [canvas,pulse]){
      if(c.width!==Math.round(w*dpr)||c.height!==Math.round(h*dpr)){
        c.width=Math.round(w*dpr);c.height=Math.round(h*dpr)
      }
    }
    for(const c of [ctx,fx]){c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h)}
    const size=Math.min(w/2.60,Math.max(110,h-180)/2.64)*zoom
    const a=Math.cos(yaw),b=Math.sin(yaw),c=Math.cos(pitch),d=Math.sin(pitch)
    function project([x,y,z]){
      const t=z*a-x*b,Z=t*c+y*d,k=size*10/(10-Z)
      return [w/2+dx+(x*a+z*b)*k,h/2+dy+12+(y*c-t*d)*k,Z]
    }
    if(flight&&chosen){
      const f=flight
      if(f.start===null)f.start=now
      const t=matchMedia('(prefers-reduced-motion: reduce)').matches?1:Math.min(1,(now-f.start)/620)
      const ease=t*t*(3-2*t)
      const [x,y]=project(chosen.p)
      const upper=top.offsetHeight+12,lower=h-sheet.offsetHeight-16
      dx=f.x+(w/2-x+dx-f.x)*ease
      dy=f.y+((upper+lower)/2-y+dy-f.y)*ease
      if(t>=1)flight=null
    }else flight=null
    ctx.globalCompositeOperation='lighter'
    ctx.beginPath()
    for(const [p,q] of mesh){
      const [x,y]=project(p),[X,Y]=project(q)
      ctx.moveTo(x,y);ctx.lineTo(X,Y)
    }
    ctx.strokeStyle='#ffd74442';ctx.lineWidth=.78;ctx.stroke()
    for(const n of nodes)n.screen=project(n.p)
    paths=[]
    const stride=Math.max(1,Math.ceil(edges.length/60))
    let index=0
    for(const [s,t] of edges){
      const [x,y,z]=s.screen,[X,Y,Z]=t.screen
      const active=chosen===s||chosen===t
      const mid=project(s.p.map((v,i)=>(v+t.p[i])*.36-(i===1 ? .11:0)))
      const [u,v]=mid
      ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(u,v,X,Y)
      ctx.lineWidth=active?1.45:.6
      ctx.strokeStyle=active?'#53fff2ca':chosen?'#d896240e':tint(s.group)+(z+Z>0?'33':'19')
      ctx.stroke()
      if(active||(!chosen&&index++%stride===0))paths.push([x,y,u,v,X,Y])
    }
    const crowded=nodes.length>800
    for(const n of nodes){
      const [x,y,z]=n.screen
      if(x< -40||x>w+40||y< -40||y>h+40)continue
      const hot=n===chosen,near=chosen?.links.has(n)
      const r=hot?6:Math.min(5,(crowded?1.35:2.6)+Math.log2(1+n.links.size)*.28)*Math.min(2,Math.sqrt(zoom))
      ctx.globalAlpha=chosen&&!hot&&!near ? .18:Math.min(1,.68+.5*z+(near ? .4:0))
      const color=hot?'#ff718e':near?'#54ffe9':tint(n.group)
      if(zoom>1.55||hot||near||n.links.size>14){
        const L=r*(2.2+Math.min(zoom,5)*.6)
        ctx.strokeStyle=color+'95';ctx.lineCap='round'
        for(let depth=0;depth<3;depth++){
          ctx.lineWidth=(hot?1.8:1.1)/(depth+1)
          ctx.beginPath()
          function twig(px,py,angle,len,d,seed){
            const bend=Math.sin(seed*13)*.54
            const ex=px+len*Math.cos(angle+bend),ey=py+len*Math.sin(angle+bend)
            if(d===depth){
              ctx.moveTo(px,py);ctx.quadraticCurveTo(px+len*.65*Math.cos(angle),py+len*.65*Math.sin(angle),ex,ey)
            }else{
              twig(ex,ey,angle+bend+.38,len*.64,d+1,seed+1)
              twig(ex,ey,angle+bend-.61,len*.49,d+1,seed+4)
            }
          }
          for(let j=0;j<5;j++)twig(x,y,j*1.257+n.p[0]*13,L*(.85+.3*Math.sin(j+z)),0,j+n.p[1])
          ctx.stroke()
        }
      }
      for(const [k,col] of [[3,color+'16'],[1.6,color+'47'],[1,color],[.48,'#ffffff']]){
        ctx.beginPath();ctx.fillStyle=col;ctx.arc(x,y,r*k,0,Math.PI*2);ctx.fill()
      }
      if(hot){ctx.beginPath();ctx.strokeStyle=color;ctx.arc(x,y,14,0,7);ctx.stroke()}
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
    ctx.font='12px system-ui'
    const boxes=[]
    for(const n of chosen?[chosen,...chosen.links]:labels?rank:[]){
      if(boxes.length>=Math.min(15,Math.ceil(w/80)))break
      const [x,y,z]=n.screen
      if(n!==chosen&&(!labels||z<0||!n.links.size))continue
      const title=n.f.basename.slice(0,16),width=ctx.measureText(title).width+14
      const left=Math.min(w-width-5,Math.max(5,x-width/2)),right=left+width
      if(x<0||x>w||y<top.offsetHeight+42||y>h-bottom.offsetHeight-12)continue
      if(boxes.some(([l,r,t])=>l<right+6&&r>left-6&&Math.abs(y-t)<26))continue
      boxes.push([left,right,y])
      ctx.fillStyle='#161107eb';ctx.fillRect(left,y-34,width,21)
      ctx.fillStyle=n===chosen?'#ff91af':prefs.ink;ctx.fillText(title,left+7,y-19)
    }
  }
  function frame(now){
    raf=0
    if(dirty||flight){draw(now);dirty=false;last=0}
    if(flight){raf=requestAnimationFrame(frame);return}
    if(!playing||!paths.length||disposed)return
    if(now-last>=40){
      last=now;fx.clearRect(0,0,pulse.width,pulse.height)
      const step=Math.max(1,Math.ceil(paths.length/80))
      for(let i=0;i<paths.length;i+=step){
        const [x,y,u,v,X,Y]=paths[i]
        const t=(now/2700+i*.618)%1,s=1-t
        const px=s*s*x+2*s*t*u+t*t*X,py=s*s*y+2*s*t*v+t*t*Y
        for(const [r,col] of [[5,'#ffcb303d'],[1.6,'#fffaaf']]){
          fx.beginPath();fx.fillStyle=col;fx.arc(px,py,r,0,7);fx.fill()
        }
      }
    }
    raf=requestAnimationFrame(frame)
  }
  const observer=new ResizeObserver(invalidate);observer.observe(root)
  return ()=>{disposed=true;release();seq++;clearTimeout(timer);observer.disconnect();cancelAnimationFrame(raf);for(const [obj,ref] of refs)obj.offref(ref)}
}

