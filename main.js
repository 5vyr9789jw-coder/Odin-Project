const {Plugin,Modal,Notice}=require("obsidian");
class OdinModal extends Modal {
 async onOpen(){
 const el=this.contentEl; this.modalEl.classList.add('odin-modal');el.classList.add('odin')
 el.createDiv({cls:'od-title',text:'ODIN  /  BRAIN'})
 const files=this.app.vault.getMarkdownFiles().slice().sort((a,b)=>b.stat.mtime-a.stat.mtime);
 el.firstChild.append('   ·   '+files.length+' notes')
 this.stop=hologram(el,files,this.app,f=>{if(f){this.close();this.app.workspace.getLeaf(false).openFile(f)}})
 const row=el.createDiv({cls:'od-row'})
 const input=row.createEl("input",{attr:{placeholder:"記憶・知識を検索",type:"search"}});
 const button=row.createEl("button",{text:"検索"});
 const links=el.createDiv({cls:"od-row"});const status=el.createEl("p"); const results=el.createDiv(); let generation=0;
 const search=async()=>{const id=++generation; const q=input.value.normalize("NFKC").toLowerCase().trim().split(/\s+/).filter(Boolean);results.empty();if(!q.length)return;status.setText("検索中…");let hits=[];try{for(const f of files){if(id!==generation||!el.isConnected)return;const body=await this.app.vault.cachedRead(f);const title=f.basename.normalize("NFKC").toLowerCase();const full=body.normalize("NFKC").toLowerCase();if(q.every(t=>title.includes(t)||full.includes(t)))hits.push({f,score:q.filter(t=>title.includes(t)).length});}if(id!==generation||!el.isConnected)return;hits.sort((a,b)=>b.score-a.score);status.setText(hits.length+"件（最大100件表示）");for(const h of hits.slice(0,100)){const b=results.createEl("button",{text:h.f.path});b.onclick=async()=>{this.close();await this.app.workspace.getLeaf(false).openFile(h.f);};results.createEl("br");}}catch(e){status.setText("検索に失敗しました");}};
 button.onclick=search;input.addEventListener("keydown",e=>{if(e.key==="Enter")search();});
 const audit=links.createEl("button",{text:"未解決リンクを検査"});audit.onclick=()=>{generation++;results.empty();let count=0;for(const [path,links] of Object.entries(this.app.metadataCache.unresolvedLinks)){for(const [link,n] of Object.entries(links)){count+=n;if(results.childElementCount<100)results.createEl("p",{text:path+" → "+link+" ("+n+")"});}}status.setText("未解決リンク: "+count+"（最大100項目表示）");};
 const related=links.createEl("button",{text:"関連ノート"});related.onclick=()=>{generation++;results.empty();const f=this.app.workspace.getActiveFile();if(!f){status.setText("ノートを開いてください");return;}const resolved=this.app.metadataCache.resolvedLinks;const paths=new Set(Object.keys(resolved[f.path]||{}));for(const [p,links] of Object.entries(resolved))if(links[f.path])paths.add(p);status.setText(paths.size+"件");for(const p of [...paths].slice(0,100)){const b=results.createEl("button",{text:p});b.onclick=async()=>{const target=this.app.vault.getAbstractFileByPath(p);if(target&&target.extension==="md"){this.close();await this.app.workspace.getLeaf(false).openFile(target);}};results.createEl("br");}};
 }
 onClose(){this.stop?.();this.contentEl.empty();}
}
module.exports=class Odin extends Plugin{onload(){const open=()=>new OdinModal(this.app).open();this.addRibbonIcon("brain","Odin Project",open);this.addCommand({id:"open-odin",name:"Odin Projectを開く",callback:open});}};
function hologram(host, files, app, open) {
  const tabs=host.createDiv(), stage=host.createDiv({cls:'od-stage'})
  const canvas=stage.createEl('canvas'), ctx=canvas.getContext('2d')
  const controls=host.createDiv(), caption=host.createDiv({cls:'od-caption'})
  tabs.className=controls.className='od-row'
  const names=['脳全体','ニューロン','シナプス']
  const info=['金色の点をタップしてノートを開く','樹状突起 → 細胞体 → 髄鞘に包まれた軸索','小胞から出た伝達物質が隙間を渡り、受容体に結合']
  let mode=0,yaw,pitch,zoom,dirty=true,playing=!matchMedia('(prefers-reduced-motion: reduce)').matches
  let seed=109, hits=[], time=0, frame, last=0
  const rand=()=> (seed=seed*16807%2147483647)/2147483647
  const {sin,cos,PI}=Math, cyan='#57eaff',gold='#ffcc76',violet='#b99aff'
  const models=[[],[],[]], nodes=[]
  // Positions in model space. Positive depth faces the camera.
  function shell(x,y,z,a,b,c,side,rows,cols,kind) {
    for(let i=1;i<rows;i++){
      let prev
      for(let j=0;j<=cols;j++){
        const u=j*2*PI/cols,v=i*PI/rows
        const X=sin(v)*cos(u), Y=cos(v), Z=sin(v)*sin(u)
        const fold=sin(12*X+3*sin(6*Y+Z*4))+sin(13*Y+3*cos(5*Z-X*4))+cos(14*Z+3*X)
        const r=kind===0?1-.116*Math.exp(-fold*fold*3):1+.034*sin(47*Y+2*X)
        const p=[x+a*X*r,y+b*Y*r+.09*X,z+c*Z*r]
        if(side)p[2]=side*Math.max(.024,Math.abs(z)+c*Z*r)
        if(!kind){
          p[1]+=.13*Math.max(0,-X)*Math.max(0,Y)
          if(nodes.length<12000&&j<cols)nodes.push(p)
        }
        if(prev)models[0].push([prev,p,kind?violet:side>0?cyan:'#719dff',kind?.006:.007,kind?.54:.14+Math.min(.62,Math.abs(fold)*.39)])
        prev=p
      }
    }
  }
  for(const s of [-1,1]){
    shell(0,-.2,.352,1.07,.68,.35,s,53,110,0)
    shell(.54,.39,.17,.38,.28,.22,s,22,55,1)
  }
  shell(.25,.56,0,.125,.36,.13,0,19,36,1)
  for(let i=nodes.length-1;i>0;i--){
    const j=Math.floor(rand()*(i+1));[nodes[i],nodes[j]]=[nodes[j],nodes[i]]
  }
  const mapped=new Map()
  for(const f of files.slice(0,28)){
    const p=nodes.find(n=>[...mapped.values()].every(q=>Math.hypot(...q.map((v,i)=>v-n[i]))>.31))
    if(p)mapped.set(f.path,p)
  }
  for(const [path,p] of mapped) for(const link of Object.keys(app.metadataCache.resolvedLinks[path]||{})){
    if(mapped.has(link))models[0].push([p,mapped.get(link),gold,.005,.69])
  }
  function branch(p,angle,len,n){
    let q=p
    for(let k=0;k<5;k++){
      angle+=rand()*.38-.19
      const t=[q[0]+cos(angle)*len/5,q[1]+sin(angle)*len/5,q[2]+(rand()-.5)*.09]
      models[1].push([q,t,cyan,.002+n*n*.0018,.85]);q=t
    }
    if(n>1)for(const s of [-1,1])branch(q,angle+s*(.25+rand()*.58),len*.71,n-1)
    else models[1].push([q,null,gold,.009,1])
  }
  const soma=[-.39,0,0]
  for(let i=0;i<10;i++)branch(soma,.64+i*.55,.19+rand()*.06,5)
  models[1].push([soma,null,cyan,.156,1],[[-.39,0,.12],null,violet,.063,1])
  const axon=t=>[-.39+1.17*t,.08*sin(6*t),.08*sin(9*t)]
  for(let i=0;i<60;i++){
    models[1].push([axon(i/60),axon((i+1)/60),cyan,.02,1])
    if(i>9&&i%10<7)models[1].push([axon(i/60),axon((i+1)/60),violet,.078,.56])
  }
  branch(axon(1),0,.126,4)
  const syn=models[2]
  syn.push([[0,-1,0],[0,-.59,0],cyan,.34,.6],[[0,-.51,0],null,cyan,.45,.55],
    [[-.89,.63,0],[.89,.63,0],violet,.39,.6],[[0,.43,0],[0,.31,0],violet,.26,.7],
    [[0,.32,0],null,violet,.245,.85])
  for(let i=0;i<13;i++){
    const p=[.26*cos(i*2.4)*Math.sqrt(i/13),-.41+.24*sin(i*2.4)*Math.sqrt(i/13),rand()*.28]
    syn.push([p,null,cyan,.069,.95])
    for(let j=0;j<5;j++)syn.push([[p[0]+.037*cos(j*1.26),p[1]+.037*sin(j*1.26),p[2]+.05],null,gold,.012,1])
  }
  for(let i=-2;i<=2;i++)for(const s of [-1,1]){
    const y=.08+i*i*.011
    syn.push([[i*.07,y+.045,.06],[i*.07+s*.021,y-.021,.06],cyan,.018,1])
  }
  function reset(){yaw=mode?0:-.48;pitch=mode?0:.29;zoom=1;dirty=true}
  function button(row,label,fn){
    const b=row.createEl('button',{text:label});b.onclick=fn;return b
  }
  const buttons=names.map((name,i)=>button(tabs,name,()=>select(i)))
  function select(i){
    mode=i;reset();hits=[]
    buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)))
    canvas.setAttribute('aria-label',names[i]+'の3D模式図')
    caption.setText((i?info[i]:mapped.size?info[0]+'（最近の最大28件）':'大脳・小脳・脳幹')+'\nドラッグで回転 · ピンチで拡大｜模式図')
  }
  select(0)
  function scale(k){zoom=Math.min(5,Math.max(.55,zoom*k));dirty=true}
  button(controls,'−',()=>scale(.8));button(controls,'＋',()=>scale(1.25))
  button(controls,'視点を戻す',reset)
  const pause=button(controls,playing?'停止':'再生',()=>{playing=!playing;pause.setText(playing?'停止':'再生')})
  const fingers=new Map()
  let tap
  const gap=()=>{const [a,b]=fingers.values();return Math.hypot(a.x-b.x,a.y-b.y)||1}
  canvas.onpointerdown=e=>{
    canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,e);tap=fingers.size===1?e:null
  }
  canvas.onpointermove=e=>{
    const old=fingers.get(e.pointerId);if(!old)return
    const d=fingers.size>1?gap():0;fingers.set(e.pointerId,e)
    if(d)scale(gap()/d)
    else{
      if(tap&&Math.hypot(e.x-tap.x,e.y-tap.y)<5)return
      tap=null;yaw+=(e.x-old.x)*.01;pitch=Math.max(-1.55,Math.min(1.55,pitch+(e.y-old.y)*.01));dirty=true
    }
  }
  canvas.onpointercancel=e=>{fingers.delete(e.pointerId);tap=null}
  canvas.onpointerup=e=>{
    fingers.delete(e.pointerId)
    if(tap&&!mode){
      const r=canvas.getBoundingClientRect()
      let best=20,target
      for(const [path,x,y] of hits){
        const d=Math.hypot(e.x-r.left-x,e.y-r.top-y)
        if(d<best){best=d;target=path}
      }
      if(target)open(app.vault.getAbstractFileByPath(target))
    }
    tap=null
  }
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.002))}
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio,2)
    if(!w||!h)return
    if(canvas.width!==Math.round(w*dpr)||canvas.height!==Math.round(h*dpr)){
      canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h)
    const size=Math.min(w/2.67,h/2.37)*zoom
    const a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch)
    function project([x,y,z]){
      const t=z*a-x*b,Z=t*c-y*d,k=size*4/(4-Z)
      return [w/2+(x*a+z*b)*k,h/2+(y*c+t*d)*k,Z,k]
    }
    function ball([x,y,z,k],radius,color,alpha){
      const r=Math.max(1,radius*k)
      const g=ctx.createRadialGradient(x-r*.24,y-r*.32,0,x,y,r)
      g.addColorStop(0,'white');g.addColorStop(.3,color);g.addColorStop(.84,color+'45');g.addColorStop(1,color)
      ctx.globalAlpha=alpha;ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill()
    }
    ctx.lineCap='round';ctx.globalCompositeOperation='lighter'
    for(const [p,q,color,width,opacity] of models[mode]){
      const A=project(p),[x,y,z,k]=A
      if(!q){ball(A,width,color,opacity);continue}
      const B=project(q)
      ctx.strokeStyle=color;ctx.lineWidth=Math.max(.48,k*width)
      ctx.globalAlpha=opacity*Math.min(1,Math.max(.09,(mode?.86:.43)+z*.76))
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(B[0],B[1]);ctx.stroke()
    }
    hits=[]
    if(!mode){
      for(const [path,p] of mapped){
        const A=project(p)
        if(A[2]<-.12)continue
        hits.push([path,A[0],A[1]])
        ctx.globalCompositeOperation="source-over";ctx.shadowColor=gold;ctx.shadowBlur=10
        ball(A,5/A[3],gold,.98);ctx.shadowBlur=0
      }
    }else if(mode===1)ball(project(axon(time%1)),.036,gold,1)
    else for(let i=0;i<10;i++){
      const t=(time+i*.1)%1
      ball(project([(i%5-2)*.07*t,-.116+.194*t,.06]),.012,gold,1)
    }
  }
  function loop(now){
    frame=requestAnimationFrame(loop)
    if(!dirty&&(!playing||now-last<40))return
    const dt=Math.min(.08,(now-last)/1000);last=now
    if(playing&&!fingers.size){time+=dt*.58;if(!mode)yaw+=dt*.105}
    draw();dirty=false
  }
  const observer=new ResizeObserver(()=>dirty=true);observer.observe(canvas)
  frame=requestAnimationFrame(loop)
  return ()=>{observer.disconnect();cancelAnimationFrame(frame)}
}
