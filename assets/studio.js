const $=x=>document.querySelector(x), content=$('#content');let token='',db,category='movie',leaveCatalog=()=>true,activeWriter=null,activeVideoUpload=false;window.addEventListener('beforeunload',e=>{if(activeVideoUpload||activeWriter?.dirty()){e.preventDefault();e.returnValue=''}});const types={movie:'Películas',series:'Series',special:'Especiales',archived:'Archivadas',accounts:'Cuentas',live:'NVA Live'};
let returnScroll=0,returnQuery='',restoringCatalog=false;
function studioScroll(y=0){window.scrollTo({top:y,behavior:'instant'});requestAnimationFrame(()=>window.scrollTo({top:y,behavior:'instant'}))}
function returnToCatalog(fromHome){restoringCatalog=true;fromHome?sections():catalog();restoringCatalog=false;studioScroll(returnScroll)}
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
let noticeTimer;const notice=x=>{const el=$('#notice');clearTimeout(noticeTimer);el.textContent=x;if(!$('#workspace').hidden)noticeTimer=setTimeout(()=>el.textContent='',3500)};

const apiOrigin='https://api.nvaplay.es';
const fallbackApiOrigin='https://nva-play-api.pauescobedo.workers.dev';
async function fetchApi(path,options){
 try{
  return await fetch(apiOrigin+path,options);
 }catch(error){
  if(options?.method==='POST'||options?.signal?.aborted)throw error;
  return fetch(fallbackApiOrigin+path,options);
 }
}
async function api(data,path='/api/studio'){const r=await fetchApi(path,{method:data?'POST':'GET',headers:{authorization:'Bearer '+token,'Content-Type':'application/json'},body:data?JSON.stringify(data):undefined});const j=await r.json();if(!r.ok)throw Error(j.error);return j}
async function refresh(){db=await api()}
function saveState(msg){const panel=$('#sidebar-save'),el=$('#save-state');panel.hidden=false;el.querySelector('span').textContent=msg;el.dataset.state=/^No guardado/.test(msg)?'error':/^Guardando/.test(msg)?'saving':/^Sin cambios pendientes$/.test(msg)?'saved':/pendientes|Completa/.test(msg)?'pending':'saved';$('#save-now').disabled=el.dataset.state==='saving'}
function resetSave(){activeWriter=null;$('#sidebar-save').hidden=true}
$('#save-now').onclick=async()=>{const w=activeWriter;if(!w)return;if(w.dirty())await w.flush();else saveState('Todos los cambios guardados')};
function autoWriter(task,valid=()=>true,onState=()=>{}){
 let version=0,saved=0,running=null;
 const report=msg=>{if(activeWriter===writer)saveState(msg);onState(msg)};
 const dirty=()=>version!==saved;
 function changed(){version++;report('Cambios pendientes')}
 async function flush(){if(running){const ok=await running;if(!ok)return false;return dirty()?flush():true}if(!dirty())return true;const validity=valid();if(validity!==true){report(typeof validity==='string'?validity:'Completa los campos obligatorios');return false}const rev=version;report('Guardando…');running=(async()=>{try{await task();saved=rev;report(dirty()?'Cambios pendientes':'Cambios guardados');return true}catch(e){report('No guardado: '+e.message);return false}})();const ok=await running;running=null;return ok}
 const writer={changed,flush,dirty,cancel:()=>{}};activeWriter=writer;$('#save-now').onclick=()=>writer.dirty()?writer.flush():saveState('Todos los cambios guardados');saveState('Sin cambios pendientes');return writer;
}

