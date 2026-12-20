const {Plugin,Modal,Notice}=require("obsidian");
class OdinModal extends Modal {
 async onOpen(){
 const el=this.contentEl; el.createEl("h2",{text:"Odin Project"});
 const files=this.app.vault.getMarkdownFiles();
 el.createEl("p",{text:"知識ノート: "+files.length});
 const input=el.createEl("input",{attr:{placeholder:"記憶・知識を検索",type:"search"}});
 const button=el.createEl("button",{text:"検索"});
 const status=el.createEl("p"); const results=el.createDiv(); let generation=0;
 const search=async()=>{const id=++generation; const q=input.value.normalize("NFKC").toLowerCase().trim().split(/\s+/).filter(Boolean);results.empty();if(!q.length)return;status.setText("検索中…");let hits=[];try{for(const f of files){if(id!==generation||!el.isConnected)return;const body=await this.app.vault.cachedRead(f);const title=f.basename.normalize("NFKC").toLowerCase();const full=body.normalize("NFKC").toLowerCase();if(q.every(t=>title.includes(t)||full.includes(t)))hits.push({f,score:q.filter(t=>title.includes(t)).length});}if(id!==generation||!el.isConnected)return;hits.sort((a,b)=>b.score-a.score);status.setText(hits.length+"件（最大100件表示）");for(const h of hits.slice(0,100)){const b=results.createEl("button",{text:h.f.path});b.onclick=async()=>{this.close();await this.app.workspace.getLeaf(false).openFile(h.f);};results.createEl("br");}}catch(e){status.setText("検索に失敗しました");}};
 button.onclick=search;input.addEventListener("keydown",e=>{if(e.key==="Enter")search();});
 const audit=el.createEl("button",{text:"未解決リンクを検査"});audit.onclick=()=>{generation++;results.empty();let count=0;for(const [path,links] of Object.entries(this.app.metadataCache.unresolvedLinks)){for(const [link,n] of Object.entries(links)){count+=n;if(results.childElementCount<100)results.createEl("p",{text:path+" → "+link+" ("+n+")"});}}status.setText("未解決リンク: "+count+"（最大100項目表示）");};
 const related=el.createEl("button",{text:"現在のノートの関連リンク"});related.onclick=()=>{generation++;results.empty();const f=this.app.workspace.getActiveFile();if(!f){status.setText("ノートを開いてください");return;}const resolved=this.app.metadataCache.resolvedLinks;const paths=new Set(Object.keys(resolved[f.path]||{}));for(const [p,links] of Object.entries(resolved))if(links[f.path])paths.add(p);status.setText(paths.size+"件");for(const p of [...paths].slice(0,100)){const b=results.createEl("button",{text:p});b.onclick=async()=>{const target=this.app.vault.getAbstractFileByPath(p);if(target&&target.extension==="md"){this.close();await this.app.workspace.getLeaf(false).openFile(target);}};results.createEl("br");}};
 }
 onClose(){this.contentEl.empty();}
}
module.exports=class Odin extends Plugin{onload(){const open=()=>new OdinModal(this.app).open();this.addRibbonIcon("brain","Odin Project",open);this.addCommand({id:"open-odin",name:"Odin Projectを開く",callback:open});}};