$('#auth').onsubmit=async e=>{e.preventDefault();token=$('#token').value;try{await refresh();$('#token').value='';$('#login').hidden=true;$('#workspace').hidden=false;sections();notice('')}catch(e){notice(e.message)}};
$('#logout').onclick=async()=>{if(!await leaveCatalog())return;resetSave();token='';db=null;$('#login').hidden=false;$('#workspace').hidden=true;content.innerHTML='';notice('')};
document.querySelector('header a').addEventListener('click', async event => {
 const destination = event.currentTarget.href;
 event.preventDefault();
 if (await leaveCatalog()) location.assign(destination);
});
function legacyCatalog(){let active=db.titles.filter(t=>category==='archived'?t.status==='archived':t.category===category&&t.status!=='archived');document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===category));content.innerHTML='<div class="kicker">BIBLIOTECA</div><h1>'+types[category]+'</h1><div class="toolbar"><input id="search" placeholder="Buscar una producción"><button id="new">+ Nueva producción</button></div><p>'+active.length+' producciones</p><div id="list"></div>';function list(){let q=$('#search').value.toLowerCase();$('#list').innerHTML=active.filter(t=>t.title.toLowerCase().includes(q)).map(t=>'<div class="entry"><div><b>'+esc(t.title)+'</b><br><small>'+esc(t.collection_name||types[t.category])+' · '+esc(t.status==='scheduled'&&Date.parse(t.publish_at)<=Date.now()?'Publicado':statuses.find(x=>x[0]===visibilityValue(t))?.[1]||t.status)+'</small></div><button data-id="'+esc(t.id)+'">Editar</button></div>').join('');$('#list').querySelectorAll('button').forEach(b=>b.onclick=()=>edit(db.titles.find(t=>t.id===b.dataset.id)))}if(category!=='archived'){let b=document.createElement('button');b.textContent='Administrar secciones';b.className='sub';b.onclick=()=>sections(true);content.querySelector('.toolbar').append(b)}$('#search').oninput=list;if(category==='archived'){$('#new').textContent='Volver al catálogo';$('#new').onclick=()=>{category='movie';studioScroll();catalog()};list();return}$('#new').onclick=()=>edit({category:category==='archived'?'movie':category,status:'draft',catalog_position:db.titles.length,original:0,upcoming:0});list()}
const localDate=x=>x?new Date(Date.parse(x)-new Date(x).getTimezoneOffset()*60000).toISOString().slice(0,16):'';
function orderArrows(items,index,changed){const wrap=document.createElement('span');wrap.className='order-arrows';for(const [delta,label,path] of [[-1,'Subir','m6 15 6-6 6 6'],[1,'Bajar','m6 9 6 6 6-6']]){const b=document.createElement('button');b.type='button';b.className='sub order-arrow';b.title=label;b.setAttribute('aria-label',label);b.disabled=index+delta<0||index+delta>=items.length;b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';b.onclick=()=>{if(b.disabled)return;const [item]=items.splice(index,1);items.splice(index+delta,0,item);changed()};wrap.append(b)}return wrap}
const icons={
 back:'<path stroke-width="2" d="M21 12H3m8-8-8 8 8 8"/>',
 featured:'<path fill="currentColor" stroke-width="1.3" d="M12 2l3.1 6.4 7 1-5.1 5 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5.1-5 7-1z"/>',
 live:'<rect x="3" y="7" width="18" height="14" rx="2"/><path d="m8 3 4 4 4-4"/>',search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/>',movie:'<rect x="3" y="5" width="18" height="15" rx="2"/><path d="M3 10h18M7 5l4 5m4-5 4 5"/>',series:'<rect x="5" y="7" width="16" height="13" rx="2"/><path d="M17 4H5a2 2 0 0 0-2 2v11M11 11l5 3-5 3z"/>',special:'<path d="M9 18V5l12-2v13M9 18a3 2 0 1 1-6 0 3 2 0 1 1 6 0M21 16a3 2 0 1 1-6 0 3 2 0 1 1 6 0"/>',accounts:'<circle cx="12" cy="8" r="3.5"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>',home:'<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/>',edit:'<path d="m4 16-1 5 5-1L20 8l-4-4zM14 6l4 4"/>',grip:'<path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" stroke-width="3"/>',plus:'<path d="M12 5v14M5 12h14"/>',trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14M10 11v6m4-6v6"/>',tags:'<path d="M3 3h8l10 10-8 8L3 11zM7 7h.01"/>',logout:'<path d="M10 3H4v18h6M12 12h9m-3-3 3 3-3 3"/>',up:'<path d="M5 15.5l7-7 7 7"/>',down:'<path d="M5 8.5l7 7 7-7"/>'};
Object.assign(icons,{script:'<path d="M6 3h8l4 4v14H6zM14 3v5h4M9 12h6M9 16h6"/>',send:'<path d="m22 2-7 20-4-9-9-4 20-7ZM22 2 11 13"/>',list:'<path d="M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01"/>',table:'<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M10 9v11M3 14h18"/>',upload:'<path d="M12 16V3m-5 5 5-5 5 5M4 16v4h16v-4"/>',image:'<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m3 17 5-5 4 4 4-5 5 6"/>',remove:'<path d="M5 12h14"/>'});
const ico=k=>'<svg class="studio-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+(icons[k]||'')+'</svg>';
document.querySelectorAll('[data-category]').forEach(b=>b.innerHTML=ico(b.dataset.category==='archived'?'trash':b.dataset.category)+'<span>'+types[b.dataset.category]+'</span>');
[['sections','home','Inicio'],['logout','logout','Cerrar sesión']].forEach(([id,k,label])=>$('#'+id).innerHTML=ico(k)+'<span>'+label+'</span>');
function catalog(){
 resetSave();leaveCatalog=()=>true;
 if(category==='live'){liveStudio();return;}
 if(category==='accounts'){accounts();return;}
 if(category==='archived')return legacyCatalog();
 const cat=category, active=db.titles.filter(t=>t.category===cat&&t.status!=='archived'), byId=new Map(active.map(t=>[t.id,t]));
 let groups=(db.editorial||[]).filter(s=>s.category===cat).map(s=>({...s,items:(db.editorialItems||[]).filter(i=>i.section_id===s.id).map(i=>i.title_id)}));
 const missing=active.filter(t=>!groups.some(s=>s.items.includes(t.id))).map(t=>t.id);
 let dirty=false,drag=null,query=restoringCatalog?returnQuery:'',saving=false;
 $('#sections').classList.remove('active');document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category===cat));
 const btn=(label,icon,fn,cls='sub')=>{let b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML=(icon?ico(icon):'')+'<span>'+esc(label)+'</span>';b.onclick=fn;return b};
 function changed(){dirty=true;draw();writer.changed()}
 function move(a,i,d){const j=i+d;if(j>=0&&j<a.length){[a[i],a[j]]=[a[j],a[i]];changed()}}
 const writer=autoWriter(async()=>{await api({kind:'editorial',category:cat,sections:groups});await refresh();dirty=false},()=>true,msg=>{notice(msg);const el=$('#catalogsave span');if(el)el.textContent=msg});
 async function persist(){return writer.flush()}
 leaveCatalog=()=>writer.flush();
 function dragHandle(kind,id,group){let h=document.createElement('span');h.className='drag-handle';h.draggable=true;h.title='Arrastrar para ordenar';h.innerHTML=ico('grip');h.ondragstart=e=>{drag={kind,id,group};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id);e.stopPropagation()};h.ondragend=()=>{drag=null;document.querySelectorAll('.drop-target').forEach(x=>x.classList.remove('drop-target'))};return h}
 function target(el,kind,fn){el.ondragover=e=>{if(drag?.kind!==kind)return;e.preventDefault();e.stopPropagation();el.classList.add('drop-target')};el.ondragleave=()=>el.classList.remove('drop-target');el.ondrop=e=>{if(drag?.kind!==kind)return;e.preventDefault();e.stopPropagation();el.classList.remove('drop-target');const d=drag;drag=null;fn(d)}}
 function sectionDialog(s){let d=document.createElement('dialog');d.className='studio-dialog';d.innerHTML='<form method="dialog"><h2>'+ (s?'Editar saga':'Nueva saga')+'</h2><label>Nombre<input name="name" required value="'+esc(s?.name||'')+'"></label><label class="check"><span><input name="visible" type="checkbox" '+(!s||s.visible?'checked':'')+'> Visible en NVA Play</span></label><div class="line dialog-actions"><button value="cancel" class="sub" formnovalidate>Cancelar</button><button value="save">Guardar</button></div></form>';document.body.append(d);d.onclose=()=>{if(d.returnValue==='save'){let f=d.querySelector('form'),name=f.elements.name.value.trim();if(name){if(s){s.name=name;s.visible=+f.elements.visible.checked}else groups.push({id:crypto.randomUUID(),name,visible:+f.elements.visible.checked,items:[]});changed()}}d.remove()};d.showModal()}
 function transfer(id,from,to,index){if(from===to){let old=to.items.indexOf(id);if(old<0)return;to.items.splice(old,1);if(old<index)index--;to.items.splice(index,0,id)}else{if(to.items.includes(id))return;if(from)from.items.splice(from.items.indexOf(id),1);else{let i=missing.indexOf(id);if(i>=0)missing.splice(i,1)}to.items.splice(index,0,id)}changed()}
 function production(id,s,i){let t=byId.get(id);if(!t||!t.title.toLowerCase().includes(query.toLowerCase()))return null;let r=document.createElement('div');r.className='catalog-production';r.append(dragHandle('title',id,s));let art=db.art.find(a=>a.title_id===id&&a.kind==='backdrop');let thumb=document.createElement('div');thumb.className='catalog-thumb';if(art&&/^https?:\/\//.test(art.url)){let img=document.createElement('img');img.src=art.url;img.alt='';thumb.append(img)}else thumb.innerHTML=ico(cat);r.append(thumb);let label=document.createElement('div');label.className='production-name';label.innerHTML='<strong>'+esc(t.title)+'</strong><small>'+esc(statuses.find(x=>x[0]===visibilityValue(t))?.[1]||t.status)+'</small>';r.append(label);let actions=document.createElement('div');actions.className='production-actions';if(s){actions.append(orderArrows(s.items,i,changed));let select=document.createElement('select');select.setAttribute('aria-label','Mover a otra sección');select.innerHTML='<option value="">Mover a…</option>'+groups.filter(x=>x!==s&&!x.items.includes(id)).map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');select.onchange=()=>{let to=groups.find(x=>x.id===select.value);if(to)transfer(id,s,to,to.items.length)};actions.append(select)}else{let select=document.createElement('select');select.setAttribute('aria-label','Asignar sección');select.innerHTML='<option value="">Añadir a…</option>'+groups.map(x=>'<option value="'+esc(x.id)+'">'+esc(x.name)+'</option>').join('');select.onchange=()=>{let to=groups.find(x=>x.id===select.value);if(to)transfer(id,null,to,to.items.length)};actions.append(select)}actions.append(btn('Editar','edit',async()=>{if(await persist())edit(byId.get(id))}));r.append(actions);if(s)target(r,'title',d=>transfer(d.id,d.group,s,i));return r}
 function draw(){content.innerHTML='<div class="page-title"><div><div class="kicker">BIBLIOTECA</div><h1>'+ico(cat)+types[cat]+'</h1><p>'+active.length+' producciones, '+groups.length+' secciones</p></div><div class="line" id="catalogactions"></div></div><div class="toolbar catalog-search">'+ico('search')+'<input id="search" placeholder="Buscar una producción…" value="'+esc(query)+'"></div><div id="groupList"></div><div class="savebar catalog-save" id="catalogsave"></div>';$('#catalogactions').append(btn('Archivadas','trash',async()=>{if(await leaveCatalog()){category='archived';studioScroll();catalog()}},'sub'),btn('Nueva saga','plus',()=>sectionDialog(null),'sub'),btn('Nueva producción','plus',async()=>{if(await persist())edit({category:cat,status:'draft',catalog_position:active.length,original:0,upcoming:0})},'primary'));
 $('#search').oninput=e=>{query=e.target.value;let pos=e.target.selectionStart;draw();$('#search').focus();$('#search').setSelectionRange(pos,pos)};
 groups.forEach((s,i)=>{let panel=document.createElement('section');panel.className='catalog-section';let head=document.createElement('div');head.className='catalog-section-head';head.append(dragHandle('section',s.id,s));let name=document.createElement('div');name.className='section-name';name.innerHTML='<h2>'+esc(s.name)+'</h2><small>'+s.items.filter(id=>byId.has(id)).length+' producciones'+(!s.visible?' · Oculta':'')+'</small>';head.append(name);let actions=document.createElement('div');actions.className='line';actions.append(orderArrows(groups,i,changed),btn('Editar','edit',()=>sectionDialog(s)),btn('','trash',async()=>{if(await confirmStudio('¿Eliminar la sección?','Sus producciones se conservarán.')){for(let id of s.items)if(byId.has(id)&&!groups.some(x=>x!==s&&x.items.includes(id)))missing.push(id);groups.splice(i,1);changed()}},'danger'));head.append(actions);panel.append(head);target(head,'section',d=>{let from=groups.findIndex(x=>x.id===d.id);if(from!==i){let [v]=groups.splice(from,1);groups.splice(i,0,v);changed()}});let body=document.createElement('div');body.className='catalog-section-body';s.items.forEach((id,j)=>{let r=production(id,s,j);if(r)body.append(r)});if(!body.children.length)body.innerHTML='<p class="catalog-empty">Arrastra producciones aquí.</p>';target(body,'title',d=>transfer(d.id,d.group,s,s.items.length));panel.append(body);$('#groupList').append(panel)});
 if(missing.length){let p=document.createElement('section');p.className='catalog-section';p.innerHTML='<div class="catalog-section-head"><div class="section-name"><h2>Sin sección</h2><small>Asigna estas producciones a una sección</small></div></div>';missing.forEach(id=>{let r=production(id,null,0);if(r)p.append(r)});$('#groupList').append(p)}
 let info=document.createElement('span');info.textContent=dirty?'Cambios pendientes de guardar':'Distribución guardada';$('#catalogsave').append(info,btn('Guardar distribución','',async()=>{if(await persist())draw()},'primary'))}
 draw()
}
const field=(name,label,val='',type='text')=>'<label>'+label+'<input name="'+name+'" type="'+type+'" value="'+esc(val)+'"></label>';
const select=(name,label,val,opts)=>'<label>'+label+'<select name="'+name+'">'+opts.map(([v,l])=>'<option value="'+esc(v)+'" '+(v===val?'selected':'')+'>'+esc(l)+'</option>').join('')+'</select></label>';
const statuses=[['draft','Borrador'],['published','Disponible'],['upcoming','Próximamente'],['scheduled','Programada pública'],['simultaneous','Estreno simultáneo'],['scheduled_private','Programada privada']],providers=[['r2','Cloudflare R2'],['drive','Google Drive'],['youtube','YouTube'],['direct','Otro enlace']];
const studioEpisodeLabel=e=>(e.title_id==='summer-sound-4'?'Actuación ':'Episodio ')+e.number+' - '+String(e.title||'').replace(/^[✪★☆⭐🌟]+\s*/u,'').replace(/^Episodio\s+\d+\s*[-–·:]\s*/i,'');
function artworkControls(anchor,input,preview,getWriter){
 const wrap=document.createElement('div');wrap.className='artwork-actions';
 const button=(label,cls,fn)=>{const b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML=ico(label.startsWith('Seleccionar')?'image':'trash')+'<span>'+esc(label)+'</span>';b.onclick=fn;wrap.append(b);return b};
 button('Seleccionar de R2','sub',async()=>{
 const d=document.createElement('dialog');d.className='studio-dialog artwork-library';d.innerHTML='<h2>Portadas de R2</h2><p>Selecciona una portada existente.</p><div class="artwork-library-grid"></div><p class="artwork-status" role="status">Cargando…</p><div class="line dialog-actions"><button type="button" class="sub artwork-more" hidden>Ver más</button><button type="button" class="sub artwork-close">Cerrar</button></div>';document.body.append(d);d.addEventListener('close',()=>d.remove());d.querySelector('.artwork-close').onclick=()=>d.close();d.showModal();
 let cursor=null;const more=d.querySelector('.artwork-more'),status=d.querySelector('.artwork-status'),grid=d.querySelector('.artwork-library-grid');
 const load=async()=>{more.disabled=true;try{let page;try{page=await api(undefined,'/api/studio/images'+(cursor?'?cursor='+encodeURIComponent(cursor):''));}catch(e){if(cursor)throw e;const urls=[...new Set(db.art.map(a=>a.url).filter(u=>/\/api\/images\/[a-f0-9]{64}\.(webp|jpg|png|gif)$/.test(u||'')))];if(!urls.length)throw e;page={images:urls.map(url=>({url,key:url.split('/').pop()})),cursor:null};}for(const a of page.images){const b=document.createElement('button');b.type='button';b.className='sub artwork-choice';const img=document.createElement('img');img.loading='lazy';img.src=a.url;img.alt='Portada existente';const match=db.art.find(x=>x.url===a.url);const label=document.createElement('span');const ep=match?.episode_id&&db.episodes.find(e=>e.id===match.episode_id),production=db.titles.find(t=>t.id===(ep?.title_id||match?.title_id));label.textContent=ep?studioEpisodeLabel(ep):production?.title||'Portada sin asignar';label.title=ep?(production?.title?production.title+' · ':'')+studioEpisodeLabel(ep):label.textContent;b.append(img,label);b.onclick=async()=>{
  if(grid.inert)return;
  grid.inert=true;
  try{
   let url=a.url;
   if(!img.naturalWidth)await img.decode();
   if(img.naturalHeight>img.naturalWidth){
    status.textContent='Preparando el recorte 16:9…';
    const response=await fetch(a.url,{cache:'reload'});
    if(!response.ok)throw Error('No se pudo leer la portada de R2.');
    const cropped=await webpUpload(await response.blob(),true);
    if(!d.open)return;
    url=(await api(cropped,'/api/studio/upload')).url;
   }
   if(!d.open)return;
   input.value=url;preview();const w=getWriter();w.changed();d.close();void w.flush();
  }catch(error){status.textContent=error.message}
  finally{grid.inert=false}
 };grid.append(b)}cursor=page.cursor;more.hidden=!cursor;status.textContent=grid.children.length?'':'No hay portadas disponibles';}catch(e){status.textContent=e.message}finally{more.disabled=false}};more.onclick=load;await load();
 });
 button('Eliminar de R2','danger',async ev=>{
 const b=ev.currentTarget;let key;try{key=new URL(input.value).pathname.match(/^\/api\/images\/([a-f0-9]{64}\.(?:webp|jpg|png|gif))$/)?.[1]}catch{}if(!key)return notice('Esta portada no está en R2');
 if(!await confirmStudio('¿Eliminar la portada de R2?','Si otra producción la utiliza, se conservará el archivo.','Eliminar definitivamente'))return;
 b.disabled=true;const old=input.value;try{input.value='';preview();const w=getWriter();w.changed();if(!await w.flush()){input.value=old;preview();w.changed();return}await api({kind:'deleteImage',key});notice('Portada eliminada de R2')}catch(e){notice(e.message)}finally{b.disabled=false}
 });
 const parent=anchor.parentElement;const upload=parent.querySelector('[data-send],.episode-upload');const fileInput=parent.querySelector('input[type=file]');upload.updateUpload=()=>{const busy=upload.dataset.uploading==='1';upload.disabled=busy||!fileInput.files.length;fileInput.disabled=busy;upload.setAttribute('aria-busy',String(busy));upload.innerHTML=(busy?'<i class="upload-spinner" aria-hidden="true"></i>':ico('upload'))+'<span>'+(busy?'Subiendo…':'Subir')+'</span>'};fileInput.addEventListener('change',upload.updateUpload);upload.updateUpload();anchor.innerHTML=ico('remove')+'<span>Quitar</span>';wrap.prepend(upload,anchor);parent.append(wrap);
}
const studioVideoPath='/api/studio/videos';
function videoDurationLabel(seconds){const s=Math.round(seconds);return (s>=3600?Math.floor(s/3600)+' h ':'')+Math.floor(s/60)%60+' min. '+s%60+' s'}
async function readVideoDuration(file){
 const player=document.createElement('video'),objectUrl=URL.createObjectURL(file);
 try{return await new Promise(resolve=>{
  const done=()=>{clearTimeout(timer);resolve(Number.isFinite(player.duration)&&player.duration>0?player.duration:null)};
  const timer=setTimeout(done,8000);player.preload='metadata';player.onloadedmetadata=done;player.onerror=done;player.src=objectUrl;
 })}finally{player.removeAttribute('src');player.load();URL.revokeObjectURL(objectUrl)}
}
async function videoUploadRequest(action,session,body,signal,part){
 const query=new URLSearchParams({action});
 if(session){query.set('ticket',session.ticket);query.set('signature',session.signature)}
 if(part)query.set('part',part);
 const binary=body instanceof Blob;
 const base=apiOrigin;
 const response=await fetch(base+studioVideoPath+'?'+query,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':binary?'application/octet-stream':'application/json'},body:binary?body:JSON.stringify(body||{}),signal});
 const data=await response.json();
 if(!response.ok){const error=Error(data.error||'Error de subida');error.status=response.status;throw error}
 return data;
}
async function retryVideoRequest(task,signal){
 for(let attempt=0;;attempt++){
  try{return await task()}catch(error){
   if(signal?.aborted||attempt===3||error.status&&error.status<500&&error.status!==429)throw error;
   await new Promise(resolve=>setTimeout(resolve,700*2**attempt));
  }
 }
}
async function measureStudioVideo(url){return api({key:url.slice(5)},studioVideoPath+'?action=measure')}
function videoUploadFolder(container){
 const editor=container.closest('form');
 const title=editor.querySelector('.panel [name=title]').value.trim();
 const section=editor.elements.saga_id;
 const group=section.value?section.selectedOptions[0].textContent.trim():'';
 const folder=[types[editor.elements.category.value]];
 if(/^(?:the navies|naviesdad)$/i.test(title))folder.push('The Navies');
 else if(group&&group!==title)folder.push(group);
 if(title&&title!==folder[folder.length-1])folder.push(title);
 const episode=container.closest('.episode-card');
 if(episode){
  const number=episode.querySelector('[name=number]').value;
  folder.push((editor.querySelector('#episodepanel h2').textContent==='Actuaciones'?'Actuación ':'Episodio ')+number);
 }else if(container.closest('#trailerrow'))folder.push('Tráilers');
 return folder;
}
function confirmStudio(title,message,action='Eliminar',{path='',danger=true}={}){
 if(document.querySelector('.studio-confirmation[open]'))return Promise.resolve(false);
 const dialog=document.createElement('dialog');
 dialog.className='studio-dialog studio-confirmation';
 dialog.setAttribute('role','alertdialog');
 dialog.setAttribute('aria-labelledby','studio-confirm-title');
 dialog.setAttribute('aria-describedby','studio-confirm-message');
 dialog.innerHTML='<h2 id="studio-confirm-title">'+esc(title)+'</h2>'+
  (path?'<p class="video-previous-path">'+esc(path)+'</p>':'')+
  '<p id="studio-confirm-message">'+esc(message)+'</p>'+
  '<form method="dialog" class="line dialog-actions">'+
  (action?'<button class="sub" value="cancel" autofocus>Cancelar</button>'+
   '<button class="'+(danger?'danger':'primary')+'" value="confirm">'+esc(action)+'</button>':
   '<button class="primary" value="cancel" autofocus>Cerrar</button>')+'</form>';
 return new Promise(resolve=>{
  dialog.addEventListener('close',()=>{
   resolve(dialog.returnValue==='confirm');
   dialog.remove();
  },{once:true});
  dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close('cancel')});
  document.body.append(dialog);
  dialog.showModal();
 });
}
function confirmVideoDeletion(key,linked=false){
 return confirmStudio('¿Eliminar el vídeo de R2?',
  (linked?'Se guardará la ficha sin este enlace. ':'')+
  'Si ninguna otra ficha utiliza el archivo, se borrará definitivamente de Cloudflare. Esta acción es irreversible.',
  'Eliminar definitivamente',{path:key});
}
icons.duration='<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>';
function videoControls(container,selectVideo,getCurrentUrl){
 const controls=document.createElement('div');
 controls.className='artwork-actions video-source-controls';
 const header=document.createElement('div');
 header.className='video-source-header';
 const order=container.querySelector('.source-order');
 const primary=container.querySelector('.source-primary');
 const unlink=container.querySelector('.source-remove');
 if(order)header.append(order);
 if(primary){
  primary.innerHTML=ico('up')+'<span>Hacer principal</span>';
  header.append(primary);
 }
 const upload=document.createElement('button');
 upload.type='button';
 upload.className='sub';
 unlink.innerHTML=ico('remove')+'<span>'+(order?'Quitar enlace':'Quitar tráiler')+'</span>';
 const library=document.createElement('button');
 library.type='button';
 library.className='sub';
 library.innerHTML=ico('movie')+'<span>Seleccionar de R2</span>';
 const measure=document.createElement('button');
 measure.type='button';
 measure.className='sub';
 measure.innerHTML=ico('duration')+'<span>Detectar duración</span>';
 const remove=document.createElement('button');
 remove.type='button';
 remove.className='danger';
 remove.innerHTML=ico('trash')+'<span>Eliminar de R2</span>';
 header.append(measure);
 controls.append(upload,unlink,library,remove);
 container.prepend(header);
 container.append(controls);
 const sync=()=>{
  const replacing=getCurrentUrl()?.startsWith('r2://');
  upload.innerHTML=ico('upload')+'<span>'+(replacing?'Sustituir vídeo':'Subir vídeo')+'</span>';
  remove.hidden=measure.hidden=!replacing;
  header.hidden=!order&&!replacing;
 };
 container.addEventListener('input',sync);sync();
 upload.onclick=()=>openVideoUpload(selectVideo,getCurrentUrl(),sync,videoUploadFolder(container));
 remove.onclick=async()=>{
  const url=getCurrentUrl();
  if(!url.startsWith('r2://')||!await confirmVideoDeletion(url.slice(5),true)||getCurrentUrl()!==url)return;
  const input=container.querySelector('[name=url],[name=trailer_url]');
  const writer=activeWriter;
  remove.disabled=true;
  try{
   input.value='';
   writer.changed();
   if(!await writer.flush()){
    input.value=url;
    writer.changed();
    notice('No se pudo guardar la ficha. Se conserva el vídeo.');
    return;
   }
   if(input.name==='trailer_url')container.querySelector('small')?.remove();
   sync();
   const result=await api({key:url.slice(5),resolve:true},studioVideoPath+'?action=delete');
   notice(result.missing?'Enlace quitado. El vídeo ya no estaba en R2.':'Vídeo eliminado de R2.');
  }catch(error){notice('Enlace quitado. '+error.message)}
  finally{remove.disabled=false}
 };
 library.onclick=()=>openVideoLibrary(async video=>{if(!video.duration_seconds){try{video=await measureStudioVideo(video.url)}catch{}}const saved=await selectVideo(video);sync();return saved});
 measure.onclick=async()=>{const url=getCurrentUrl();measure.disabled=true;notice('Detectando duración…');try{const video=await measureStudioVideo(url);if(!video.duration_seconds)return notice('No se pudo detectar la duración. Puedes introducirla manualmente.');if(getCurrentUrl()!==url)return;const saved=await selectVideo({...video,url});notice(saved?'Duración guardada':'Duración detectada. Guarda la ficha.')}catch(error){notice(error.message)}finally{measure.disabled=false}};
 return controls;
}
function openVideoUpload(selectVideo,previousUrl,refreshControls,folder){
 const replacing=previousUrl?.startsWith('r2://');
 const dialog=document.createElement('dialog');dialog.className='studio-dialog video-upload-dialog';
 dialog.innerHTML='<h2>Subir vídeo a R2</h2><p>Selecciona el archivo entero. Studio lo subirá y vinculará cuando termine.</p><input type="file" accept=".mp4,.m4v,.mov,.webm,.mkv"><div class="video-upload-progress" hidden><progress max="100" value="0"></progress><p role="status" aria-live="polite"></p></div><div class="line dialog-actions"><button type="button" class="sub">Cancelar</button><button type="button" class="primary" disabled>Subir vídeo</button></div>';
 document.body.append(dialog);const input=dialog.querySelector('input'),panel=dialog.querySelector('.video-upload-progress'),progress=panel.querySelector('progress'),status=panel.querySelector('p'),[cancel,start]=dialog.querySelectorAll('button');
 const destination=document.createElement('small');
 destination.className='video-previous-path';
 destination.textContent='Studio / '+folder.join(' / ');
 input.before(destination);
 let deletePrevious=null;
 if(replacing){dialog.querySelector('h2').textContent='Sustituir vídeo en R2';start.textContent='Sustituir vídeo';const label=document.createElement('label');label.className='video-replacement-option';deletePrevious=document.createElement('input');deletePrevious.type='checkbox';deletePrevious.checked=true;const text=document.createElement('span');text.textContent='Eliminar el archivo anterior de R2 después de vincular el nuevo (si ninguna otra ficha lo utiliza).';label.append(deletePrevious,text);input.after(label);const path=document.createElement('small');path.className='video-previous-path';path.textContent=previousUrl.slice(5);label.after(path)}
 let busy=false,controller=null;
 const close=()=>{dialog.close();dialog.remove()};
 cancel.onclick=()=>{if(busy){controller.abort();cancel.disabled=true;status.textContent='Cancelando subida…'}else close()};
 dialog.oncancel=e=>{e.preventDefault();cancel.click()};
 input.onchange=()=>{start.disabled=!input.files.length};
 start.onclick=async()=>{
  const file=input.files[0];if(!file)return;
  const removeOld=!!deletePrevious?.checked;if(deletePrevious)deletePrevious.disabled=true;
  busy=true;activeVideoUpload=true;controller=new AbortController();const {signal}=controller;
  input.disabled=start.disabled=true;panel.hidden=false;progress.value=0;status.textContent='Preparando '+file.name+'…';
  let session=null,completed=false;
  try{
   const duration=await readVideoDuration(file);if(signal.aborted)throw Error('Cancelado');
   // Avoid retrying creation: a lost response could create a second unused upload.
   session=await videoUploadRequest('start',null,{name:file.name,size:file.size,duration,folder},signal);
   const total=Math.ceil(file.size/session.partSize),parts=[];let next=0,uploaded=0;
   const transfer=async()=>{
    while(next<total){
     if(signal.aborted)throw Error('Cancelado');
     const index=next++,chunk=file.slice(index*session.partSize,Math.min(file.size,(index+1)*session.partSize));
     const result=await retryVideoRequest(()=>videoUploadRequest('part',session,chunk,signal,index+1),signal);
     parts[index]=result;uploaded+=chunk.size;progress.value=uploaded/file.size*100;
     status.textContent=Math.floor(progress.value)+' % · '+(uploaded/1048576).toFixed(0)+' de '+(file.size/1048576).toFixed(0)+' MB';
    }
   };
   const run=()=>transfer().catch(error=>{controller.abort();throw error});
   const results=await Promise.allSettled([run(),run()]);
   const failed=results.find(result=>result.status==='rejected');if(failed)throw failed.reason;
   status.textContent='Finalizando y verificando el vídeo…';cancel.disabled=true;
   const video=await retryVideoRequest(()=>videoUploadRequest('complete',session,{parts},signal),signal);completed=true;
   progress.value=100;status.textContent='Vinculando el vídeo…';
   const saved=await selectVideo(video);refreshControls();
   let message=saved?'Vídeo subido y vinculado':'Vídeo subido. Guarda la ficha para vincularlo.';
   if(removeOld&&saved&&previousUrl!==video.url){
    status.textContent='Comprobando referencias al archivo anterior…';
    try{const result=await api({key:previousUrl.slice(5),resolve:true},studioVideoPath+'?action=delete');message=result.missing?'Vídeo sustituido. El archivo anterior ya no estaba en R2.':'Vídeo sustituido y archivo anterior eliminado de R2.'}
    catch(error){message='Vídeo nuevo vinculado. Archivo anterior conservado: '+error.message}
   }else if(removeOld&&!saved)message='Vídeo subido. El archivo anterior se conserva hasta que guardes correctamente.';
   if(!video.duration_seconds&&saved)message+=' No se pudo detectar su duración.';
   close();notice(message);
  }catch(error){
   if(session&&!completed){try{await videoUploadRequest('abort',session)}catch{}}
   status.textContent=cancel.disabled&&signal.aborted?'Subida cancelada.':error.message||'No se pudo subir el vídeo.';
  }finally{busy=false;activeVideoUpload=false;input.disabled=false;start.disabled=!input.files.length;cancel.disabled=false;if(deletePrevious)deletePrevious.disabled=false}
 };
 dialog.showModal();
}
function openVideoLibrary(selectVideo){
 const dialog=document.createElement('dialog');dialog.className='studio-dialog video-library-dialog';
 dialog.innerHTML='<h2>Vídeos de Cloudflare R2</h2><label>Buscar por inicio de la ruta<input type="search" placeholder="Ej. Three of a Kind/"></label><div class="video-library-list"></div><p role="status"></p><div class="line dialog-actions"><button type="button" class="sub" data-more hidden>Cargar más</button><button type="button" class="sub" data-close>Cerrar</button></div>';
 document.body.append(dialog);const input=dialog.querySelector('input'),list=dialog.querySelector('.video-library-list'),status=dialog.querySelector('[role=status]'),more=dialog.querySelector('[data-more]');
 let cursor=null,version=0,timer;
 const close=()=>{clearTimeout(timer);version++;dialog.close();dialog.remove()};dialog.oncancel=e=>{e.preventDefault();close()};dialog.querySelector('[data-close]').onclick=close;
 async function load(reset){
  const current=++version;if(reset){cursor=null;list.replaceChildren()}
  more.hidden=true;status.textContent='Cargando…';
  try{
   const query=new URLSearchParams({prefix:input.value});if(cursor)query.set('cursor',cursor);
   const result=await api(null,studioVideoPath+'?'+query);if(current!==version)return;
   cursor=result.cursor;
   for(const video of result.videos){
    const button=document.createElement('button');button.type='button';button.className='sub video-library-choice';
    const name=document.createElement('span');name.textContent=video.key;
    const info=document.createElement('small');info.textContent=(video.size/1048576).toFixed(1)+' MB'+(video.duration_seconds?' · '+videoDurationLabel(video.duration_seconds):'');
    button.append(name,info);button.onclick=async()=>{close();const saved=await selectVideo(video);notice(saved?'Vídeo vinculado':'Guarda la ficha para vincular el vídeo.')};
    const row=document.createElement('div');row.className='video-library-row';const remove=document.createElement('button');remove.type='button';remove.className='sub video-library-delete';remove.title='Eliminar de R2';remove.setAttribute('aria-label','Eliminar '+video.key+' de R2');remove.innerHTML=ico('trash');
    remove.onclick=async()=>{if(!await confirmVideoDeletion(video.key))return;remove.disabled=button.disabled=true;try{await api({key:video.key},studioVideoPath+'?action=delete');row.remove();status.textContent='Vídeo eliminado de R2.'}catch(error){status.textContent=error.message;remove.disabled=button.disabled=false}};
    row.append(button,remove);list.append(row);
   }
   status.textContent=!list.children.length&&!cursor?'No hay vídeos en esa ruta.':'';more.hidden=!cursor;
  }catch(error){if(current===version){status.textContent=error.message;more.hidden=!cursor}}
 }
 input.oninput=()=>{version++;more.hidden=true;clearTimeout(timer);timer=setTimeout(()=>load(true),250)};more.onclick=()=>load(false);dialog.showModal();load(true);
}
function edit(t,fromHome=false){returnScroll=window.scrollY;returnQuery=$('#search')?.value||'';leaveCatalog=()=>true;studioScroll();let selectedGenres=new Set((t.genre||'').split(',').map(x=>x.trim()).filter(Boolean));let episodes=db.episodes.filter(e=>e.title_id===t.id);let videos=db.videos.filter(v=>v.title_id===t.id).sort((a,b)=>a.priority-b.priority);content.innerHTML='<div class="toolbar"><button class="sub" id="back">'+ico('back').replace('studio-icon','catalog-back-icon')+' Catálogo</button><h1>'+esc(t.title||'Nueva producción')+'</h1></div><form id="editor"><div class="panel"><h2>Información general</h2><div class="grid">'+field('title','Nombre',t.title)+'<input type="hidden" name="category" value="'+esc(t.category)+'">'+select('saga_id','Saga',db.editorialItems.find(i=>i.title_id===t.id&&db.editorial.some(s=>s.id===i.section_id&&s.category===t.category))?.section_id||'',[['','Sin saga'],...db.editorial.filter(s=>s.category===t.category).map(s=>[s.id,s.name])])+select('rating','Clasificación por edades',String(t.rating||'').trim().replace(/^(7|12|16|18)\+?$/,'+$1').replace(/^(tp|apta|todos).*$/i,'TP'),[['','Sin especificar'],['TP','TP Todos los públicos'],['+7','+7'],['+12','+12'],['+16','+16'],['+18','+18']])+field('release_year','Año',t.release_year)+field('duration','Duración',t.duration)+(t.category==='series'?field('intro_duration','Duración de la intro (segundos)',t.intro_duration??'','number'):'')+'<input type="hidden" name="catalog_position" value="'+esc(t.catalog_position??0)+'">'+field('score','Valoración (0–5 estrellas)',t.score==null||t.score===''?'':Number(t.score).toFixed(1),'text')+field('cover_text','Texto sobre la portada (opcional)',t.cover_text)+select('quality','Calidad',t.quality||'',[['','Sin especificar'],['1080p','1080p HD'],['2160p','2160p 4K']])+publicationSettings(t)+'</div><div class="genrebox"><h3>Etiquetas</h3><div id="genres" class="chips"></div><div class="line"><input id="newgenre" placeholder="Escribe o busca una etiqueta"><button type="button" id="addgenre" class="sub">Añadir etiqueta</button></div></div><label>Descripción<textarea name="description">'+esc(t.description)+'</textarea></label><p><label><span><input type="checkbox" name="original" '+(t.original?'checked':'')+'> Play Original</span></label><label><span><input type="checkbox" name="public_playback" '+(t.public_playback?'checked':'')+'> Visualización pública (sin cuenta NVA)</span></label>'+(t.category==='series'?'<label><span><input type="checkbox" name="vertical" '+(t.vertical?'checked':'')+'> Formato vertical</span></label><label title="Solo se mostrará el próximo episodio programado como público. Al estrenarse, aparecerá el siguiente."><span><input type="checkbox" name="daily_premiere" '+(t.daily_premiere?'checked':'')+'> Estrenos consecutivos</span></label>':'')+'</p></div><div class="panel"><h2>Imágenes</h2><div class="grid">'+['backdrop'].map((k,i)=>'<div>'+field(k,'Portada horizontal (16:9)',db.art.find(a=>a.title_id===t.id&&a.kind===k)?.url,'url')+'<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" data-upload="'+k+'"><button type="button" class="sub" data-send="'+k+'">Subir / sustituir en R2</button><button type="button" class="sub cover-remove">Quitar portada</button></div>').join('')+'</div></div><div class="panel"><h2>Fuentes de vídeo</h2><div id="videos"></div><button type="button" id="addvideo" class="sub">'+ico('plus')+' Añadir enlace</button><div id="trailerrow"></div><button type="button" id="addtrailer" class="sub">'+ico('plus')+' Añadir tráiler</button></div><div class="panel" id="episodepanel"><h2>Episodios y partes</h2><p>Cada ficha corresponde a una serie o temporada independiente. Gestiona aquí sus episodios.</p><div id="episodes"></div><button type="button" id="addepisode">+ Episodio</button></div><div class="savebar editor-danger">'+(t.id?'<button type="button" id="removeTitle" class="danger">'+(t.status==='archived'?'Restaurar como borrador':'Mover a papelera')+'</button>':'')+'</div></form>';
$('#back').onclick=async()=>{if(await leaveCatalog())returnToCatalog(fromHome)};const f=$('#editor');f.noValidate=true;if(t.id==='summer-sound-4'){const panel=$('#episodepanel');panel.querySelector('h2').textContent='Actuaciones';panel.querySelector('p').textContent='Gestiona las actuaciones individuales del concierto.';$('#addepisode').textContent='+ Actuación';}f.elements.namedItem("title").required=true;f.elements.score.inputMode='decimal';f.elements.score.pattern='(?:[0-4](?:[.][0-9])?|5(?:[.]0)?)';f.elements.score.addEventListener('blur',()=>{const el=f.elements.score;if(el.value!==''&&el.validity.valid)el.value=Number(el.value).toFixed(1)});const preview=document.createElement('div');preview.className='episode-preview cover-preview';f.elements.backdrop.closest('label').before(preview);const showCover=()=>{preview.replaceChildren();if(/^https?:\/\//.test(f.elements.backdrop.value)){let im=document.createElement('img');im.src=f.elements.backdrop.value;im.alt='Vista previa';preview.append(im)}else preview.textContent='Portada 16:9'};f.elements.backdrop.oninput=showCover;showCover();artworkControls(f.querySelector('.cover-remove'),f.elements.backdrop,showCover,()=>writer);f.querySelector('.cover-remove').onclick=()=>{f.elements.backdrop.value='';f.querySelector('[data-upload=backdrop]').value='';f.querySelector('[data-send=backdrop]').updateUpload();showCover();writer.changed()};
const type=f.elements.category,status=f.elements.status,date=f.elements.publish_at;function visibility(){
 const premiereOption=status.querySelector('option[value="simultaneous"]');
 if(premiereOption)premiereOption.hidden=type.value==='series';
 if(type.value==='series'&&status.value==='simultaneous')status.value='scheduled';
 $('#episodepanel').hidden=type.value==='movie';date.closest('.publication-fields').hidden=!isScheduled(status.value);date.required=isScheduled(status.value);f.querySelector('.panel [name=duration]').closest('label').hidden=type.value==='series';$('#videos').hidden=type.value==='series';$('#addvideo').hidden=type.value==='series';$('#episodepanel').querySelectorAll('input,select,textarea').forEach(x=>x.disabled=type.value==='movie');}type.onchange=visibility;status.onchange=visibility;visibility();
function genres(){let available=[...new Set([...(db.genres||[]).map(g=>g.name).filter(g=>db.titles.some(t=>(t.genre||'').split(',').map(x=>x.trim()).includes(g))).filter(g=>g.toLowerCase().includes($('#newgenre').value.toLowerCase())),...selectedGenres])].sort((a,b)=>a.localeCompare(b,'es'));$('#genres').innerHTML='';available.forEach(g=>{let b=document.createElement('button');b.type='button';b.className='chip'+(selectedGenres.has(g)?' checked':'');b.textContent=(selectedGenres.has(g)?'✓ ':'+ ')+g;b.onclick=()=>{selectedGenres.has(g)?selectedGenres.delete(g):selectedGenres.add(g);genres();writer.changed()};$('#genres').append(b)})}genres();$('#newgenre').oninput=genres;$('#addgenre').onclick=()=>{let g=$('#newgenre').value.trim();if(g&&!g.includes(',')){selectedGenres.add((db.genres||[]).find(x=>x.name.toLowerCase()===g.toLowerCase())?.name||g);$('#newgenre').value='';genres();writer.changed()}};$('#newgenre').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#addgenre').click()}};
if($('#removeTitle'))$('#removeTitle').onclick=async()=>{const restoring=t.status==='archived';if(!restoring&&!await confirmStudio('¿Mover la producción a la papelera?','Dejará de aparecer en NVA Play.','Mover a la papelera'))return;try{if(!await writer.flush())return;await api({kind:'status',id:t.id,status:restoring?'draft':'archived'});await refresh();catalog();notice(restoring?'Restaurado como borrador':'Producción retirada del catálogo')}catch(e){notice(e.message)}};

function uniqueSources(rows){const seen=new Set();return rows.filter(v=>{const key=String(v.url||'').trim().normalize('NFC');if(!key)return false;if(seen.has(key))return false;seen.add(key);return true})}
function sourceProvider(v){return v.url?.startsWith('r2://')?'r2':/drive\.google\.com/i.test(v.url||'')?'drive':/youtube\.com|youtu\.be/i.test(v.url||'')?'youtube':v.provider&&v.provider!=='r2'?v.provider:v.url?'direct':'r2'}
function updateSources(list){[...list.children].forEach((d,i)=>{d.querySelector('.source-order').textContent=i===0?'Servidor principal':'Alternativo '+i;d.querySelector('.source-primary').hidden=i===0})}
function videoRow(v={},list=$('#videos'),first=false){const d=document.createElement('div');d.className='grid panel source-row';d.innerHTML='<strong class="source-order"></strong>'+select('provider','Proveedor',sourceProvider(v),providers)+field('url','Ruta o enlace del vídeo',v.url,'text')+'<button type="button" class="sub source-primary"></button><button type="button" class="sub source-remove"></button>';d.querySelector('.source-remove').onclick=()=>{d.remove();updateSources(list);writer.changed()};d.querySelector('.source-primary').onclick=()=>{list.prepend(d);updateSources(list);writer.changed()};videoControls(d,async video=>{d.querySelector('[name=provider]').value='r2';d.querySelector('[name=url]').value=video.url;if(d===list.firstElementChild&&video.duration_seconds){const duration=list.closest('.episode-card')?.querySelector('[name=duration]')||f.querySelector('.panel [name=duration]');duration.value=videoDurationLabel(video.duration_seconds)}writer.changed();return writer.flush()},()=>d.querySelector('[name=url]').value);if(first)list.prepend(d);else list.append(d);updateSources(list)}
if(f.elements.vertical?.checked)$('#addepisode').textContent='+ Episodio vertical';
function updateIntroFields(scope){
 for(const input of scope.querySelectorAll('[name=intro_start],[name=intro_duration]')){
  input.closest('label').hidden=!!f.elements.vertical?.checked;
  input.disabled=!!f.elements.vertical?.checked;
 }
}
updateIntroFields(f.querySelector('.panel'));
function updateEpisodeFormat(card){
 updateIntroFields(card);
 const seriesVertical=!!f.elements.vertical?.checked;
 card.classList.toggle('vertical-series-episode',seriesVertical);
 const horizontal=card.querySelector('[name=horizontal_episode]');
 if(horizontal)horizontal.closest('label').hidden=!seriesVertical;
 const input=card.querySelector('[name=original_air_date]');
 if(input)input.closest('label').hidden=!seriesVertical;
 const preview=card.querySelector('.episode-preview');
 if(!preview.querySelector('img'))preview.textContent='16:9';
}
f.elements.vertical?.addEventListener('change',()=>{
 updateIntroFields(f.querySelector('.panel'));
 $('#addepisode').textContent=f.elements.vertical.checked?'+ Episodio vertical':'+ Episodio';
 for(const card of $('#episodes').children)updateEpisodeFormat(card);
});
function episodeRow(e={}){
 e={...e,featured:!!e.featured||/^[✪★☆⭐🌟]+\s*/u.test(e.title||""),title:(e.title||"").replace(/^[✪★☆⭐🌟]+\s*/u,"")};
 let d=document.createElement('details');d.className='episode-card';d.open=!e.id;d.dataset.id=e.id||crypto.randomUUID();d.dataset.season=e.season||1;d.dataset.persisted=e.id?'1':'';
 let next=Math.max(0,...[...$('#episodes').querySelectorAll('[name=number]')].map(x=>Math.floor(parseFloat(x.value)||0)))+1;
 let photo=db.art.find(a=>a.episode_id===e.id&&a.kind==='backdrop')?.url||'';
 d.innerHTML='<summary><span class="episode-number">'+(e.number||next)+'</span><strong>'+esc(e.title||'Nuevo episodio')+'</strong><small>'+esc(statuses.find(x=>x[0]===visibilityValue(e))?.[1])+'</small><span class="episode-featured-mark" '+(e.featured?'':'hidden')+' role="img" aria-label="Destacado">'+ico('featured')+'</span>'+ico('down')+'</summary><div class="episode-fields"><div class="grid">'+field('number','Número de episodio',e.number_label||e.number||next)+field('title','Título del episodio',e.title)+publicationSettings(e)+(t.category==='series'?'<label><span><input type="checkbox" name="horizontal_episode" '+(e.horizontal_episode?'checked':'')+'> Episodio horizontal (16:9)</span></label>':'')+field('duration','Duración',e.duration)+(t.category==='series'?field('original_air_date','Fecha de emisión original',e.original_air_date||'','date')+field('intro_start','Inicio de la intro (segundos)',e.intro_start??'','number')+field('intro_duration','Duración especial de intro (segundos)',e.intro_duration??'','number'):'')+'</div><label class="episode-featured-option"><input type="checkbox" name="featured" '+(e.featured?'checked':'')+'> Episodio destacado</label><label>Sinopsis<textarea name="description">'+esc(e.description)+'</textarea></label><div class="episode-image"><div class="episode-preview"></div><div>'+field('episode_backdrop','Imagen horizontal (16:9)',photo,'url')+'<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" class="episode-file"><button type="button" class="sub episode-upload">Subir / sustituir en R2</button><button type="button" class="sub episode-cover-remove">Quitar portada</button></div></div><div class="episode-sources"></div><button type="button" class="sub episode-add-source">'+ico('plus')+' Añadir enlace</button><button type="button" class="danger episode-remove">'+(e.id?'Archivar episodio':'Quitar episodio')+'</button></div>';
 $('#episodes').append(d);const sources=d.querySelector('.episode-sources');uniqueSources(db.videos.filter(v=>v.episode_id===e.id).sort((a,b)=>a.priority-b.priority)).forEach(v=>videoRow(v,sources));if(!sources.children.length)videoRow({},sources);d.querySelector('.episode-add-source').onclick=()=>{videoRow({},sources,!Array.from(sources.children).some(x=>x.querySelector('[name=provider]').value==='r2'));writer.changed()};
 let st=d.querySelector('[name=status]'),dt=d.querySelector('[name=publish_at]'),title=d.querySelector('[name=title]'),number=d.querySelector('[name=number]'),url=d.querySelector('[name=episode_backdrop]');
 d.querySelectorAll('[name=intro_start],[name=intro_duration]').forEach(intro=>{intro.min=0;intro.step='any';if(intro.name==='intro_duration')intro.placeholder='Usar duración de la serie'});title.required=true;number.required=true;number.pattern='[1-9][0-9]*(?:[.,][0-9]+)?(?: +\\p{L}[^\\p{C}]{0,29})?';number.title='Ejemplos: 5, 5.1 o 5 Live';
 const featured=d.querySelector('[name=featured]');let sync=()=>{d.querySelector('.episode-featured-mark').hidden=!featured.checked;dt.closest('.publication-fields').hidden=!isScheduled(st.value);dt.required=isScheduled(st.value);d.querySelector('summary strong').textContent=studioEpisodeLabel({title_id:t.id,number:number.value,title:title.value||(t.id==='summer-sound-4'?'Nueva actuación':'Nuevo episodio')});d.querySelector('summary .episode-number').hidden=true;d.querySelector('summary small').textContent=statuses.find(x=>x[0]===st.value)?.[1]||st.value;let preview=d.querySelector('.episode-preview');preview.replaceChildren();if(/^https?:\/\//.test(url.value)){let img=document.createElement('img');img.src=url.value;img.alt='Vista previa del episodio';preview.append(img)}updateEpisodeFormat(d);
 const air=d.querySelector('[name=original_air_date]');
 if(air){
  const day=st.value==='published'?'el día de publicación':dt.value?dt.value.split('-').reverse().join('/'):'la fecha programada';
  air.closest('label').firstChild.textContent='Fecha de emisión original';
  let hint=air.parentElement.querySelector('small');
  if(!hint){hint=document.createElement('small');air.after(hint)}
  hint.textContent='Si se deja vacía, se usará '+day+'.';
 }
};
 d.querySelector('[name=horizontal_episode]')?.addEventListener('change',()=>updateEpisodeFormat(d));
 [st,dt,title,number,url,featured].forEach(x=>x.addEventListener('input',sync));sync();
 d.querySelector('.episode-remove').onclick=async()=>{if(!d.dataset.persisted){d.remove();writer.changed();return}if(await confirmStudio('¿Archivar el episodio?','Dejará de aparecer en NVA Play al guardar.','Archivar')){st.value='archived';sync();d.open=false;writer.changed()}};
 artworkControls(d.querySelector('.episode-cover-remove'),url,sync,()=>writer);d.querySelector('.episode-cover-remove').onclick=()=>{url.value='';d.querySelector('.episode-file').value='';d.querySelector('.episode-upload').updateUpload();sync();writer.changed()};
 d.querySelector('.episode-upload').onclick=async ev=>{let b=ev.currentTarget,file=d.querySelector('.episode-file').files[0];if(!file)return notice('Selecciona una imagen');if(file.size>10*1024*1024)return notice('Máximo 10 MB');b.dataset.uploading='1';b.updateUpload();try{url.value=(await api(await webpUpload(file,true),'/api/studio/upload')).url;d.querySelector('.episode-file').value='';sync();writer.changed()}catch(e){notice(e.message)}finally{delete b.dataset.uploading;b.updateUpload()}};
 visibility()
}
const trailerRow=$('#trailerrow'),addTrailer=$('#addtrailer');trailerRow.innerHTML='<div class="grid panel">'+field('trailer_url','Enlace al tráiler',t.trailer_url,'text')+(t.trailer_duration_seconds?'<small>Duración real: '+Math.floor(t.trailer_duration_seconds/60)+' min. '+Math.round(t.trailer_duration_seconds%60)+' s</small>':'')+'<button type="button" class="sub source-remove">Quitar tráiler</button></div>';function toggleTrailer(show){trailerRow.hidden=!show;addTrailer.hidden=show}toggleTrailer(!!t.trailer_url);addTrailer.onclick=()=>{toggleTrailer(true);f.elements.trailer_url.focus()};trailerRow.querySelector('button').onclick=()=>{f.elements.trailer_url.value='';trailerRow.querySelector('small')?.remove();toggleTrailer(false);f.elements.trailer_url.dispatchEvent(new Event('input',{bubbles:true}))};videoControls(trailerRow.firstElementChild,async video=>{f.elements.trailer_url.value=video.url;let duration=trailerRow.querySelector('small');if(!duration){duration=document.createElement('small');trailerRow.querySelector('.video-source-controls').before(duration)}duration.textContent=video.duration_seconds?'Duración real: '+videoDurationLabel(video.duration_seconds):'';writer.changed();return writer.flush()},()=>f.elements.trailer_url.value);uniqueSources(videos).forEach(v=>videoRow(v));if(!$('#videos').children.length&&type.value!=='series')videoRow({});episodes.forEach(episodeRow);$('#addvideo').onclick=()=>{const list=$('#videos');videoRow({},list,![...list.children].some(x=>x.querySelector('[name=provider]').value==='r2'));writer.changed()};$('#addepisode').onclick=()=>{episodeRow();writer.changed()};f.querySelectorAll('[data-send]').forEach(b=>b.onclick=async()=>{let file=f.querySelector('[data-upload="'+b.dataset.send+'"]').files[0];if(!file)return notice('Selecciona una imagen');if(file.size>10*1024*1024)return notice('Máximo 10 MB');b.dataset.uploading='1';b.updateUpload();try{let result=await api(await webpUpload(file,true),'/api/studio/upload');f.elements[b.dataset.send].value=result.url;f.querySelector('[data-upload="'+b.dataset.send+'"]').value='';showCover();writer.changed()}catch(e){notice(e.message)}finally{delete b.dataset.uploading;b.updateUpload()}});
f.querySelectorAll('[name=intro_duration],[name=intro_start]').forEach(el=>{el.min=0;el.step='any'});
const normalizeVideo=v=>{const url=String(v.url||'').trim();return {...v,provider:v.provider||'r2',url:v.provider==='r2'&&url&&!/^[a-z][a-z0-9+.-]*:/i.test(url)?'r2://'+url.replace(/^\/+/, ''):url}};
const read=d=>Object.fromEntries([...d.querySelectorAll('input[name]:not(:disabled),select[name]:not(:disabled),textarea[name]:not(:disabled)')].map(el=>[el.name,el.type==='checkbox'?Number(el.checked):el.type==='number'?(el.value===''?null:Number(el.value)):el.value]));
const editorId=t.id||crypto.randomUUID();
const snapshot=()=>{let title=read(f.querySelector('.panel'));title.id=editorId;title.score=title.score===''?null:Number(title.score);title.trailer_url=f.elements.trailer_url.value;title.catalog_position=Number(title.catalog_position);title.genre=[...selectedGenres].join(', ');normalizeSchedule(title,true);const episodeNodes=[...$('#episodes').children];return {kind:'title',title,art:{backdrop:f.elements.backdrop.value},videos:uniqueSources([...$('#videos').children].map(d=>normalizeVideo(read(d)))),episodes:title.category!=='movie'?episodeNodes.map(d=>{let e=read(d);const number=e.number.trim().replace(/^(\d+),(\d+)/,'$1.$2');e.number_label=number.includes(' ')?number:'';e.number=Number(number.split(' ')[0]);normalizeSchedule(e);const videos=uniqueSources([...d.querySelector('.episode-sources').children].map(x=>normalizeVideo(read(x))));return {...e,...(videos[0]||{url:'',provider:'r2'}),videos,season:Number(d.dataset.season||1),id:d.dataset.id}}):[]};};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
let baseline=t.id?snapshot():null,editorSaved=false;
const writer=autoWriter(async()=>{const current=snapshot(),title=current.title,episodeNodes=[...$('#episodes').children];
 for(const item of [{...title,videos:current.videos},...current.episodes]){
  const saved=item.id===title.id?baseline?.title:baseline?.episodes.find(e=>e.id===item.id);
  if(item.status==='scheduled'&&item.publish_at&&Date.parse(item.publish_at)<=Date.now()&&
     (saved?.status!=='scheduled'||saved.publish_at!==item.publish_at)){
   throw Error('La fecha de publicación de '+item.title+' ya pasó. Revisa el año y la hora.');
  }
  if(item.status==='scheduled'&&!item.publish_at)throw Error('Selecciona el día de publicación de '+item.title+'.');
  if(!item.simultaneous)continue;
  if(!item.publish_at||item.upcoming||!item.videos[0]?.url?.startsWith('r2://'))throw Error('Estreno simultáneo de '+item.title+' — selecciona fecha y usa un vídeo principal de R2. Para series, programa cada episodio.');
 }
 const patch={kind:'titlePatch',title:baseline?{id:title.id,...Object.fromEntries(Object.entries(title).filter(([k,v])=>!same(v,baseline.title[k])))}:title};
 if(!baseline||!same(current.art,baseline.art))patch.art=current.art;
 if(!baseline||!same(current.videos,baseline.videos))patch.videos=current.videos;
 patch.episodes=current.episodes.filter(e=>!baseline||!same(e,baseline.episodes.find(x=>x.id===e.id))).map(e=>{const prev=baseline?.episodes.find(x=>x.id===e.id),out={...e};if(!current.title.vertical||e.original_air_date===(prev?.original_air_date||''))delete out.original_air_date;
 if(prev&&same(e.videos,prev.videos))delete out.videos;if(prev&&same(e.episode_backdrop,prev.episode_backdrop))delete out.episode_backdrop;return out});
 if(!baseline||!same(current,baseline)){await api(patch);baseline=current;editorSaved=true;}
 t.id=editorId;content.querySelector('.toolbar h1').textContent=title.title;episodeNodes.forEach(d=>{if(current.episodes.some(e=>e.id===d.dataset.id))d.dataset.persisted='1'});},()=>{const el=[...f.elements].find(x=>{
 if(!x.willValidate||x.validity.valid||x.closest('[hidden]'))return false;
 if(x.validity.typeMismatch&&x.type==='url'&&x.value===x.defaultValue)return false;
 return true;
 });if(!el){const trailer=f.elements.trailer_url;const value=trailer.value.trim();if(value&&value!==trailer.defaultValue&&!/^r2:\/\/.+/i.test(value)){try{const url=new URL(value);if(!['http:','https:'].includes(url.protocol))throw Error()}catch{return 'Completa o corrige: Enlace al tráiler (usa una ruta R2 o un enlace HTTP/HTTPS)'}}return true;}const label=el.closest('label')?.childNodes[0]?.textContent?.trim()||el.name||'Campo';const ep=el.closest('.episode-card');return 'Completa o corrige: '+(ep?'Episodio '+(ep.querySelector('[name=number]')?.value||'')+' · ':'')+label+' ('+el.validationMessage+')'},msg=>{notice(msg);saveStatus.textContent=msg});
const saveStatus=document.createElement('span');
f.addEventListener('input',e=>{if(e.target.name&&e.target.type!=='file')writer.changed()});
f.addEventListener('invalid',e=>{let d=e.target.closest('details');if(d)d.open=true},true);
f.onsubmit=async e=>{e.preventDefault();writer.changed();await writer.flush()};
$('#save-now').onclick=()=>{if(activeWriter!==writer){if(activeWriter?.dirty())return activeWriter.flush();return saveState('Todos los cambios guardados')}if(!t.id&&!writer.dirty())writer.changed();return writer.flush()};
const accessPanel=productionAccessPanel(()=>({id:t.id,publicPlayback:f.elements.public_playback.checked,hasChanges:writer.dirty()}),()=>writer.flush());
f.elements.backdrop.closest('.panel').before(accessPanel);
f.elements.public_playback.addEventListener('change',()=>{if(accessPanel.open)void accessPanel.load()});
leaveCatalog=async()=>{
 await accessPanel.pending();
 if(await writer.flush()){
  if(editorSaved){try{await refresh();editorSaved=false}catch(e){notice('No se pudo actualizar el catálogo: '+e.message);return false}}
  return true;
 }
 return false;
};
}

function productionAccessPanel(getProduction,saveProduction){
 const panel=document.createElement('details');
 panel.className='panel production-access';
 panel.innerHTML='<summary class="studio-disclosure">'+ico('down')+'<span>Acceso de usuarios</span></summary><p class="production-access-status" role="status"></p>'+
  '<div class="production-access-body"><div class="production-access-toolbar"><button type="button" class="sub" data-access-picker-toggle aria-expanded="false" aria-controls="production-access-picker" hidden>'+
  ico('plus')+'Añadir cuentas</button></div>'+
  '<section class="production-access-picker" id="production-access-picker" aria-label="Añadir cuentas" hidden>'+
  '<label class="account-search">Buscar cuentas<span class="account-search-field"><input type="search" placeholder="Nombre o usuario"><button type="button" class="search-clear" aria-label="Borrar búsqueda" hidden>×</button></span></label>'+
  '<div class="production-access-candidates"></div></section><div class="production-access-list"></div></div>';
 const status=panel.querySelector('[role=status]'),body=panel.querySelector('.production-access-body');
 const list=panel.querySelector('.production-access-list'),picker=panel.querySelector('.production-access-picker');
 const candidates=picker.querySelector('.production-access-candidates'),search=picker.querySelector('input');
 const toggle=panel.querySelector('[data-access-picker-toggle]');
 const pending=new Map();
 let users=new Map(),pinnedRanks=new Map(),production,loading=false,loadAgain=false;
 const hasAccess=user=>production.publicPlayback||user.role==='admin'||user.access==null||user.access.includes(production.id);
 const editableUsers=()=>[...users.values()].filter(user=>user.role!=='guest')
  .sort((a,b)=>(pinnedRanks.get(a.id)??users.size)-(pinnedRanks.get(b.id)??users.size));
 const accountAccessRow=user=>{
  const allowed=hasAccess(user);
  const automatic=production.publicPlayback?'Producción pública':user.role==='admin'?'Acceso por rol':'';
  const label=allowed?'Quitar acceso':'Añadir acceso';
  const context=users.get(user.guest_parent_id)?.display_name;
  const pin=pinnedRanks.has(user.id)?'<span class="production-access-pin" role="img" aria-label="Cuenta fijada" title="Cuenta fijada">'+accountPinIcon+'</span>':'';
  return '<div class="entry account-entry production-access-entry">'+accountIdentity(user,context)+pin+
   (automatic?'<small class="production-access-automatic">'+automatic+'</small>':
    '<button type="button" class="sub" data-access-user="'+esc(user.id)+'" aria-label="'+
    label+' a '+esc(accountLabel(user))+'" '+(pending.has(user.id)?'disabled':'')+'>'+label+'</button>')+'</div>';
 };
 const empty=message=>'<p class="production-access-empty">'+message+'</p>';
 function renderCandidates(){
  if(!production||picker.hidden)return;
  const query=normalizeAccountSearch(search.value.trim());
  const available=editableUsers().filter(user=>!hasAccess(user));
  const results=available.filter(user=>matchesAccount(user,query)||
   normalizeAccountSearch(users.get(user.guest_parent_id)?.display_name||'').includes(query));
  candidates.innerHTML=results.length?results.map(accountAccessRow).join(''):
   empty(available.length?'No hay cuentas que coincidan.':'Todas las cuentas tienen permiso.');
 }
 function setPickerOpen(open){
  picker.hidden=!open;
  toggle.setAttribute('aria-expanded',String(open));
  if(open){renderCandidates();search.focus()}
 }
 toggle.onclick=()=>{if(!loading&&production)setPickerOpen(picker.hidden)};
 configureAccountSearch(search,renderCandidates);
 search.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault()});
 picker.addEventListener('keydown',event=>{
  if(event.key!=='Escape')return;
  event.preventDefault();
  setPickerOpen(false);
  toggle.focus();
 });
 function renderAccess(){
  const entries=editableUsers().filter(hasAccess);
  list.innerHTML=entries.length?entries.map(accountAccessRow).join(''):empty('Todavía no hay cuentas con permiso.');
  toggle.hidden=production.publicPlayback;
  if(production.publicPlayback)setPickerOpen(false);
  renderCandidates();
 }
 panel.pending=()=>Promise.all(pending.values());
 panel.load=async()=>{
  if(loading){loadAgain=true;return}
  loading=true;
  body.inert=true;
  if(!pending.size)status.textContent='Cargando cuentas…';
  try{
   await panel.pending();
   list.replaceChildren();
   const draft=getProduction();
   if(!draft.id){status.textContent='Guarda la producción para gestionar el acceso.';return}
   if(draft.hasChanges)status.textContent='Guardando los ajustes de la producción…';
   if(!await saveProduction()){status.textContent='Guarda los cambios de la producción para gestionar el acceso.';return}
   status.textContent='Cargando cuentas…';
   const data=await api(null,'/api/studio/accounts');
   if(!panel.isConnected)return;
   users=new Map(data.users.map(user=>[user.id,user]));
   pinnedRanks=new Map(readPinnedAccounts(data.users.filter(user=>!user.guest_parent_id))
    .map((id,index)=>[id,index]));
   production=getProduction();
   renderAccess();
   status.textContent=production.publicPlayback?'La producción es pública.':'';
  }catch(error){status.textContent=error.message}
  finally{
   if(!list.childElementCount){toggle.hidden=true;setPickerOpen(false)}
   body.inert=false;
   loading=false;
   if(loadAgain&&panel.isConnected){loadAgain=false;void panel.load()}
  }
 };
 panel.ontoggle=()=>{if(panel.open)void panel.load();else setPickerOpen(false)};
 body.onclick=event=>{
  const button=event.target.closest('[data-access-user]');
  if(!button||button.disabled||loading)return;
  const user=users.get(button.dataset.accessUser);
  const allowed=!hasAccess(user);
  const hadFocus=document.activeElement===button;
  button.disabled=true;
  status.textContent='Guardando acceso…';
  let saved=false;
  const request=api({action:'set-production-access',id:user.id,title:production.id,allowed},'/api/studio/accounts')
   .then(({access})=>{user.access=access;saved=true;status.textContent='Acceso guardado.'})
   .catch(error=>{status.textContent=error.message})
   .finally(()=>{
    pending.delete(user.id);
    button.disabled=false;
    const restoreFocus=hadFocus&&(document.activeElement===button||document.activeElement===document.body);
    const current=document.activeElement.closest('[data-access-user]');
    if(saved||!button.isConnected)renderAccess();
    if(current&&current!==button&&!current.isConnected){
     [...body.querySelectorAll('[data-access-user]')].find(item=>item.dataset.accessUser===current.dataset.accessUser)?.focus({preventScroll:true});
    }else if(restoreFocus){
     const replacement=button.isConnected?button:allowed&&!picker.hidden
      ?candidates.querySelector('[data-access-user]:not(:disabled)')||search:toggle;
     replacement.focus({preventScroll:true});
    }
   });
  pending.set(user.id,request);
 };
 return panel;
}

function localModePanel(){
 const panel=document.createElement('section');panel.className='panel local-mode-panel';
 panel.innerHTML='<div><h2>Modo de bajo consumo</h2><p>Conserva catálogo y parrilla en el dispositivo. Las cuentas y el progreso siguen sincronizados.</p></div><div class="local-mode-actions"><label class="local-mode-toggle"><input type="checkbox" disabled><span>Servidor en modo local</span></label><button class="sub" type="button" hidden disabled>Actualizar datos locales</button></div>';
 const input=panel.querySelector('input'),button=panel.querySelector('button');
 const sync=(busy=false)=>{input.disabled=busy;button.hidden=!input.checked;button.disabled=busy||!input.checked};
 api(null,'/api/studio/local-mode').then(mode=>{input.checked=mode.enabled;sync()}).catch(e=>{panel.querySelector('p').textContent='No disponible: '+e.message});
 input.onchange=async()=>{const desired=input.checked;sync(true);try{await api({enabled:desired},'/api/studio/local-mode');notice(desired?'Modo local activado':'Modo local desactivado')}catch(e){input.checked=!desired;notice(e.message)}finally{sync()}};
 button.onclick=async()=>{if(input.disabled||!input.checked)return;sync(true);button.textContent='Actualizando…';try{await api({enabled:true},'/api/studio/local-mode');notice('Nueva versión publicada. Se descargará al volver a abrir NVA Play.')}catch(e){notice(e.message)}finally{button.textContent='Actualizar datos locales';sync()}};
 return panel;
}
function sections(){
 let rows=db.sections.map(s=>({...s,items:db.items.filter(i=>i.section_id===s.id).map(i=>i.title_id)})),dirty=false,drag=null,saving=false;
 
 if(!rows.some(s=>s.id==='collection'))rows.splice(rows.findIndex(s=>s.id==='hero')===0?1:0,0,{id:'collection',name:'Mi lista',visible:1,items:[]});if(!rows.some(s=>s.id==='continue-watching')){const list=rows.splice(rows.findIndex(s=>s.id==='collection'),1)[0];rows.splice(rows[0]?.id==='hero'?1:0,0,{id:'continue-watching',name:'Seguir viendo',visible:1,items:[]},list);}
 const titles=db.titles.filter(t=>t.status!=='archived'),byId=new Map(db.titles.map(t=>[t.id,t]));

 document.querySelectorAll('[data-category]').forEach(b=>b.classList.remove('active'));$('#sections').classList.add('active');
 const btn=(label,icon,fn,cls='sub')=>{let b=document.createElement('button');b.type='button';b.className=cls;b.innerHTML=(icon?ico(icon):'')+'<span>'+esc(label)+'</span>';b.setAttribute('aria-label',label||icon);b.onclick=fn;return b};
 function changed(){dirty=true;draw();writer.changed()}
 const writer=autoWriter(async()=>{await api({kind:'sections',sections:rows});await refresh();dirty=false},()=>true,msg=>{notice(msg);const el=$('#homesave span');if(el)el.textContent=msg});
 leaveCatalog=()=>writer.flush();
 function handle(kind,id,group){let h=document.createElement('span');h.className='drag-handle';h.draggable=true;h.tabIndex=0;h.title='Arrastrar para ordenar';h.innerHTML=ico('grip');h.ondragstart=e=>{drag={kind,id,group};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',id);e.stopPropagation()};h.ondragend=()=>{drag=null;document.querySelectorAll('.drop-target').forEach(x=>x.classList.remove('drop-target'))};return h}
 function target(el,kind,fn){el.ondragover=e=>{if(drag?.kind!==kind)return;e.preventDefault();e.stopPropagation();el.classList.add('drop-target')};el.ondragleave=()=>el.classList.remove('drop-target');el.ondrop=e=>{if(drag?.kind!==kind)return;e.preventDefault();e.stopPropagation();el.classList.remove('drop-target');let d=drag;drag=null;fn(d)}}
 function reorder(items,from,to){if(from<0||from===to)return;let [x]=items.splice(from,1);items.splice(to,0,x);changed()}
 function orderSelect(items,index){return orderArrows(items,index,changed)}
 function dialog(s){let d=document.createElement('dialog');d.className='studio-dialog';d.innerHTML='<form method="dialog"><h2>'+(s?'Editar colección':'Nueva colección')+'</h2><label>Nombre<input name="name" required value="'+esc(s?.name||'')+'"></label><label><span><input name="visible" type="checkbox" '+(!s||s.visible?'checked':'')+'> Visible en NVA Play</span></label><div class="line dialog-actions"><button value="cancel" class="sub" formnovalidate>Cancelar</button><button value="save">Guardar</button></div></form>';document.body.append(d);d.onclose=()=>{if(d.returnValue==='save'){let f=d.querySelector('form'),name=f.elements.name.value.trim();if(name){if(s){s.name=name;s.visible=+f.elements.visible.checked}else rows.push({id:crypto.randomUUID(),name,visible:+f.elements.visible.checked,items:[]});changed()}}d.remove()};d.showModal()}
 function transfer(d,to,index){let from=d.group;if(from===to){let old=to.items.indexOf(d.id);if(old<0)return;to.items.splice(old,1);if(old<index)index--;to.items.splice(index,0,d.id)}else{if(to.items.includes(d.id)||['collection','continue-watching'].includes(to.id))return;let old=from.items.indexOf(d.id);if(old<0)return;from.items.splice(old,1);to.items.splice(index,0,d.id)}changed()}
 function draw(){content.innerHTML='<div class="page-title"><div><div class="kicker">PLATAFORMA</div><h1>'+ico('home')+' Inicio</h1><p>Ordena las colecciones y sus producciones arrastrándolas.</p></div><div class="line" id="homeactions"></div></div><div id="homegroups"></div><div class="savebar catalog-save" id="homesave"></div>';$('#homegroups').before(localModePanel());$('#homeactions').append(btn('Nueva colección','plus',()=>dialog(null),'primary'));if(!rows.some(s=>s.id==='hero'))$('#homeactions').append(btn('Añadir carrusel','plus',()=>{rows.unshift({id:'hero',name:'Carrusel principal',visible:1,items:[]});changed()}));if(!rows.some(s=>s.id==='collection'))$('#homeactions').append(btn('Añadir Mi lista','plus',()=>{rows.push({id:'collection',name:'Mi lista',visible:1,items:[]});changed()}));
 rows.forEach((s,i)=>{let p=document.createElement('section');p.className='catalog-section';let head=document.createElement('div');head.className='catalog-section-head';head.append(handle('section',s.id,s));let label=document.createElement('div');label.className='section-name';label.innerHTML='<h2>'+esc(s.name)+'</h2><small>'+(s.id==='continue-watching'?'Progreso automático':s.id==='collection'?'Lista personalizada':s.id==='hero'?s.items.length+' destacados':s.items.length+' producciones')+(!s.visible?' · Oculta':'')+'</small>';head.append(label);let actions=document.createElement('div');actions.className='line';actions.append(orderSelect(rows,i));if(s.id!=='continue-watching')actions.append(btn('Editar','edit',()=>dialog(s)),btn('Eliminar','trash',async()=>{if(await confirmStudio('¿Eliminar la colección del inicio?','Sus producciones se conservarán.')){rows.splice(i,1);changed()}},'danger'));head.append(actions);p.append(head);target(head,'section',d=>reorder(rows,rows.findIndex(x=>x.id===d.id),i));let body=document.createElement('div');body.className='catalog-section-body';
 if(s.id==='continue-watching')body.innerHTML='<p class="catalog-empty">Se muestra automáticamente el progreso de cada espectador. Solo puedes cambiar su posición.</p>';else if(s.id==='collection')body.innerHTML='<p class="catalog-empty">Se muestra automáticamente la lista de cada espectador.</p>';else{
 s.items.forEach((id,j)=>{let t=byId.get(id);if(!t)return;let r=document.createElement('div');r.className='catalog-production';r.append(handle('title',id,s));let thumb=document.createElement('div');thumb.className='catalog-thumb';let art=db.art.find(a=>a.title_id===id&&a.kind==='backdrop');if(art&&/^https?:\/\//.test(art.url)){let img=document.createElement('img');img.src=art.url;img.alt='';thumb.append(img)}else thumb.innerHTML=ico(t.category);r.append(thumb);let name=document.createElement('div');name.className='production-name';name.innerHTML='<strong>'+esc(t.title)+'</strong><small>'+esc(types[t.category]||t.category)+'</small>';r.append(name);let act=document.createElement('div');act.className='production-actions';act.append(orderSelect(s.items,j),btn('Editar','edit',async()=>{if(!await writer.flush())return;edit(db.titles.find(x=>x.id===id),true)}),btn('Quitar','trash',()=>{s.items.splice(j,1);changed()}));r.append(act);target(r,'title',d=>transfer(d,s,j));body.append(r)});if(!body.children.length)body.innerHTML='<p class="catalog-empty">Añade o arrastra producciones aquí.</p>';target(body,'title',d=>transfer(d,s,s.items.length));let add=document.createElement('select');add.className='home-add';add.innerHTML='<option value="">+ Añadir producción…</option>'+titles.filter(t=>!s.items.includes(t.id)).map(t=>'<option value="'+esc(t.id)+'">'+esc(t.title)+'</option>').join('');add.onchange=()=>{if(add.value){s.items.push(add.value);changed()}};body.append(add)}
 p.append(body);$('#homegroups').append(p)});let status=document.createElement('span');status.textContent=dirty?'Cambios pendientes de guardar':'Distribución guardada';$('#homesave').append(status,btn('Guardar distribución','',async()=>{await writer.flush()},'primary'))}
 draw()
}
document.querySelectorAll('[data-category]').forEach(b=>b.onclick=async()=>{if(!await leaveCatalog())return;category=b.dataset.category;studioScroll();$('#sections').classList.remove('active');document.querySelectorAll('[data-category]').forEach(x=>x.classList.toggle('active',x===b));catalog()});$('#sections').onclick=async()=>{if(await leaveCatalog()){leaveCatalog=()=>true;studioScroll();sections(false)}};


const accountColors=["#475569", "#dc2626", "#a05c32", "#ea580c", "#db2777", "#7c3aed", "#344e79", "#38a5e8", "#0d9488", "#15803d", "#65a30d", "#ffbf00"];
async function accounts(){
 resetSave();leaveCatalog=()=>true;
 $('#sections').classList.remove('active');document.querySelectorAll('[data-category]').forEach(b=>b.classList.toggle('active',b.dataset.category==='accounts'));
 content.innerHTML='<h1>Cuentas</h1><p>Cargando usuarios…</p>';
 try{
  const {users:allUsers}=await api(null,'/api/studio/accounts');
  if(category!=='accounts')return;
  const byId=new Map(allUsers.filter(user=>!user.guest_parent_id).map(user=>[user.id,user]));
  const order=accountOrder(allUsers);
  const {pinned,unpinned}=order;
  content.innerHTML=accountToolbar('list')+'<label class="account-search">Buscar cuentas<span class="account-search-field"><input type="search" id="account-search" placeholder="Nombre o usuario"><button type="button" class="search-clear" aria-label="Borrar búsqueda" hidden>×</button></span></label><p id="account-no-results" role="status" hidden>No hay cuentas que coincidan.</p><div class="panel" id="account-list"></div>';
  const list=$('#account-list');
  const search=$('#account-search');
  const applyFilter=()=>{
   const query=normalizeAccountSearch(search.value.trim());
   let matches=0;
   for(const entry of list.querySelectorAll('[data-account-id]')){
    const visible=matchesAccount(byId.get(entry.dataset.accountId),query);
    entry.hidden=!visible;
    if(visible)matches++;
   }
   $('#account-no-results').hidden=!query||matches>0;
  };
  function renderAccounts(){
   const pinnedSet=new Set(pinned);
   const ordered=order.ids().filter(id=>byId.has(id)).map(id=>byId.get(id));
   list.innerHTML=ordered.length?ordered.map(user=>accountRow(user,pinnedSet.has(user.id))).join(''):'<p>Aún no hay cuentas.</p>';
   applyFilter();
  }
  list.onclick=event=>{
   const button=event.target.closest('button');
   const id=button?.closest('[data-account-id]')?.dataset.accountId;
   const user=byId.get(id);
   if(!user)return;
   if(button.hasAttribute('data-account-pin')){
    const from=order.group(id),to=from===pinned?unpinned:pinned;
    from.splice(from.indexOf(id),1);
    to.push(id);
    order.save();
    renderAccounts();
    [...list.querySelectorAll('[data-account-pin]')].find(item=>item.closest('[data-account-id]').dataset.accountId===id)?.focus();
   }else if(button.hasAttribute('data-user')){
    if(user.role==='guest')void openGuestAccount(id);
    else editAccount(user);
   }
  };
  bindAccountOrdering(list,order,renderAccounts);
  configureAccountSearch(search,applyFilter);
  bindAccountViews('list',()=>showAccountPermissions(allUsers,order));
  $('#send-notification').onclick=()=>openNotificationComposer(allUsers,pinned);
  $('#active-notifications').onclick=openActiveNotifications;
  $('#script-access').onclick=openScriptAccess;
  $('#new-account').onclick=()=>editAccount({username:'',display_name:'',color:'#ffbf00',active:1,access:null});
  renderAccounts();
 }catch(error){content.innerHTML='<h1>Cuentas</h1><p>'+esc(error.message||'No se pudo cargar')+'</p>'}
}
function accountToolbar(view){
 return `<div class="toolbar account-toolbar">
  <div class="accounts-heading"><h1>Cuentas</h1><div class="account-heading-tools">
   <button type="button" class="sub" id="script-access">${ico('script')}Acceso a NVA Script</button>
   ${view==='list'?'<button type="button" id="new-account">+ Nueva cuenta</button>':''}
  </div></div>
  <div class="account-view-options" role="group" aria-label="Vista de Cuentas">
    <button type="button" class="sub" data-account-view="list" aria-pressed="${view==='list'}">${ico('list')}Lista</button>
    <button type="button" class="sub" data-account-view="table" aria-pressed="${view==='table'}">${ico('table')}Tabla</button>
  </div>
  <div class="account-notification-tools">
   <button type="button" class="sub" id="send-notification">${ico('send')}Enviar notificación</button>
   <button type="button" class="sub" id="active-notifications"><svg class="studio-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8h16v12H4zM3 4h18v4H3zM10 12h4"/></svg>Mensajes activos</button>
  </div></div>`;
}
async function openScriptAccess(){
 const dialog=document.createElement('dialog');
 dialog.className='studio-active-notifications script-access-dialog';
 dialog.setAttribute('aria-labelledby','script-access-title');
 dialog.innerHTML=`<div class="studio-active-notifications-heading"><h2 id="script-access-title">Acceso a NVA Script</h2>
  <button type="button" class="sub" data-close>Cerrar</button></div>
  <p role="status">Cargando cuentas…</p>
  <div data-script-accounts hidden>
   <div data-script-granted></div>
   <details class="script-access-picker"><summary class="studio-disclosure">${ico('down')}<span>Añadir cuentas</span></summary>
    <label class="account-search">Buscar cuentas<span class="account-search-field"><input type="search" placeholder="Nombre o usuario">
     <button type="button" class="search-clear" aria-label="Borrar búsqueda" hidden>×</button></span></label>
    <div data-script-available></div>
   </details>
  </div>`;
 document.body.append(dialog);
 const close=dialog.querySelector('[data-close]'),status=dialog.querySelector('[role="status"]');
 const panel=dialog.querySelector('[data-script-accounts]');
 const granted=panel.querySelector('[data-script-granted]'),available=panel.querySelector('[data-script-available]');
 const picker=panel.querySelector('details'),search=picker.querySelector('input');
 let accounts=[],busy=false;
 const row=user=>{
  const label=user.script_access?'Quitar acceso':'Dar acceso';
  return '<div class="entry account-entry production-access-entry">'+accountIdentity(user)+
   '<button type="button" class="sub" data-script-user="'+esc(user.id)+'" aria-label="'+label+' a '+esc(accountLabel(user))+'">'+label+'</button></div>';
 };
 function renderAvailable(){
  const query=normalizeAccountSearch(search.value.trim());
  available.innerHTML=accounts.filter(user=>user.active&&!user.script_access&&matchesAccount(user,query)).map(row).join('')||
   '<p>No hay cuentas disponibles que coincidan.</p>';
 }
 function render(){
  granted.innerHTML=accounts.filter(user=>user.script_access).map(row).join('')||'<p>Ninguna cuenta tiene acceso a NVA Script.</p>';
  renderAvailable();
 }
 configureAccountSearch(search,renderAvailable);
 picker.ontoggle=()=>{if(picker.open)search.focus()};
 close.onclick=()=>dialog.close();
 dialog.addEventListener('cancel',event=>{if(busy)event.preventDefault()});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 panel.onclick=async event=>{
  const button=event.target.closest('[data-script-user]');
  const user=accounts.find(item=>item.id===button?.dataset.scriptUser);
  if(!user||busy)return;
  const allowed=!user.script_access;
  busy=true;
  close.disabled=true;
  button.disabled=true;
  status.textContent='';
  try{
   await api({action:'set-script-access',id:user.id,allowed},'/api/studio/accounts');
   user.script_access=allowed;
   render();
   status.textContent=allowed?'Acceso concedido a '+accountLabel(user)+'.':'Acceso retirado a '+accountLabel(user)+'.';
   if(picker.open)search.focus({preventScroll:true});
   else picker.querySelector('summary').focus({preventScroll:true});
  }catch(error){status.textContent=error.message||'No se pudo cambiar el acceso.'}
  finally{busy=false;close.disabled=false;button.disabled=false}
 };
 dialog.showModal();
 try{
  const {users}=await api(null,'/api/studio/accounts');
  if(!dialog.isConnected)return;
  const byId=new Map(users.filter(user=>user.role!=='guest'&&!user.guest_parent_id).map(user=>[user.id,user]));
  accounts=accountOrder(users).ids().filter(id=>byId.has(id)).map(id=>byId.get(id));
  render();
  panel.hidden=false;
  status.textContent='';
 }catch(error){status.textContent=error.message||'No se pudieron cargar las cuentas.'}
}
function bindAccountViews(view,change){
 const picker=content.querySelector('.account-view-options');
 picker.onclick=async event=>{
  const button=event.target.closest('[data-account-view]');
  if(button&&button.dataset.accountView!==view&&await leaveCatalog()){
   await change();
   content.querySelector('[data-account-view][aria-pressed="true"]')?.focus({preventScroll:true});
  }
 };
}
function accountOrder(users){
 const pinned=readPinnedAccounts(users.filter(user=>!user.guest_parent_id));
 const remaining=users.map(user=>user.id).filter(id=>!pinned.includes(id));
 let stored=[];
 try{stored=JSON.parse(localStorage.getItem('nva-studio:unpinned-accounts'))}catch{}
 const unpinned=Array.isArray(stored)?[...new Set(stored.filter(id=>remaining.includes(id)))]:[];
 unpinned.push(...remaining.filter(id=>!unpinned.includes(id)));
 return {
  pinned,unpinned,
  ids:()=>[...pinned,...unpinned],
  group:id=>pinned.includes(id)?pinned:unpinned,
  save(){
   try{
    localStorage.setItem('nva-studio:pinned-accounts',JSON.stringify(pinned));
    localStorage.setItem('nva-studio:unpinned-accounts',JSON.stringify(unpinned));
   }catch{}
  }
 };
}
function bindAccountOrdering(container,order,render){
 const accountId=element=>element?.closest('[data-account-id]')?.dataset.accountId;
 let dragged=null;
 function move(id,target,after){
  const group=order.group(id);
  if(id===target||!group.includes(id)||!group.includes(target))return;
  group.splice(group.indexOf(id),1);
  group.splice(group.indexOf(target)+Number(after),0,id);
  order.save();
  render();
 }
 container.ondragstart=event=>{
  const handle=event.target.closest('[data-account-drag]');
  if(!handle||event.target.closest('button,input')){event.preventDefault();return}
  dragged=accountId(handle);
  event.dataTransfer.effectAllowed='move';
  event.dataTransfer.setData('text/plain',dragged);
 };
 container.ondragover=event=>{
  if(!dragged||!order.group(dragged).includes(accountId(event.target)))return;
  event.preventDefault();
  event.dataTransfer.dropEffect='move';
 };
 container.ondrop=event=>{
  const target=event.target.closest('[data-account-id]');
  const id=dragged;
  dragged=null;
  if(!id||!order.group(id).includes(accountId(target)))return;
  event.preventDefault();
  const bounds=target.getBoundingClientRect();
  move(id,accountId(target),event.clientY>bounds.top+bounds.height/2);
 };
 container.ondragend=()=>{dragged=null};
 function moveOne(handle,down){
  const id=accountId(handle);
  const visible=[...container.querySelectorAll('[data-account-drag]')].filter(item=>!item.closest('[hidden]')&&order.group(id).includes(accountId(item)));
  const target=visible[visible.indexOf(handle)+(down?1:-1)];
  if(!target)return;
  move(id,accountId(target),down);
  const replacement=[...container.querySelectorAll('[data-account-drag]')].find(item=>accountId(item)===id);
  replacement?.focus({preventScroll:true});
 }
 container.onkeydown=event=>{
  if(!event.target.matches('[data-account-drag]')||!['ArrowUp','ArrowDown'].includes(event.key))return;
  event.preventDefault();
  moveOne(event.target,event.key==='ArrowDown');
 };
}
const notificationPages=new Map([['#/','Inicio'],['#/peliculas','Películas'],['#/series','Series'],['#/especiales','Especiales']]);
function notificationDestinationName(url){
 if(!url)return '';
 const titleId=/^#\/titulo\/([a-z0-9-]+)$/.exec(url)?.[1];
 if(titleId)return db.titles.find(title=>title.id===titleId)?.title||titleId;
 if(url.startsWith('#/'))return notificationPages.get(url)||url;
 try{return new URL(url).hostname}catch{return url}
}
function openActiveNotifications(){
 const dialog=document.createElement('dialog');
 dialog.className='studio-active-notifications';
 dialog.setAttribute('aria-labelledby','active-notifications-title');
 dialog.innerHTML=`<div class="studio-active-notifications-heading"><h2 id="active-notifications-title">Mensajes activos</h2>
  <button type="button" class="sub" data-close autofocus>Cerrar</button></div><p role="status">Cargando mensajes…</p>
  <button type="button" class="sub" data-retry hidden>Reintentar</button><ul></ul>`;
 document.body.append(dialog);
 const list=dialog.querySelector('ul'),status=dialog.querySelector('[role="status"]');
 const close=dialog.querySelector('[data-close]'),retry=dialog.querySelector('[data-retry]');
 let items=[],selected=null,withdrawing=false;
 const dateFormat=new Intl.DateTimeFormat('es-ES',{dateStyle:'medium',timeStyle:'short'});
 function render(){
  list.innerHTML=items.map(item=>{
   const confirming=selected===item.id;
   const date=Date.parse(item.created_at.replace(' ','T')+'Z');
   const audience=item.recipients===1?'Pendiente de leer en 1 cuenta':`Pendiente de leer en ${item.recipients} cuentas`;
   const destination=notificationDestinationName(item.url);
   return `<li data-message="${esc(item.id)}"><strong>${esc(item.title)}</strong><small>${audience}${Number.isFinite(date)?' · '+esc(dateFormat.format(date)):''}</small>
    <p>${esc(item.message)}</p>${destination?`<small>Destino: ${esc(destination)}</small>`:''}
    ${confirming?`<div class="studio-notice-confirm"><p>¿Retirar este mensaje de las bandejas donde aún no se ha leído?</p>
     <div><button type="button" class="sub" data-message-action="cancel">Cancelar</button>
     <button type="button" data-message-action="withdraw">Retirar mensaje</button></div></div>`:
     `<button type="button" class="sub studio-notice-remove" data-message-action="confirm">${ico('trash')}Retirar mensaje</button>`}</li>`;
  }).join('');
 }
 async function load(){
  retry.hidden=true;
  status.textContent='Cargando mensajes…';
  try{
   const {notifications}=await api(null,'/api/studio/notifications');
   if(!dialog.isConnected)return;
   items=notifications;
   status.textContent=items.length?'':'No hay mensajes activos.';
   render();
  }catch(error){status.textContent=error.message||'No se pudieron cargar los mensajes.';retry.hidden=false}
 }
 list.onclick=async event=>{
  const button=event.target.closest('[data-message-action]');
  if(!button||withdrawing)return;
  const id=button.closest('[data-message]').dataset.message,action=button.dataset.messageAction;
  if(action==='confirm'||action==='cancel'){
   selected=action==='confirm'?id:null;
   status.textContent='';
   render();
   list.querySelector('[data-message="'+CSS.escape(id)+'"] [data-message-action="'+(selected?'cancel':'confirm')+'"]')?.focus();
   return;
  }
  withdrawing=true;
  for(const actionButton of dialog.querySelectorAll('button'))actionButton.disabled=true;
  status.textContent='';
  try{
   await api({id,action:'withdraw'},'/api/studio/notifications');
   items=items.filter(item=>item.id!==id);
   selected=null;
   status.textContent=items.length?'Mensaje retirado.':'Mensaje retirado. Ya no hay mensajes activos.';
   render();
  }catch(error){status.textContent=error.message||'No se pudo retirar el mensaje.'}
  finally{
   withdrawing=false;
   for(const actionButton of dialog.querySelectorAll('button'))actionButton.disabled=false;
   (button.isConnected?button:close).focus({preventScroll:true});
  }
 };
 close.onclick=()=>dialog.close();
 retry.onclick=load;
 dialog.addEventListener('cancel',event=>{if(withdrawing)event.preventDefault()});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 dialog.showModal();
 void load();
}
function openNotificationComposer(accounts,pinned){
 const byId=new Map(accounts.map(user=>[user.id,user]));
 const ranks=new Map(pinned.map((id,index)=>[id,index]));
 const recipients=accounts.filter(user=>user.active&&user.role!=='guest'&&
  (!user.guest_parent_id||byId.get(user.guest_parent_id)?.active))
  .sort((a,b)=>(ranks.get(a.id)??accounts.length)-(ranks.get(b.id)??accounts.length));
 const selection=new Set();
 const dialog=document.createElement('dialog');
 dialog.className='notification-composer';
 dialog.setAttribute('aria-labelledby','compose-title');
 dialog.innerHTML=`
  <h2 id="compose-title">Enviar notificación</h2>
  <form><fieldset>
  <div class="notification-message-fields">
   <label>Título<input name="title" maxlength="120" required autofocus></label>
   <label>Mensaje<textarea name="message" rows="5" maxlength="2000" required></textarea></label>
   <div class="notification-link-fields">
    <label>Destino del botón<select name="destination"><option value="">Sin botón</option><option value="play">Página de NVA Play</option><option value="external">Enlace externo</option></select></label>
    <label data-notification-external hidden>Enlace<input name="url" maxlength="2048" placeholder="https://…" inputmode="url"></label>
    <label class="notification-page-picker" data-notification-page hidden>Página o producción<select name="page"></select></label>
    <label data-notification-label hidden>Texto del botón<input name="label" maxlength="40"></label>
    <label class="notification-watchlist-option" data-notification-watchlist hidden><input type="checkbox" name="allowWatchlist" checked> Mostrar «Guardar en Mi lista»</label>
   </div>
  </div>
   <div class="notification-recipients">
    <h3>Destinatarios <span id="notification-count">(0)</span></h3>
    <div id="notification-selected"></div>
    <label class="account-search">Buscar cuentas
     <span class="account-search-field"><input type="search" placeholder="Nombre o usuario"><button type="button" class="search-clear" aria-label="Borrar búsqueda" hidden>×</button></span>
    </label>
    <div class="notification-account-scroll">
     <div id="notification-candidates"></div>
    </div>
   </div>
   <div class="notification-composer-actions"><button type="button" class="sub" data-close>Cancelar</button><button type="submit">${ico('send')}Enviar notificación</button></div>
  </fieldset><p role="status"></p></form>`;
 document.body.append(dialog);
 const form=dialog.querySelector('form'),fields=form.querySelector('fieldset'),search=form.querySelector('.notification-recipients input[type="search"]');
 const destination=setupNotificationDestination(form);
 const selected=form.querySelector('#notification-selected'),candidates=form.querySelector('#notification-candidates');
 const count=form.querySelector('#notification-count'),status=form.querySelector('[role="status"]');
 const send=form.querySelector('[type="submit"]');
 const rowFor=(user,chosen)=>`<div class="entry account-entry production-access-entry">${accountIdentity(user,byId.get(user.guest_parent_id)?.display_name)}
  <button type="button" class="sub" data-recipient="${esc(user.id)}" aria-label="${chosen?'Quitar':'Añadir'} ${esc(accountLabel(user))}">${chosen?'Quitar':'Añadir'}</button></div>`;
 function renderRecipients(){
  const query=normalizeAccountSearch(search.value.trim());
  const pending=recipients.filter(user=>!selection.has(user.id)&&(matchesAccount(user,query)||
   normalizeAccountSearch(byId.get(user.guest_parent_id)?.display_name||'').includes(query)));
  selected.innerHTML=recipients.filter(user=>selection.has(user.id)).map(user=>rowFor(user,true)).join('');
  candidates.innerHTML=pending.map(user=>rowFor(user,false)).join('')||'<p>No hay cuentas disponibles que coincidan.</p>';
  count.textContent='('+selection.size+')';
  send.disabled=!selection.size;
 }
 configureAccountSearch(search,renderRecipients);
 search.addEventListener('keydown',event=>{if(event.key==='Enter')event.preventDefault()});
 form.addEventListener('click',event=>{
  const button=event.target.closest('[data-recipient]');
  if(!button)return;
  const id=button.dataset.recipient;
  const wasSelected=selection.delete(id);
  if(!wasSelected)selection.add(id);
  renderRecipients();
  const replacement=form.querySelector('[data-recipient="'+CSS.escape(id)+'"]')||search;
  replacement.focus({preventScroll:true});
 });
 let draftKey,requestId;
 form.onsubmit=async event=>{
  event.preventDefault();
  if(fields.disabled||!selection.size)return;
  const {title,message}=form.elements;
  const payload={title:title.value.trim(),message:message.value.trim(),...destination(),recipients:[...selection].sort()};
  const key=JSON.stringify(payload);
  if(draftKey!==key){draftKey=key;requestId=crypto.randomUUID()}
  fields.disabled=true;
  status.textContent='Enviando…';
  try{
   const {sent}=await api({...payload,id:requestId},'/api/studio/notifications');
   dialog.close();
   notice(sent===1?'Notificación enviada a 1 cuenta.':`Notificación enviada a ${sent} cuentas.`);
  }catch(error){status.textContent=error.message||'No se pudo enviar la notificación.'}
  finally{fields.disabled=false}
 };
 dialog.querySelector('[data-close]').onclick=()=>dialog.close();
 dialog.addEventListener('cancel',event=>{if(fields.disabled)event.preventDefault()});
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 renderRecipients();
 dialog.showModal();
}
function setupNotificationDestination(form){
 const {destination,page,url,label,allowWatchlist}=form.elements;
 const pagePicker=form.querySelector('[data-notification-page]');
 const watchlistOption=form.querySelector('[data-notification-watchlist]');
 const titles=permissionTitles().filter(title=>title.status==='published'||title.status==='scheduled'&&
  (!title.schedule_private||Date.parse(title.publish_at)<=Date.now()));
 const option=(value,text)=>'<option value="'+esc(value)+'">'+esc(text)+'</option>';
 function updateWatchlistOption(){
  const production=destination.value==='play'&&page.value.startsWith('#/titulo/');
  watchlistOption.hidden=!production;
  allowWatchlist.disabled=!production;
 }
 const groups=['movie','series','special'].map(category=>{
  const productions=titles.filter(title=>title.category===category);
  return productions.length?'<optgroup label="'+types[category]+'">'+productions.map(title=>option('#/titulo/'+title.id,title.title)).join('')+'</optgroup>':'';
 }).join('');
 page.innerHTML=option('','Elige una página o producción')+
  '<optgroup label="Páginas">'+[...notificationPages].map(([link,name])=>option(link,name)).join('')+'</optgroup>'+groups;
 destination.onchange=()=>{
  const internal=destination.value==='play',external=destination.value==='external';
  pagePicker.hidden=!internal;page.disabled=!internal;page.required=internal;
  form.querySelector('[data-notification-external]').hidden=!external;url.disabled=!external;url.required=external;
  form.querySelector('[data-notification-label]').hidden=!(internal||external);label.disabled=!(internal||external);
  label.placeholder=internal?'Ver en NVA Play':'Abrir enlace';
  updateWatchlistOption();
 };
 page.onchange=updateWatchlistOption;
 destination.onchange();
 return ()=>{
  if(destination.value==='play')return {
   url:page.value,label:label.value.trim()||'Ver en NVA Play',allowWatchlist:!allowWatchlist.disabled&&allowWatchlist.checked
  };
  if(destination.value==='external')return {url:url.value.trim(),label:label.value.trim()};
  return {url:'',label:''};
 };
}
function accountIdentity(user,groupName){
 const visitor=user.role==='guest';
 const colors={'#263b63':'#344e79','#172554':'#344e79','#795548':'#a05c32','#2563eb':'#38a5e8'};
 const color=colors[user.color]||user.color;
 const avatarClass='profile-bubble'+(user.role==='admin'?' admin-avatar':visitor||groupName?' visitor-avatar':'');
 const avatarLetter=esc(user.initial||user.display_name[0].toUpperCase());
 const style='background:'+esc(visitor||groupName?'#fff':color)+(groupName?';color:'+esc(color):'');
 return `<span class="${avatarClass}" style="${style}">${avatarLetter}</span>
 <div><b>${esc(accountLabel(user))}</b><br>
 <small>@${esc(user.username)} · ${user.active?'Activa':'Desactivada'}${user.role==='admin'?', administrador':''}${visitor?', acceso por subcuentas':user.managed?', cuenta administrada':''}${groupName?', '+esc(groupName):''}</small></div>`;
}
const accountPinIcon='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 4 5 5-3 1-3 3v3l-2 2-6-6 2-2h3l3-3zM9 15l-5 5"/></svg>';
function accountRow(user,pinned){
 return `<div class="entry account-entry" data-account-id="${esc(user.id)}" data-account-drag draggable="true" tabindex="0" aria-label="${pinned?'Cuenta fijada. ':''}Arrastra la fila o usa las flechas para ordenar.">
 ${accountIdentity(user)}
 <button type="button" class="account-pin" data-account-pin aria-pressed="${pinned}" aria-label="${pinned?'Desfijar':'Fijar'} ${esc(accountLabel(user))}" title="${pinned?'Desfijar cuenta':'Fijar cuenta'}">${accountPinIcon}</button>
 <button type="button" data-user>Editar</button></div>`;
}
function readPinnedAccounts(users){
 const ids=new Set(users.map(user=>user.id));
 try{
  const stored=JSON.parse(localStorage.getItem('nva-studio:pinned-accounts'));
  if(Array.isArray(stored))return [...new Set(stored.filter(id=>ids.has(id)))];
 }catch{}
 const admins=users.filter(user=>user.role==='admin');
 const owner=admins.find(user=>
  normalizeAccountSearch(user.display_name).replace(/[^a-z0-9]/g,'').startsWith('pauescobedo')||
  ['pauescobedo','pauescobedo04','pau'].includes(normalizeAccountSearch(user.username))
 )||(admins.length===1?admins[0]:null);
 return [...(owner?[owner.id]:[]),...users.filter(user=>user.role==='guest').map(user=>user.id)];
}
function normalizeAccountSearch(value) {
 return value.toLocaleLowerCase('es').normalize('NFD').replace(/\p{M}/gu, '');
}
function accountLabel(user) {
 return user.display_name;
}
function matchesAccount(user, query) {
 return normalizeAccountSearch(accountLabel(user) + ' @' + user.username).includes(query);
}
function permissionTitles() {
 const active=db.titles.filter(title=>title.status!=='archived');
 const byId=new Map(active.map(title=>[title.id,title]));
 const grouped=new Map();
 for(const item of db.editorialItems||[]){
  if(!grouped.has(item.section_id))grouped.set(item.section_id,[]);
  grouped.get(item.section_id).push(item.title_id);
 }
 return ['movie','series','special'].flatMap(category=>{
  const ordered=new Set();
  for(const section of db.editorial||[]){
   if(section.category!==category)continue;
   for(const id of grouped.get(section.id)||[]){
    if(byId.get(id)?.category===category)ordered.add(id);
   }
  }
  for(const title of active)if(title.category===category)ordered.add(title.id);
  return [...ordered].map(id=>byId.get(id));
 });
}
function showAccountPermissions(allUsers,order) {
 const users=allUsers.filter(user=>user.role!=='guest');
 const rowIndexes=new Map(users.map((user,index)=>[user.id,index]));
 const titles = permissionTitles();
 const privateTitles = titles.filter(title => !title.public_playback);
 const savedAccess = users.map(user => user.access);
 const access = [...savedAccess];
 content.innerHTML = accountToolbar('table')+`
  <label class="account-search">Buscar cuentas<span class="account-search-field"><input type="search" id="permissions-search" placeholder="Nombre o usuario"><button type="button" class="search-clear" aria-label="Borrar búsqueda" hidden>×</button></span></label>
  <div class="panel permissions-scroll" tabindex="0" role="region" aria-label="Permisos por producción"><table class="permissions-matrix">
  <thead><tr><th scope="col">Usuario</th>${titles.map(title => '<th scope="col">'+esc(title.title)+'</th>').join('')}</tr></thead><tbody></tbody></table></div>`;
 const search = $('#permissions-search');
 const body = content.querySelector('tbody');
 const writer = autoWriter(async () => {
  for (const [index, user] of users.entries()) {
   const selection = access[index];
   if (JSON.stringify(selection) === JSON.stringify(savedAccess[index])) continue;
   await api({...user, access: selection}, '/api/studio/accounts');
   savedAccess[index] = selection;
   user.access = selection;
  }
 });
 leaveCatalog = () => writer.flush();
 function renderRows() {
  const query = normalizeAccountSearch(search.value.trim());
  const visible=order.ids().filter(id=>rowIndexes.has(id)&&matchesAccount(users[rowIndexes.get(id)],query));
  body.innerHTML = visible.map(id => {
   const index=rowIndexes.get(id),user=users[index];
   const selection = access[index];
   const cells = titles.map(title => {
    const fixed=title.public_playback||user.role==='admin';
    const checked = fixed || selection == null || selection.includes(title.id);
    const label = esc(accountLabel(user) + ' – ' + title.title + (title.public_playback ? ' (pública)' : ''));
    return '<td><input type="checkbox" data-row="'+index+'" value="'+esc(title.id)+'" aria-label="'+label+'" '+(checked?'checked ':'')+(fixed?'disabled':'')+'></td>';
   }).join('');
   return '<tr data-account-id="'+esc(user.id)+'"><th scope="row" data-account-drag draggable="true" tabindex="0" title="Arrastra o usa ↑ y ↓ para ordenar">'+
    esc(accountLabel(user))+'<small>@'+esc(user.username)+(user.active?'':', desactivada')+'</small></th>'+cells+'</tr>';
  }).join('') || '<tr><td colspan="'+(titles.length+1)+'">No hay cuentas que coincidan.</td></tr>';
 }
 body.onchange = event => {
  const checkbox = event.target.closest('input[data-row]');
  if (!checkbox || checkbox.disabled) return;
  const index = Number(checkbox.dataset.row);
  const selection = new Set(access[index] ?? db.titles.map(title => title.id));
  if (checkbox.checked) selection.add(checkbox.value);
  else selection.delete(checkbox.value);
  access[index] = savedAccess[index] == null && privateTitles.every(title => selection.has(title.id))
   ? null : [...selection];
  writer.changed();
 };
 configureAccountSearch(search, renderRows);
 bindAccountViews('table',accounts);
 bindAccountOrdering(body,order,renderRows);
 $('#send-notification').onclick=()=>openNotificationComposer(allUsers,order.pinned);
 $('#active-notifications').onclick=openActiveNotifications;
 $('#script-access').onclick=openScriptAccess;
 renderRows();
}
function configureAccountSearch(input, update) {
 const clear = input.parentElement.querySelector('.search-clear');
 input.oninput = () => {
  clear.hidden = !input.value;
  update();
 };
 clear.onclick = () => {
  input.value = '';
  input.oninput();
  input.focus();
 };
}
async function openGuestAccount(groupId,tab=null) {
 try{
  const {users}=await api(null,'/api/studio/accounts');
  if(category!=='accounts')return;
  const group=users.find(user=>user.id===groupId&&user.role==='guest');
  if(!group)throw Error('Cuenta de visitante no encontrada');
  const context={group,children:users.filter(user=>user.guest_parent_id===groupId)};
  const child=context.children.find(user=>user.id===tab);
  if(tab==='new')editAccount({username:group.username,display_name:'',color:group.color,active:1,access:[],role:'viewer',guest_parent_id:group.id,managed:true},context);
  else editAccount(child||group,context);
 }catch(error){notice(error.message)}
}
function drawGuestTabs(context,selected) {
 content.querySelector('.guest-tabs')?.remove();
 const tabs=document.createElement('nav');
 tabs.className='guest-tabs';
 tabs.setAttribute('aria-label','Subcuentas de '+context.group.display_name);
 for(const entry of [{id:null,display_name:context.group.display_name},...context.children,{id:'new',display_name:selected==='new'?'Nueva subcuenta':'+ Subcuenta'}]){
  const button=document.createElement('button');
  button.type='button';
  button.className=entry.id===selected?'primary':'sub';
  button.textContent=entry.display_name;
  if(entry.id===selected)button.setAttribute('aria-current','page');
  button.onclick=async()=>{if(entry.id!==selected&&await leaveCatalog())await openGuestAccount(context.group.id,entry.id)};
  tabs.append(button);
 }
 content.querySelector('#account-editor').before(tabs);
}
async function managePlaySessions(user){
 const dialog=document.createElement('dialog');
 dialog.className='studio-dialog play-sessions';
 dialog.setAttribute('aria-labelledby','sessions-heading');
 dialog.innerHTML='<div class="line"><h2 id="sessions-heading">Sesiones de NVA Play</h2><button class="sub" autofocus>Volver</button></div><p></p><div class="session-rows" aria-live="polite">Cargando sesiones…</div>';
 dialog.querySelector('p').textContent=user.display_name||user.username;
 dialog.querySelector('button').onclick=()=>dialog.close();
 dialog.onclose=()=>dialog.remove();
 document.body.append(dialog);dialog.showModal();
 const list=dialog.querySelector('.session-rows');
 const send=(action,extra={})=>api({action,id:user.id,...extra},'/api/studio/sessions');
 try{
  const {devices}=await send('list-sessions');
  if(!Array.isArray(devices))throw Error('Actualiza el Worker para gestionar sesiones.');
  function render(){
   list.textContent=devices.length?'':'No hay sesiones abiertas.';
   for(const device of devices){
    const [mode,platform]=device.kind.split(' · ');
    const source=platform||mode;
    const mobile=mode==='App móvil'||mode==='Web móvil';
    const tv=/Android TV|Google TV/i.test(source)||mode==='Televisión';
    const system=tv?'Android TV':/MacBook/i.test(source)?'MacBook':
     /iMac|Mac mini|Mac Studio|Mac Pro/i.test(source)?'Mac':
     source==='Mac'?(mobile?'iPad':'Apple Mac'):source;
    const channel=tv||mode.startsWith('App')?'App':'Navegador';
    device.kind=system==='Navegador'?channel:system+(platform||tv?' | '+channel:'');
    const row=document.createElement('section');
    const date=new Date(device.created.replace(' ','T')+'Z').toLocaleString('es-ES',{dateStyle:'medium',timeStyle:'short'});
    row.innerHTML='<strong>'+esc(device.label||device.kind)+'</strong>'+(device.label?'<small>'+esc(device.kind)+'</small>':'')+'<small>Inicio de sesión el '+esc(date)+'</small><div class="line"><button class="sub">Cambiar nombre</button><button class="danger">Cerrar sesión</button></div>';
    list.append(row);
    const [rename,revoke]=row.querySelectorAll('button');
    function edit(close){
     const form=document.createElement('form');
     form.innerHTML=(close?'<p>¿Cerrar esta sesión? El usuario tendrá que volver a iniciar sesión en este dispositivo.</p>':'<label>Nombre de la sesión<input maxlength="40" autocomplete="off"></label>')+'<div class="line"><button type="button" class="sub">Cancelar</button><button type="submit" class="'+(close?'danger':'')+'">'+(close?'Cerrar sesión':'Guardar')+'</button></div><small role="alert"></small>';
     row.querySelector('.line').replaceWith(form);
     const input=form.querySelector('input'),cancel=form.querySelector('button');
     cancel.onclick=render;
     if(input){input.value=device.label;input.placeholder=device.kind;input.focus()}else cancel.focus();
     form.onsubmit=async event=>{
      event.preventDefault();
      if(list.hasAttribute('inert'))return;
      list.inert=true;
      try{
       const label=input?.value.trim();
       await send(close?'revoke-session':'rename-session',{session:device.id,label});
       if(close)devices.splice(devices.indexOf(device),1);else device.label=label;
       render();
      }catch(error){form.querySelector('[role=alert]').textContent=error.message}
      finally{list.inert=false}
     };
    }
    rename.onclick=()=>edit(false);revoke.onclick=()=>edit(true);
   }
  }
  render();
 }catch(error){list.textContent=error.message}
}

function editAccount(u,context=null){
 returnScroll=window.scrollY;
 studioScroll();
 u={...u,color:({'#172554':'#344e79','#263b63':'#344e79','#795548':'#a05c32','#2563eb':'#38a5e8'})[u.color]||u.color};
 const child=!!u.guest_parent_id;
 const titles=permissionTitles();
 const options=[['viewer','Usuario'],['admin','Administrador']];
 const colorNames=['Gris','Rojo','Marrón','Naranja','Rosa','Lila','Azul oscuro','Azul claro','Turquesa','Verde oscuro','Verde claro','Amarillo'];
 content.innerHTML=`<div class="toolbar"><h1>${u.id?(child?'Editar subcuenta':'Editar cuenta'):(child?'Nueva subcuenta':'Nueva cuenta')}</h1>
 ${u.id&&(!u.guest_group&&u.role!=='guest'||child)?'<button type="button" class="sub" id="manage-sessions">Sesiones</button>':''}
 <button type="button" class="danger" id="delete-account" ${u.id?'':'hidden'}>${child?'Eliminar subcuenta':'Eliminar cuenta'}</button>
 <button type="button" class="sub" id="back-account">Volver</button></div>
 <form id="account-editor" class="account-form">
 <section id="account-profile-settings" class="panel account-setting"><h2>Perfil</h2><p>Identidad y apariencia de la cuenta.</p><div class="account-setting-fields">
 <label>${child?'Nombre de subcuenta':'Nombre visible'}<input name="display_name" required maxlength="80" value="${esc(u.display_name)}"></label>
 <label ${child?'hidden':''}>Usuario<input name="username" required pattern="[a-zA-Z0-9_.-]{3,40}" value="${esc(u.username)}" ${child?'readonly':''}></label>
 <label>Letra del avatar<input name="initial" maxlength="1" value="${esc(u.initial||'')}" placeholder="Automática"></label>
 <label>${child?'Color de la letra':'Color de perfil'}<select name="color">${accountColors.map((c,i)=>'<option value="'+c+'" '+(c===u.color?'selected':'')+'>'+colorNames[i]+'</option>').join('')}</select></label>
 <span id="avatar-preview" class="profile-bubble"></span></div></section>
 <section id="account-security-settings" class="panel account-setting"><h2>Cuenta y seguridad</h2><p>${child?'Estado y contraseña de la subcuenta.':'Controla el estado, rol y contraseña de la cuenta.'}</p><div class="account-setting-fields">
 ${child?'<input type="hidden" name="role" value="viewer">':u.role==='guest'?'<input type="hidden" name="role" value="guest">':select('role','Rol de la cuenta',u.role||'viewer',options)}
 <div class="account-state-fields">
 <label><input name="active" type="checkbox" ${u.active?'checked':''}> Cuenta activa</label>
 <label ${child?'hidden':''}><input name="managed" type="checkbox" ${u.managed?'checked':''}> Cuenta administrada</label>
 <label ${child?'hidden':''}><input name="script_access" type="checkbox" ${u.script_access?'checked':''}> Acceso a NVA Script</label></div>
 <label>${u.id?'Restablecer contraseña (opcional)':'Contraseña inicial'}<input name="password" type="password" maxlength="128" autocomplete="new-password"></label>
 </div></section>
 <section class="panel account-setting" id="permissions"><h2>Acceso a producciones</h2><p>Todo el catálogo será visible. Solo podrá reproducir las seleccionadas y las públicas.</p>
 <label><input type="checkbox" id="all-access" ${u.access==null&&!child?'checked':''}> ${child?'Seleccionar todas las producciones':'Acceso completo (incluye futuras producciones)'}</label>
 <div id="access-list">${['movie','series','special'].map(category=>'<fieldset><legend>'+types[category]+'</legend>'+titles.filter(t=>t.category===category).map(t=>'<label class="permission-row"><input type="checkbox" name="access" value="'+esc(t.id)+'" '+(t.public_playback?'checked disabled data-public':u.access==null&&!child||u.access?.includes(t.id)?'checked':'')+'> '+esc(t.title)+(t.public_playback?' (pública)':'')+'</label>').join('')+'</fieldset>').join('')}</div>
 </section></form>`;
 const f=$('#account-editor');
 content.querySelector('#manage-sessions')?.addEventListener('click',()=>managePlaySessions(u));
 const role=f.elements.role,password=f.elements.password,managed=f.elements.managed,scriptAccess=f.elements.script_access;
 const all=$('#all-access'),accessList=$('#access-list'),permissions=$('#permissions');
 const productionOptions=[...accessList.querySelectorAll('[name=access]:not([data-public])')];
 const passwordLabel=password.closest('label');
 const deleteButton=$('#delete-account');
 studioPasswordToggle(password);
 const group=()=>role.value==='guest';
 const profile=$('#account-profile-settings'),security=$('#account-security-settings');
 const activeLabel=f.elements.active.closest('label');
 const stateFields=activeLabel.parentElement;
 const profileFields=profile.querySelector('.account-setting-fields');
 let normalManaged=managed.checked, permissionsBeforeAdmin=null;
 const update=()=>{
  const admin=!child&&role.value==='admin';
  if(admin&&!permissionsBeforeAdmin){
   permissionsBeforeAdmin={all:all.checked,options:productionOptions.map(option=>option.checked)};
   all.checked=true;
   productionOptions.forEach(option=>{option.checked=true});
  }else if(!admin&&permissionsBeforeAdmin){
   all.checked=permissionsBeforeAdmin.all;
   productionOptions.forEach((option,index)=>{option.checked=permissionsBeforeAdmin.options[index]});
   permissionsBeforeAdmin=null;
  }
  all.disabled=admin||child&&!productionOptions.length;
  productionOptions.forEach(option=>{option.disabled=admin});
  profile.querySelector('h2').textContent=group()?'Perfil y visibilidad':'Perfil';
  profile.querySelector('p').textContent=group()?'Nombre, usuario y estado de la cuenta principal.':'Identidad y apariencia de la cuenta.';
  security.hidden=group()&&!!u.id;
  const activeContainer=group()?profileFields:stateFields;
  if(activeLabel.parentElement!==activeContainer)activeContainer.prepend(activeLabel);
  activeLabel.classList.toggle('account-active-profile',group());
  managed.closest('label').hidden=child||group();
  scriptAccess.closest('label').hidden=child||group();
  scriptAccess.disabled=child||group();
  f.elements.color.closest('label').hidden=group();
  passwordLabel.hidden=group();
  password.disabled=group();
  password.required=!group()&&!u.id;
  permissions.hidden=group();
  role.disabled=child||!!u.id&&group();
  if(child||group()){
   if(!managed.disabled)normalManaged=managed.checked;
   managed.checked=true;
   managed.disabled=true;
  }else if(managed.disabled){
   managed.checked=normalManaged;
   managed.disabled=false;
  }
  const avatar=$('#avatar-preview');
  avatar.classList.toggle('admin-avatar',role.value==='admin');
  avatar.classList.toggle('visitor-avatar',group()||child);
  avatar.style.background=group()||child?'#fff':f.elements.color.value;
  avatar.style.color=child?f.elements.color.value:'';
  avatar.textContent=f.elements.initial.value.toUpperCase()||f.elements.display_name.value[0]?.toUpperCase()||'?';
 };
 all.onchange=()=>{for(const option of productionOptions)option.checked=all.checked};
 accessList.onchange=()=>{all.checked=child&&productionOptions.length>0&&productionOptions.every(option=>option.checked)};
 if(child){all.checked=productionOptions.length>0&&productionOptions.every(option=>option.checked);all.disabled=!productionOptions.length}
 role.addEventListener('change',update);
 f.addEventListener('input',update);
 update();
 const readAccount=()=>{
  const data=Object.fromEntries(new FormData(f));
  data.role=role.value;
  data.password=password.value;
  data.active=f.elements.active.checked;
  data.managed=child||group()||managed.checked;
  if(!scriptAccess.disabled)data.script_access=scriptAccess.checked;
  data.access=group()?[]:role.value==='admin'||all.checked&&!child?null:productionOptions.filter(input=>input.checked).map(input=>input.value)
   .concat(titles.filter(t=>t.public_playback&&u.access?.includes(t.id)).map(t=>t.id));
  if(child)data.guest_parent_id=u.guest_parent_id;
  if(u.id)data.id=u.id;
  return data;
 };
 let baseline=JSON.stringify(readAccount());
 const writer=autoWriter(async()=>{
  const data=readAccount();
  if(u.id&&JSON.stringify(data)===baseline)return;
  const payload={...data};
  if(u.id&&data.script_access===JSON.parse(baseline).script_access)delete payload.script_access;
  const result=await api(payload,'/api/studio/accounts');
  u.display_name=data.display_name;
  if(!u.id){
   u.id=result.id;
   if(!u.id)throw Error('Cuenta creada; vuelve a Cuentas para continuar');
   u.role=data.role;
   content.querySelector('h1').textContent=child?'Editar subcuenta':'Editar cuenta';
   passwordLabel.firstChild.textContent='Restablecer contraseña (opcional)';
   deleteButton.hidden=false;
   update();
   if(group())drawGuestTabs({group:u,children:[]},null);
   if(child&&context){
    context.children.push({id:u.id,display_name:data.display_name});
    drawGuestTabs(context,u.id);
   }
  }else if(group()&&context){
   context.group.display_name=data.display_name;
   drawGuestTabs(context,null);
  }else if(child&&context){
   const tab=context.children.find(entry=>entry.id===u.id);
   if(tab&&tab.display_name!==data.display_name){tab.display_name=data.display_name;drawGuestTabs(context,u.id)}
  }
  if(password.value===data.password)password.value='';
  baseline=JSON.stringify({...data,id:u.id,password:''});
 },()=>{
  const invalid=[...f.elements].find(input=>input.willValidate&&!input.validity.valid);
  if(invalid){invalid.reportValidity();return 'Completa los campos obligatorios'}
  return true;
 });
 f.addEventListener('input',writer.changed);
 f.addEventListener('change',writer.changed);
 if(!u.id)writer.changed();
 f.onsubmit=event=>{event.preventDefault();void writer.flush()};
 leaveCatalog=()=>writer.flush();
 $('#back-account').onclick=async()=>{if(await leaveCatalog()){await accounts();studioScroll(returnScroll)}};
 if(context)drawGuestTabs(context,child?u.id||'new':null);
 deleteButton.onclick=async()=>{
  if($('#save-now').disabled)return;
  const isVisitorGroup=group();
  const title=isVisitorGroup?'¿Eliminar la cuenta de visitante y sus subcuentas?':'¿Eliminar la cuenta?';
  if(!await confirmStudio(title,'Se eliminarán sus sesiones, lista y progreso.','Eliminar definitivamente'))return;
  deleteButton.disabled=true;
  try{
   await api({action:'delete',id:u.id},'/api/studio/accounts');
   if(child)await openGuestAccount(u.guest_parent_id);
   else await accounts();
   notice(child?'Subcuenta eliminada':'Cuenta eliminada');
  }catch(error){notice(error.message);deleteButton.disabled=false}
 };
}

async function liveStudio(){
 content.innerHTML='<h1>'+ico('live')+' NVA Live</h1><p>Cargando parrilla…</p>';
 let schedule;
 try{schedule=await api(null,'/api/studio/live')}
 catch(error){if(category==='live')content.innerHTML='<h1>NVA Live</h1><p>'+esc(error.message||'No se pudo cargar la parrilla.')+'</p>';return}
 if(category!=='live')return;
 const blocks=schedule.blocks||[{name:'Programación general',sections:[{name:'Programación',kind:'content',items:schedule.items||[]}]}];
 const fixed=(schedule.fixed||[]).filter(item=>item.start>Date.now());
 const validSeconds=n=>Number.isFinite(n)&&n>=1&&n<=86400;
 const secondsFor=duration=>{
  const value=String(duration||'').trim();
  if(/^\d+:\d{2}(:\d{2})?$/.test(value))return value.split(':').reduce((total,part)=>total*60+Number(part),0);
  const hours=value.match(/(\d+)\s*h/i),minutes=value.match(/(\d+)\s*m/i),seconds=value.match(/(\d+)\s*s/i);
  return hours||minutes||seconds?3600*Number(hours?.[1]||0)+60*Number(minutes?.[1]||0)+Number(seconds?.[1]||0):/^\d+$/.test(value)?Number(value)*60:0;
 };
 const titles=db.titles.filter(t=>!t.upcoming&&['published','scheduled'].includes(t.status));
 const sourceById=new Map();
 for(const video of db.videos){
  if(!video.url?.startsWith('r2://'))continue;
  const id=video.episode_id||video.title_id;
  if(!sourceById.has(id))sourceById.set(id,video);
 }
 const canChoose=(item,scheduled)=>item.status==='published'||scheduled&&item.status==='scheduled';
 const episodesFor=(title,scheduled)=>db.episodes.filter(e=>e.title_id===title.id&&canChoose(e,scheduled)&&sourceById.has(e.id))
  .sort((a,b)=>a.season-b.season||a.number-b.number);
 const writer=autoWriter(async()=>{
  await api({kind:'live',format:2,blocks,fixed},'/api/studio/live');
 },()=>{
  if(blocks.some(b=>b.sections.some(s=>s.items.some(item=>!validSeconds(item.seconds)))))return 'Revisa la duración de la parrilla.';
  const ordered=fixed.slice().sort((a,b)=>a.start-b.start);
  if(ordered.some(item=>!Number.isSafeInteger(item.start)||!validSeconds(item.seconds)))return 'Revisa la fecha y la duración de las emisiones.';
  return !ordered.some((item,index)=>index>0&&item.start<ordered[index-1].start+Math.round(ordered[index-1].seconds*1000))||'Las emisiones programadas se solapan.';
 });
 leaveCatalog=()=>writer.flush();
 const changed=()=>{writer.changed();draw()};
 const make=(tag,cls,html='')=>{const el=document.createElement(tag);el.className=cls;el.innerHTML=html;return el};
 const button=(label,cls,fn)=>{const el=make('button',cls,label);el.type='button';el.onclick=fn;return el};
 const removeButton=(label,fn)=>{
  const el=button(ico('trash'),'sub live-remove',fn);
  el.title=label;el.setAttribute('aria-label',label);
  return el;
 };
 const options=(rows,placeholder)=>'<option value="">'+placeholder+'</option>'+rows.map(item=>'<option value="'+esc(item.id)+'">'+esc(item.title)+'</option>').join('');
 const categories='<option value="series">Series</option><option value="movie">Películas</option><option value="special">Especiales</option>';
 const localStart=start=>Number.isFinite(start)?localDate(new Date(start).toISOString()):'';
 const openGroups=new WeakSet();
 let dragged=null;
 function drag(el,rows,index,onChange=changed){
  const handle=el.querySelector('.drag-handle');
  handle.ondragstart=event=>{event.stopPropagation();dragged={rows,index};event.dataTransfer.setData('text/plain',String(index))};
  handle.ondragend=()=>{dragged=null};
  el.ondragover=event=>{if(dragged?.rows===rows)event.preventDefault()};
  el.ondrop=event=>{
   if(dragged?.rows!==rows)return;
   event.preventDefault();event.stopPropagation();
   const from=dragged.index;dragged=null;
   if(from!==index){rows.splice(index,0,rows.splice(from,1)[0]);onChange()}
  };
 }
 function heading(item,rows,index,label,body,remove,onChange=changed){
  const el=make('div','live-heading','<span class="drag-handle" draggable="true">'+ico('grip')+'</span>');
  const toggle=button(ico('down')+'<span>'+esc(label)+'</span>','live-group-toggle',()=>{
   if(openGroups.has(item))openGroups.delete(item);else openGroups.add(item);
   update();
  });
  toggle.setAttribute('aria-controls',body.id);
  const update=()=>{
   const open=openGroups.has(item);
   toggle.setAttribute('aria-expanded',String(open));
   body.hidden=!open;
  };
  update();
  const tools=make('div','live-heading-actions');
  tools.append(orderArrows(rows,index,onChange),removeButton('Eliminar '+label,remove));
  el.append(toggle,tools);
  drag(el,rows,index,onChange);
  return el;
 }
 function choice(initialCategory,multiple,onPick){
  const box=make('div','live-picker','<label>Tipo<select aria-label="Tipo de producción">'+categories+'</select></label><label>Producción<select aria-label="Producción"></select></label><label hidden>Episodio<select aria-label="Episodio" hidden></select></label>');
  const [type,title,episode]=box.querySelectorAll('select');
  type.value=initialCategory;
  function selection(){
   const production=titles.find(t=>t.id===title.value);
   if(!production||!episode.hidden&&!episode.value)return [];
   const episodes=episodesFor(production,!multiple);
   const picked=episode.value==='all'?episodes:episode.value&&episode.value!=='full'?episodes.filter(e=>e.id===episode.value):[null];
   return picked.map(e=>{
    const measured=sourceById.get(e?.id||production.id)?.duration_seconds;
    return {title:production.id,episode:e?.id||null,label:production.title+(e?' · '+studioEpisodeLabel(e):''),
     seconds:measured||secondsFor(e?e.duration:production.duration)||null,provisional:!measured};
   });
  }
  function updateEpisodes(){
   const selected=titles.find(t=>t.id===title.value),episodes=selected?episodesFor(selected,!multiple):[];
   episode.hidden=!episodes.length;
   episode.parentElement.hidden=episode.hidden;
   episode.innerHTML=episodes.length?'<option value="">Selecciona un episodio</option>'+
    (multiple?'<option value="all">Todos los episodios</option>':'')+
    (sourceById.has(selected.id)?'<option value="full">Producción completa</option>':'')+
    episodes.map(e=>'<option value="'+esc(e.id)+'">'+esc(studioEpisodeLabel(e))+'</option>').join(''):'';
   onPick(selection());
  }
  type.onchange=()=>{
   title.innerHTML=options(titles.filter(t=>t.category===type.value&&canChoose(t,!multiple)&&(sourceById.has(t.id)||episodesFor(t,!multiple).length)),'Selecciona una producción');
   updateEpisodes();
  };
  title.onchange=updateEpisodes;
  episode.onchange=()=>onPick(selection());
  type.onchange();
  return box;
 }
 function fixedEditor(){
  const panel=make('section','panel live-fixed','<h2>Emisiones programadas</h2><p>El canal empieza la emisión a la hora indicada y luego retoma la parrilla habitual.</p>');
  const list=make('div','live-fixed-list');
  for(const item of fixed.slice().sort((a,b)=>a.start-b.start)){
   const row=make('div','live-fixed-row','<strong>'+esc(item.label)+'</strong><label>Fecha y hora local<input type="datetime-local" value="'+localStart(item.start)+'"></label>'+
    '<label>Duración (s)<input type="number" min="1" max="86400" step="0.001" value="'+item.seconds+'"></label>');
   const [start,duration]=row.querySelectorAll('input');
   start.oninput=()=>{item.start=new Date(start.value).getTime();writer.changed()};
   duration.oninput=()=>{item.seconds=Number(duration.value);writer.changed()};
   row.append(removeButton('Quitar emisión programada',()=>{fixed.splice(fixed.indexOf(item),1);changed()}));
   list.append(row);
  }
  if(!list.childElementCount)list.append(make('p','catalog-empty','No hay emisiones programadas.'));
  const add=make('details','live-fixed-add','<summary class="studio-disclosure">'+ico('down')+'<span>Programar una emisión</span></summary>');
  const fields=make('div','live-fixed-fields','<label>Fecha<input type="date"></label><label>Hora local<input type="time"></label><label>Duración (s)<input type="number" min="1" max="86400" step="0.001"></label>');
  const [date,time,duration]=fields.querySelectorAll('input');
  const startTime=()=>date.value&&time.value?new Date(date.value+'T'+time.value).getTime():NaN;
  let selected=null;
  const submit=button('Añadir a la parrilla','primary',()=>{
   const at=startTime(),seconds=Number(duration.value);
   if(!selected||!Number.isFinite(at)||at<=Date.now()||!validSeconds(seconds))return;
   fixed.push({...selected,id:crypto.randomUUID(),start:at,seconds});
   changed();
  });
  const enable=()=>{submit.disabled=!selected||!(startTime()>Date.now())||!validSeconds(Number(duration.value))};
  date.oninput=time.oninput=duration.oninput=enable;
  const picker=choice('series',false,items=>{
   selected=items[0]||null;duration.value=selected?.seconds??'';enable();
  });
  const editor=make('div','live-fixed-editor');
  editor.append(picker,fields,submit);
  add.append(editor);
  panel.append(list,add);
  return panel;
 }
 function draw(){
  content.innerHTML='<div class="page-title"><div><h1>'+ico('live')+' NVA Live</h1></div></div><div class="panel live-summary"></div><div id="live-fixed"></div><div id="live-items"></div>';
  const items=blocks.flatMap(b=>b.sections.filter(s=>s.kind!=='ads').flatMap(s=>s.items));
  $('.live-summary').append(make('strong','',items.length+' emisiones en la parrilla'),button('+ Nuevo bloque','primary',()=>{
   const block={name:'Nuevo bloque',category:'series',sections:[]};
   openGroups.add(block);blocks.push(block);changed();
  }));
  $('#live-fixed').append(fixedEditor());
  const container=$('#live-items');
  if(!blocks.length)container.append(make('p','catalog-empty','Crea un bloque para empezar a programar.'));
  for(const [i,block] of blocks.entries()){
   const card=make('section','live-block');
   const blockBody=make('div','live-block-body');
   blockBody.id='live-block-'+i;
   const blockHeading=heading(block,blocks,i,block.name||'Bloque '+(i+1),blockBody,async()=>{
    if(await confirmStudio('¿Eliminar el bloque?','El bloque y sus subbloques se quitarán de la parrilla.')){blocks.splice(i,1);changed()}
   });
   card.append(blockHeading,blockBody);
   const settings=make('div','live-block-settings');
   const name=make('label','','Nombre del bloque<input value="'+esc(block.name)+'">');
   name.querySelector('input').oninput=event=>{
    block.name=event.target.value;
    blockHeading.querySelector('.live-group-toggle span').textContent=block.name||'Bloque '+(i+1);
    writer.changed();
   };
   const type=make('label','live-block-type','Tipo de bloque<select>'+categories+'</select>');
   const select=type.querySelector('select');
   select.value=block.category||'series';
   select.onchange=()=>{block.category=select.value;changed()};
   settings.append(name,type);
   blockBody.append(settings);
   const editable=block.sections.filter(section=>section.kind!=='ads');
   for(const [j,section] of block.sections.entries()){
    if(section.kind==='ads')continue;
    const sub=make('div','live-subblock');
    const subBody=make('div','live-subblock-body');
    subBody.id='live-subblock-'+i+'-'+j;
    const subChanged=()=>{
     let index=0;
     block.sections=block.sections.map(s=>s.kind==='ads'?s:editable[index++]);
     changed();
    };
    const position=editable.indexOf(section);
    const multiple=editable.length>1;
    const defaultName='Subbloque '+(position+1);
    const subName=['Subsección','Nuevo subbloque'].includes(section.name)?'':section.name||'';
    const subHeading=heading(section,editable,position,multiple?subName||defaultName:'Subbloque',subBody,async()=>{
     if(await confirmStudio('¿Eliminar el subbloque?','Sus emisiones se quitarán de este bloque de la parrilla.')){block.sections.splice(j,1);changed()}
    },subChanged);
    sub.append(subHeading,subBody);
    if(multiple){
     const name=make('label','live-subblock-name','Nombre del subbloque<input maxlength="120" placeholder="'+defaultName+'" value="'+esc(subName)+'">');
     name.querySelector('input').oninput=event=>{
      section.name=event.target.value.trim();
      subHeading.querySelector('.live-group-toggle span').textContent=section.name||defaultName;
      writer.changed();
     };
     subBody.append(name);
    }
    for(const [k,item] of section.items.entries()){
     const row=make('div','catalog-production live-studio-row','<span class="drag-handle" draggable="true">'+ico('grip')+'</span><div class="production-name"><strong>'+
      esc(item.label)+'</strong></div><label>Duración (s)<input type="number" min="1" max="86400" step="0.001" value="'+item.seconds+'"></label>');
     row.querySelector('input').oninput=event=>{item.seconds=Number(event.target.value);writer.changed()};
     const tools=make('div','live-heading-actions');
     tools.append(orderArrows(section.items,k,changed),removeButton('Quitar '+item.label,()=>{section.items.splice(k,1);changed()}));
     row.append(tools);
     drag(row,section.items,k);subBody.append(row);
    }
    let pending=[];
    const append=button('+ Añadir','primary',()=>{
     section.items.push(...pending.map(item=>({...item,seconds:item.seconds||120})));changed();
    });
    subBody.append(choice(block.category||'series',true,items=>{pending=items;append.disabled=!items.length}),append);
    blockBody.append(sub);
   }
   blockBody.append(button('+ Nuevo subbloque','sub',()=>{
    const section={kind:'content',items:[]};
    openGroups.add(section);block.sections.push(section);changed();
   }));
   container.append(card);
  }
 }
 draw();
}

// Importación de portadas: solo destinos del catálogo existente.
async function artworkImport(){
 await refresh();
 if(!await leaveCatalog())return;
 resetSave();leaveCatalog=()=>true;
 const d=document.createElement('dialog');d.className='studio-dialog artwork-import';
 d.innerHTML='<h2>Importar portadas</h2><p>Selecciona la carpeta Fotos YouTube. Se vincularán únicamente imágenes con una coincidencia inequívoca en el catálogo.</p><input type="file" id="art-folder" webkitdirectory multiple accept="image/png,image/jpeg,image/webp"><p id="art-summary" role="status">Selecciona una carpeta.</p><div id="art-preview"></div><div class="line dialog-actions"><button class="sub" id="art-close">Cerrar</button><button class="primary" id="art-run" disabled>Importar seleccionadas</button></div>';
 document.body.append(d);d.showModal();let rows=[],busy=false;
 const norm=x=>String(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
 const aliases={'paranormal 1':'paranormal-volumen-1','caos en strawberry 1':'caos-en-strawberry-temporada-1','mis amigos':'mis-amigos','three of a kind 2':'three-of-a-kind-2','el hotel':'el-hotel'};
 const names=Object.fromEntries(db.titles.map(t=>[norm(t.title),t.id]));
 const songAliases={rivers:'rivers of babylon',golden:'golden',blues:'c jam blues',roar:'roar',smile:'die with a smile',runaway:'runaway',caroline:'sweet caroline',beliver:'i m a believer',uptown:'uptown funk',scorpions:'rock you like a hurricane',queen:'under pressure',rhapson:'bohemian rhapsody',waka:'waka waka',cucaracha:'la cucaracha',caminem:'caminem lluny',backstreet:'i want it that way',loving:'all my loving',basket:'basket case'};
 function match(file){
 const parts=file.webkitRelativePath.split('/'),base=norm(file.name.replace(/\.[^.]+$/,'')),folder=norm(parts[1]||'');let id=aliases[folder]||names[folder],episode;
 if(folder==='summer sound'){
 const n=base.match(/^summer ([1-4]) yt$/);if(n)id='summer-sound-'+n[1];
 else if(parts[2]==='4'&&songAliases[base]){id='summer-sound-4';const key=songAliases[base];const choices=db.episodes.filter(e=>e.title_id===id&&norm(e.title).includes(key));if(choices.length!==1)return;episode=choices[0]}
 else return;
 }else if(folder==='la tumba del faraon amatista'){
 id={'trailer la tumba del faraon':'la-tumba-del-faraon','trailer la tumba del faraon ii':'la-tumba-del-faraon-ii','trailer amatista 2':'amatista-2'}[base];if(!id)return;
 }else if(folder==='el hotel'){if(base!=='youtube')return;}
 else if(id){
 const ep=base.match(/^episodio (\d+)(?: (\d+))?$/);if(ep){if(ep[2])return;const choices=db.episodes.filter(e=>e.title_id===id&&Number(e.number)===Number(ep[1]));if(choices.length!==1)return;episode=choices[0]}
 else if(!/^(temporada [12]|volumen 1)$/.test(base))return;
 }else {id=names[base];if(!id)return;}
 const title=db.titles.find(t=>t.id===id);if(!title)return;
 const existing=db.art.find(a=>a.kind==='backdrop'&&(episode?a.episode_id===episode.id:a.title_id===id));
 return {file,title,episode,existing};
 }
 const preview=d.querySelector('#art-preview'),summary=d.querySelector('#art-summary'),run=d.querySelector('#art-run');
 d.querySelector('#art-folder').onchange=e=>{
 rows=[];const targets=new Set();let unmatched=0;
 for(const file of e.target.files){if(!['image/png','image/jpeg','image/webp'].includes(file.type))continue;const row=match(file);if(!row){unmatched++;continue}const key=row.episode?.id||row.title.id;if(targets.has(key)){unmatched++;continue}if(!row.existing||!/^https:\/\/i\.ibb\.co\//i.test(row.existing.url))continue;targets.add(key);rows.push(row)}
 preview.replaceChildren();for(const row of rows){const label=document.createElement('label');label.className='art-import-row';const check=document.createElement('input');check.type='checkbox';check.checked=true;row.check=check;label.append(check);const info=document.createElement('span');info.textContent=row.title.title+(row.episode?' · '+row.episode.title:'')+' — '+row.file.name+(row.existing?' (pendiente de R2)':'');label.append(info);preview.append(label)}
 summary.textContent=rows.length+' coincidencias, '+unmatched+' imágenes sin destino inequívoco. Solo aparecen portadas pendientes de ImgBB. Las ya migradas no se modifican.';run.disabled=!rows.length;
 };
 d.querySelector('#art-close').onclick=()=>{if(!busy)d.close()};d.oncancel=e=>{if(busy)e.preventDefault()};d.onclose=()=>d.remove();
 run.onclick=async()=>{const selected=rows.filter(r=>r.check.checked);if(!selected.length)return;busy=true;run.disabled=true;d.querySelector('#art-close').disabled=true;d.querySelector('#art-folder').disabled=true;let done=0,skipped=0,failed=0;for(const row of selected){summary.textContent='Importando '+(done+skipped+failed+1)+' de '+selected.length+'…';try{if(row.file.size>10*1024*1024)throw Error('Máximo 10 MB');const image=await webpUpload(row.file);const res=await api({kind:'importArtwork',title:row.title.id,episode:row.episode?.id,...image,replace:!!row.existing});if(res.skipped)skipped++;else done++;row.check.checked=false;row.check.disabled=true}catch(e){failed++;row.check.parentElement.title=e.message;row.check.parentElement.classList.add('art-import-error')}}try{await refresh()}catch{}summary.textContent=done+' asignadas · '+skipped+' duplicadas o existentes omitidas · '+failed+' errores.';busy=false;run.disabled=false;d.querySelector('#art-close').disabled=false;d.querySelector('#art-folder').disabled=false};
}


function studioPasswordToggle(input){if(!input||input.dataset.passwordToggle)return;input.dataset.passwordToggle='true';const wrap=document.createElement('span');wrap.className='studio-password-wrap';input.replaceWith(wrap);wrap.append(input);const b=document.createElement('button');b.type='button';b.className='studio-password-toggle';b.setAttribute('aria-label','Mostrar contraseña');b.setAttribute('aria-pressed','false');const eye='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';b.innerHTML=eye;b.onclick=()=>{const show=input.type==='password';input.type=show?'text':'password';b.setAttribute('aria-label',show?'Ocultar contraseña':'Mostrar contraseña');b.setAttribute('aria-pressed',String(show));b.innerHTML=show?eye.replace('</svg>','<path d="m3 3 18 18"/></svg>'):eye};wrap.append(b)}
studioPasswordToggle(document.querySelector('#token'));


async function webpUpload(file,landscape=false){
 const bitmap=await createImageBitmap(file);
 try{
  const width=bitmap.width;
  const height=landscape&&bitmap.height>width?width*9/16:bitmap.height;
  const top=(bitmap.height-height)*0.75;
  const scale=Math.min(1,1920/Math.max(width,height));
  const canvas=document.createElement('canvas');
  canvas.width=Math.max(1,Math.round(width*scale));
  canvas.height=Math.max(1,Math.round(height*scale));
  canvas.getContext('2d').drawImage(bitmap,0,top,width,height,0,0,canvas.width,canvas.height);
  const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.88));
  if(!blob)throw Error('No se pudo convertir la imagen');
  const data=await new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(reader.result.split(',')[1]);
   reader.onerror=reject;
   reader.readAsDataURL(blob);
  });
  return {mime:blob.type,image:data};
 }finally{bitmap.close()}
}

if($('#migrate-images'))$('#migrate-images').onclick=async()=>{
 if(!await leaveCatalog())return;
 const btn=$('#migrate-images');btn.disabled=true;
 let ok=0,fail=[];try{
 await refresh();
 const rows=db.art.filter(a=>/^https:\/\/i\.ibb\.co\//i.test(a.url));
 if(!rows.length)return notice('No quedan imágenes de ImgBB por migrar.');
 if(!await confirmStudio('¿Copiar '+rows.length+' portadas a R2?','Los enlaces originales se conservarán.','Copiar',{danger:false}))return;
 for(const [i,a] of rows.entries()){notice('Migrando imágenes '+(i+1)+'/'+rows.length+'…');try{const r=await api({kind:'migrateImage',id:a.id});if(r.ok||r.skipped)ok++}catch(e){const t=db.titles.find(t=>t.id===a.title_id),ep=db.episodes.find(e=>e.id===a.episode_id);fail.push((t?.title||ep?.title||a.id)+': '+e.message)}}await refresh();sections();notice(ok+' imágenes procesadas · '+fail.length+' errores');if(fail.length)await confirmStudio('Imágenes pendientes',fail.join('\n'),null)}catch(e){notice(e.message)}finally{btn.disabled=false}
};

if($("#recover-images"))$("#recover-images").onclick=()=>artworkImport().catch(e=>notice(e.message));
const isScheduled = status => ['scheduled','scheduled_private','simultaneous'].includes(status);
function visibilityValue(item) {
 if(item.status==='published'&&Number(item.upcoming))return 'upcoming';
 if (item.status !== 'scheduled') return item.status === 'hidden' ? 'draft' : item.status || 'draft';
 if (item.simultaneous) return 'simultaneous';
 if (item.schedule_private) return 'scheduled_private';
 return 'scheduled';
}
function visibilityOptions(item) {
 return item.status === 'archived' ? [...statuses, ['archived', 'Archivado']] : statuses;
}
function normalizeSchedule(item,isTitle=false) {
 if(isTitle){
  item.upcoming=Number(item.status==='upcoming');
  if(item.upcoming)item.status='published';
 }
 item.simultaneous = Number(item.status === 'simultaneous');
 item.schedule_private = Number(item.status === 'scheduled_private');
 item.hide_countdown = 0;
 if (isScheduled(item.status)) item.status = 'scheduled';
 item.publish_at = item.status === 'scheduled' && item.publish_at
  ? new Date(item.publish_at+'T'+(item.publish_time || '00:00')).toISOString() : null;
 delete item.publish_time;
}
function publicationSettings(item) {
 const [day = '', time = ''] = localDate(item.publish_at).split('T');
 return '<div class="publication-settings">'+select('status','Visibilidad',visibilityValue(item),visibilityOptions(item))+'<div class="publication-fields">'+field('publish_at','Día de publicación',day,'date')+
  field('publish_time','Hora (opcional)',time === '00:00' ? '' : time,'time')+'</div></div>';
}
