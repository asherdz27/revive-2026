/* REVIVE 2026 – Worship Team Tracker (standalone). One app: viewers use a passcode, admins sign in with email + password. */
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const CFG=window.APP_CONFIG||{};
const configured=CFG.SUPABASE_URL&&!/YOUR-PROJECT/.test(CFG.SUPABASE_URL)&&CFG.SUPABASE_ANON_KEY&&!/YOUR-ANON/.test(CFG.SUPABASE_ANON_KEY);
const sb=(configured&&window.supabase)?window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY):null;
const DEF={title:'REVIVE 2026',date:'2026-12-03',venue:'Mount Zion Fellowship',startMin:540,hours:12};
const STAGES=['Front Stage','Back Stage'],STAGE_C={'Front Stage':'#e8b04a','Back Stage':'#7fb3e8'};
const INSTR=['Vocals','Keyboard','Piano','Acoustic Guitar','Electric Guitar','Bass Guitar','Drums','Percussion','Violin','Saxophone','Trumpet','Flute','Choir','Sound Engineer','Dancer','Other'];
const KEY='revive_viewer_code';
const BUCKET='song-files',MAX_MB=25;
const MIME={pdf:'application/pdf',ppt:'application/vnd.ms-powerpoint',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',odp:'application/vnd.oasis.opendocument.presentation',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'};
const extOf=n=>String(n).split('.').pop().toLowerCase();
const fileUrl=f=>{try{return f&&f.path&&sb?sb.storage.from(BUCKET).getPublicUrl(f.path).data.publicUrl:''}catch{return''}};
let info={...DEF},slots=[],role=null,isAdmin=false,filter='',openIds=new Set(),openSongs=new Set(),view='timeline',armed=null,detailId=null,viewerCode='',pollTimer=null,welcomers=[],refr={crew:[],made:0,sw:{made:0,left:0}},volunteers=[],teamRole='',meId='',meLoaded=false,userNav=false;

const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v)}catch{}},del(k){try{localStorage.removeItem(k)}catch{}}};
const fmt=m=>{m=((m%1440)+1440)%1440;let h=Math.floor(m/60),mi=m%60,ap=h>=12?'PM':'AM';h=h%12||12;return h+':'+String(mi).padStart(2,'0')+' '+ap};
const durTxt=d=>d===30?'30 min':d===60?'1 hr':d+' min';
const endMin=()=>info.startMin+info.hours*60;
const dateTxt=()=>{try{return new Date(info.date+'T00:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',year:'numeric'})}catch{return info.date}};
const telLink=p=>p?`<a href="tel:${esc(String(p).replace(/[^+\d]/g,''))}">${esc(p)}</a>`:'';
function safeUrl(u){u=String(u||'').trim();if(!u)return'';if(!/^https?:\/\//i.test(u))u='https://'+u;try{const x=new URL(u);return /^https?:$/.test(x.protocol)?x.href:''}catch{return''}}
function toast(t){const e=document.createElement('div');e.className='toast';e.textContent=t;document.body.appendChild(e);setTimeout(()=>e.remove(),2600)}
function lyricsHtml(t){return String(t).split('\n').map(l=>/^\s*[\[(]?\s*(verse|chorus|pre-?chorus|bridge|intro|outro|tag|refrain|interlude|ending)\b/i.test(l)&&l.length<30?`<span class="sec">${esc(l.replace(/[\[\]()]/g,'').replace(/:\s*$/,'').trim())}</span>`:esc(l)).join('\n')}
function songsHtml(s){const a=(s.songs||[]).filter(x=>x&&x.title);if(!a.length)return'';return `<ul class="songs">${a.map((x,i)=>{const u=safeUrl(x.url),fu=fileUrl(x.file),k=s.id+':'+i,op=openSongs.has(k),ly=String(x.lyrics||'').trim();return `<li><div class="srow"><span><span class="n">${i+1}.</span>${esc(x.title)}</span><span class="ac">${ly?`<button class="lk" data-lyr="${esc(k)}">${op?'Hide lyrics ▲':'Lyrics ▼'}</button>`:''}${u?`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Open link ↗</a>`:''}${fu?`<a href="${esc(fu)}" target="_blank" rel="noopener noreferrer" title="${esc(x.file.name)}">Open file ↗</a>`:''}${!ly&&!u&&!fu?'<span class="n">no lyrics</span>':''}</span></div>${ly&&op?`<div class="lyr" id="ly-${esc(k)}">${lyricsHtml(ly)}</div><div style="text-align:center;margin-top:8px"><button class="sm" data-copy="${esc(k)}">Copy lyrics</button></div>`:''}</li>`}).join('')}</ul>`}

/* ---------- data + auth ---------- */
function applyData(ev,list,ex){info={...DEF,...(ev||{})};slots=(list||[]).filter(s=>s&&typeof s.start==='number');const w=ex&&ex.welcomers,r=ex&&ex.refreshments,vo=ex&&ex.volunteers;volunteers=(vo&&Array.isArray(vo.list))?vo.list:[];welcomers=(w&&Array.isArray(w.list))?w.list:[];const q=(r&&r.sw)||{};refr={crew:(r&&Array.isArray(r.crew))?r.crew:[],made:(r&&+r.made)||0,sw:{made:+q.made||0,left:+q.left||0}}}

async function refresh(){
  if(!sb||!role)return;
  try{
    if(role==='admin'){
      const [a,b,c]=await Promise.all([sb.from('slots').select('id,data'),sb.from('event').select('data').eq('id',1).maybeSingle(),sb.from('extras').select('id,data')]);
      if(a.error)throw a.error;
      applyData(b.data&&b.data.data,(a.data||[]).map(r=>({...r.data,id:r.id})),Object.fromEntries(((c&&c.data)||[]).map(r=>[r.id,r.data])));
    }else{
      const {data,error}=await sb.rpc('viewer_schedule',{passcode:viewerCode});
      if(error)throw error;
      applyData(data&&data.event,data&&data.slots,data&&data.extras);
    }
    $('#notice').innerHTML='';
  }catch(e){
    if(role==='viewer'&&/passcode/i.test(String(e.message||''))){signOut('The passcode was changed. Please enter the new one.');return}
    $('#notice').innerHTML='<div class="note">Could not refresh the schedule. Check your connection.</div>';
  }
  render();
}
function startPoll(){clearInterval(pollTimer);pollTimer=setInterval(()=>{if(!document.hidden)refresh()},role==='admin'?45000:30000)}

function setRole(r){role=r;isAdmin=r==='admin';$('#outBtn').hidden=!r;$('#gate').hidden=!!r;render()}

async function enterAdmin(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session)return false;
  const {data,error}=await sb.from('admins').select('email').limit(1);
  if(error||!data||!data.length){await sb.auth.signOut();return 'notadmin'}
  setRole('admin');await refresh();startPoll();return true;
}
async function enterViewer(code){
  const {data,error}=await sb.rpc('viewer_schedule',{passcode:code});
  if(error)return false;
  viewerCode=code;store.set(KEY,code);applyData(data&&data.event,data&&data.slots,data&&data.extras);
  setRole('viewer');startPoll();return true;
}
async function signOut(msg){
  clearInterval(pollTimer);store.del(KEY);viewerCode='';
  if(sb)try{await sb.auth.signOut()}catch{}
  slots=[];setRole(null);showGate(msg);
}

function showGate(msg,mode){
  mode=mode||'viewer';
  $('#gate').hidden=false;
  $('#gate').innerHTML=`<div class="gbox"><h1>REVIVE 2026</h1><p>Worship Team Tracker</p>
  <div class="tabs"><button data-gm="viewer" class="${mode==='viewer'?'on':''}">Viewer</button><button data-gm="admin" class="${mode==='admin'?'on':''}">Admin</button></div>
  ${mode==='viewer'?`<input id="g_code" type="password" autocomplete="off" placeholder="Viewer passcode"><button class="pri" id="g_go">View schedule</button>`:`<input id="g_email" type="email" autocomplete="username" placeholder="Admin email"><input id="g_pass" type="password" autocomplete="current-password" placeholder="Password"><button class="pri" id="g_go">Sign in</button>`}
  <div class="err" id="g_err">${esc(msg||'')}</div></div>`;
  document.querySelectorAll('[data-gm]').forEach(b=>b.onclick=()=>showGate('',b.dataset.gm));
  const go=$('#g_go');
  const submit=async()=>{
    go.disabled=true;$('#g_err').textContent='';
    try{
      if(mode==='viewer'){
        const ok=await enterViewer($('#g_code').value.trim());
        if(!ok)$('#g_err').textContent='Incorrect passcode.';
      }else{
        const {error}=await sb.auth.signInWithPassword({email:$('#g_email').value.trim(),password:$('#g_pass').value});
        if(error)$('#g_err').textContent='Wrong email or password.';
        else{const r=await enterAdmin();if(r==='notadmin')$('#g_err').textContent='This account is not an admin.'}
      }
    }catch(e){$('#g_err').textContent='Could not connect. Try again.'}
    go.disabled=false;
  };
  go.onclick=submit;
  document.querySelectorAll('#gate input').forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter')submit()}));
}

/* ---------- main screen ---------- */
function matches(s){if(!filter)return true;const f=filter.toLowerCase();return [s.church,s.address,s.pastor,s.leadName,s.stage,s.prayer,...(s.members||[]).flatMap(m=>[m.name,m.instrument]),...(s.songs||[]).map(x=>x.title)].some(v=>String(v||'').toLowerCase().includes(f))}

function rowHtml(s){
  const c=STAGE_C[s.stage]||'var(--gold)';
  const sub=s.leadName?'Lead - '+s.leadName:'';
  return `<div class="row" role="button" tabindex="0" style="--c:${c}" data-open="${esc(s.id)}"><div class="rt"><span>${fmt(s.start)}</span><i> – </i><span>${fmt(s.start+s.dur)}</span></div><div class="rb"><b>${esc(s.church)}</b>${sub?`<span class="rs">${esc(sub)}</span>`:''}</div>${s.stage?`<span class="tag">${s.stage==='Front Stage'?'Front':'Back'}</span>`:''}</div>`;
}

function render(){
  $('#title').textContent=info.title;
  $('#meta').textContent=`${dateTxt()} · ${info.venue} · ${fmt(info.startMin)} – ${fmt(endMin())}`;
  document.title=info.title+' – Worship Team Tracker';
  $('#role').textContent=isAdmin?'Admin':role?'Viewer':'';$('#role').className='role'+(isAdmin?' admin':'');$('#role').hidden=!role;
  $('#addBtn').hidden=!isAdmin||view==='me';$('#setBtn').hidden=!isAdmin;
  if(role&&!meLoaded){meLoaded=true;meId=store.get(ME_KEY)||''}
  if(role&&!isAdmin&&!userNav)view=(people().length||meId)?'me':'timeline';
  const tb=document.querySelector('[data-v=team]');if(tb)tb.hidden=!isAdmin;if(view==='team'&&!isAdmin)view='timeline';
  const sched=view==='timeline'||view==='stage';$('#q').hidden=!sched;$('#copyBtn').hidden=!sched;
  $('#addBtn').textContent=view==='welcomers'?'+ Welcomer':view==='refresh'?'+ Person':view==='team'?'+ Volunteer':'+ Slot';
  document.querySelectorAll('#tabs button').forEach(b=>b.classList.toggle('on',b.dataset.v===view));

  const sorted=[...slots].sort((a,b)=>a.start-b.start);
  const covered=sorted.reduce((t,s)=>t+s.dur,0),people=sorted.reduce((t,s)=>t+(s.members||[]).length,0);
  const openH=Math.max(0,Math.round((info.hours*60-covered)/30)/2);
  $('#sum').textContent=role?`${sorted.length} ${sorted.length===1?'team':'teams'} · ${people} people · ${openH} h open`:'';

  if(!sched){$('#list').innerHTML=view==='me'?meHtml():view==='welcomers'?welcomersHtml():view==='team'?teamHtml():refreshHtml();if(detailId)showDetail(detailId);return}
  let html='',cursor=info.startMin;
  const gap=(a,b)=>{if(filter||b<=a)return'';return `<div class="gap"><span>Open · ${fmt(a)} – ${fmt(b)}</span>${isAdmin?`<button class="sm pri" data-add="${a}">+ Add</button>`:''}</div>`};
  if(view==='stage'){
    const cols=STAGES.map(g=>{const list=sorted.filter(s=>s.stage===g),shown=list.filter(matches);return `<div class="col"><div class="grp" style="--c:${STAGE_C[g]}"><h2>${g}</h2><span>${list.length}</span></div>${shown.length?shown.map(rowHtml).join(''):`<div class="gap"><span>${list.length?'No match':'None yet'}</span></div>`}</div>`}).join('');
    const un=sorted.filter(s=>!STAGES.includes(s.stage)&&matches(s));
    html=`<div class="cols">${cols}${un.length?`<div class="col" style="grid-column:1/-1"><div class="grp" style="--c:#9a8f84"><h2>Stage not set</h2><span>${un.length}</span></div>${un.map(rowHtml).join('')}</div>`:''}</div>`;
  }else{
    for(const s of sorted){html+=gap(cursor,s.start);cursor=Math.max(cursor,s.start+s.dur);if(!matches(s))continue;html+=rowHtml(s)}
    html+=gap(cursor,endMin());
  }
  if(!sorted.length)html=`<div class="empty">${isAdmin?'No time slots yet. Tap “+ Slot” to schedule the first team.':'The schedule is being prepared. Please check back soon.'}</div>`;
  else if(filter&&!sorted.some(matches))html='<div class="empty">No teams match your search.</div>';
  $('#list').innerHTML=html;
  if(detailId)showDetail(detailId);
}

/* ---------- modals ---------- */
function modal(inner){detailId=null;$('#modalHost').innerHTML=`<div class="modal" id="mod"><div class="sheet">${inner}</div></div>`;$('#mod').addEventListener('click',e=>{if(e.target.id==='mod')closeModal()})}
function closeModal(){detailId=null;$('#modalHost').innerHTML=''}

function showDetail(id){
  const s=slots.find(x=>x.id===id);
  if(!s){closeModal();return}
  const sc=document.querySelector('.sheet')?.scrollTop||0;
  const m=s.members||[],nSongs=(s.songs||[]).filter(x=>x&&x.title).length,open=openIds.has(s.id),wn=(s.welcomerIds||[]).map(id=>(welcomers.find(w=>w.id===id)||{}).name).filter(Boolean);
  modal(`<h2>${esc(s.church)}</h2>
  <p class="sub">${fmt(s.start)} – ${fmt(s.start+s.dur)}${s.stage?' · '+esc(s.stage):''}</p>
  <div class="info">
    ${s.address?`<div class="addr">${esc(s.address)}</div>`:''}
    ${s.pastor||s.pastorPhone?`<div><b>Pastor</b>${esc(s.pastor)}${s.pastorPhone?(s.pastor?' · ':'')+telLink(s.pastorPhone):''}</div>`:''}
    ${s.leadName||s.leadPhone?`<div><b>Lead</b>${esc(s.leadName)}${s.leadPhone?(s.leadName?' · ':'')+telLink(s.leadPhone):''}</div>`:''}
    ${s.prayer?`<div><b>Prayer</b>${esc(s.prayer)}</div>`:''}
    ${s.projection||s.sound?`<div><b>In charge</b>${[s.projection?'Projection: '+esc(s.projection)+dutyTime(s,'proj'):'',s.sound?'Sound: '+esc(s.sound)+dutyTime(s,'sound'):''].filter(Boolean).join(' · ')}</div>`:''}
    ${wn.length?`<div><b>Welcomers</b>${esc(wn.join(', '))}</div>`:''}
    ${m.length?`<div class="chips">${m.map(x=>`<span class="chip">${esc(x.name)}${x.instrument?` · <em>${esc(x.instrument)}</em>`:''}</span>`).join('')}</div>`:''}
  </div>
  ${nSongs?`<button class="more" data-tog="${esc(s.id)}">Song list (${nSongs}) ${open?'▲':'▼'}</button>${open?songsHtml(s):''}`:''}
  <div class="acts">${isAdmin?`<button class="sm" data-edit="${esc(s.id)}">Edit</button><button class="sm danger" data-del="${esc(s.id)}">${armed===s.id?'Tap again to delete':'Delete'}</button>`:''}<button class="sm" id="cancel" style="margin-left:auto">Close</button></div>`);
  detailId=id;
  $('#cancel').onclick=closeModal;
  const sh=document.querySelector('.sheet');if(sh)sh.scrollTop=sc;
}

function timeOptions(sel){const o=[];for(let m=info.startMin;m<endMin();m+=30)o.push(m);if(sel!=null&&!o.includes(sel))o.unshift(sel);return o.map(m=>`<option value="${m}"${m===sel?' selected':''}>${fmt(m)}</option>`).join('')}
function endOptions(start,sel){const o=[];for(let m=start+30;m<=endMin();m+=30)o.push(m);sel=Math.min(sel,endMin());if(sel>start&&!o.includes(sel))o.push(sel);return o.map(m=>`<option value="${m}"${m===sel?' selected':''}>${fmt(m)}</option>`).join('')}
const volFor=r=>volunteers.filter(v=>(v.entries||[]).some(e=>nrm(e.role)===nrm(r))).map(v=>`<option value="${esc(v.name)}">`).join('');
function dutyRow(k,label,name,f,t,s){
  const a=f!=null?f:s.start,b=t!=null?t:s.start+s.dur;
  return `<div class="entrow duty" data-duty="${k}"><input id="f_${k}" list="dl_${k}" placeholder="${label} – name" value="${esc(name)}"><div class="row2"><select id="f_${k}From" aria-label="${label} from">${timeOptions(a)}</select><select id="f_${k}To" aria-label="${label} to">${endOptions(a,b)}</select></div><div class="dnote" id="dn_${k}"></div></div>`;
}
function dutyNote(k){
  const box=document.getElementById('dn_'+k);if(!box)return;
  const nm=nrm($('#f_'+k).value),v=nm&&volunteers.find(x=>nrm(x.name)===nm);
  if(!v){box.textContent='';box.className='dnote';return}
  const role=k==='proj'?'projection':'sound',es=(v.entries||[]).filter(x=>nrm(x.role)===role);
  const f=+$('#f_'+k+'From').value,t=+$('#f_'+k+'To').value,hasAv=v.availFrom!=null;
  const inAv=!hasAv||(f>=v.availFrom&&t<=v.availTo);
  const msgs=[];
  if(hasAv)msgs.push('Available '+fmt(v.availFrom)+' – '+fmt(v.availTo));
  if(!es.length)msgs.push('no '+role+' role on the Team page');
  const ok=inAv&&es.length;
  box.textContent=(ok?'':'⚠ ')+(inAv?'':'Outside available time. ')+msgs.join(' · ');
  box.className='dnote'+(ok?'':' warn');
}
function dutyTime(s,k){const f=s[k==='proj'?'projFrom':'soundFrom'],t=s[k==='proj'?'projTo':'soundTo'];return f!=null&&t!=null&&(f!==s.start||t!==s.start+s.dur)?' ('+fmt(f)+' – '+fmt(t)+')':''}
function dutyRange(s,k){const f=s[k==='proj'?'projFrom':'soundFrom'],t=s[k==='proj'?'projTo':'soundTo'];return f!=null&&t!=null&&t>f?{from:f,to:t}:{from:s.start,to:s.start+s.dur}}
function updateFileBar(row){
  const inp=row.querySelector('[data-k=file]'),nf=inp.files&&inp.files[0];
  let ex=null;try{ex=row.dataset.nofile==='1'?null:JSON.parse(row.dataset.file)}catch{}
  const name=nf?nf.name:((ex&&ex.name)||'');
  row.querySelector('.fb-t').textContent=name?'Replace file':'Attach file (PDF, PPT, Word, image)';
  row.querySelector('.fname').textContent=name;
  row.querySelector('[data-rmfile]').hidden=!name;
}
function songRow(m={}){return `<div class="songrow" data-file="${esc(JSON.stringify(m.file||null))}"><div class="mem" style="margin-bottom:6px"><input placeholder="Song title" value="${esc(m.title)}" data-k="title"><input placeholder="Lyrics link (https://…)" inputmode="url" value="${esc(m.url)}" data-k="url"><button type="button" class="danger" data-rm title="Remove">✕</button></div><textarea placeholder="Or paste the lyrics here. Leave a blank line between verses. Start a section with Verse, Chorus, Bridge…" data-k="lyrics">${esc(m.lyrics)}</textarea><div class="filebar"><label class="filebtn"><span class="fb-t"></span><input type="file" data-k="file" accept=".pdf,.ppt,.pptx,.doc,.docx,.odp,.png,.jpg,.jpeg"></label><span class="fname"></span><button type="button" class="sm danger" data-rmfile hidden>Remove file</button></div></div>`}
function memRow(m={}){return `<div class="mem"><input placeholder="Name" value="${esc(m.name)}" data-k="name"><input placeholder="Instrument" list="instr" value="${esc(m.instrument)}" data-k="instrument"><button type="button" class="danger" data-rm title="Remove">✕</button></div>`}

function openForm(slot,preset){
  const s=slot||{dur:60,start:preset??info.startMin,members:[{}],songs:[{}]};
  modal(`<h2>${slot?'Edit time slot':'Add time slot'}</h2>
  <div class="row2"><div><label>Start time</label><select id="f_start">${timeOptions(s.start)}</select></div>
  <div><label>End time</label><select id="f_end">${endOptions(s.start,s.start+s.dur)}</select></div></div>
  <label>Stage</label><select id="f_stage">${(slot&&!s.stage)?'<option value="" selected>Not set</option>':''}${STAGES.map(t=>`<option${t===(slot?s.stage:'Front Stage')?' selected':''}>${t}</option>`).join('')}</select>
  <label>Church name</label><input id="f_church" value="${esc(s.church)}">
  <label>Church address</label><textarea id="f_address">${esc(s.address)}</textarea>
  <div class="row2"><div><label>Pastor name</label><input id="f_pastor" value="${esc(s.pastor)}"></div><div><label>Pastor contact</label><input id="f_pphone" type="tel" value="${esc(s.pastorPhone)}"></div></div>
  <div class="row2"><div><label>Team lead name</label><input id="f_lead" value="${esc(s.leadName)}"></div><div><label>Lead contact</label><input id="f_lphone" type="tel" value="${esc(s.leadPhone)}"></div></div>
  <label>Prayer point</label><textarea id="f_prayer">${esc(s.prayer)}</textarea>
  <label>In charge for this slot</label>${dutyRow('proj','Projection',s.projection,s.projFrom,s.projTo,s)}${dutyRow('sound','Sound',s.sound,s.soundFrom,s.soundTo,s)}<datalist id="dl_proj">${volFor('Projection')}</datalist><datalist id="dl_sound">${volFor('Sound')}</datalist>
  <label>Welcomers</label>${welcomers.length?`<div class="chips" id="f_wel">${welcomers.map(w=>`<label class="chipck"><input type="checkbox" value="${esc(w.id)}"${(s.welcomerIds||[]).includes(w.id)?' checked':''}><span>${esc(w.name)}</span></label>`).join('')}</div>`:'<p class="sub">Add welcomers on the Welcomers page first.</p>'}
  <label>People &amp; instruments</label><div id="mems">${((s.members&&s.members.length)?s.members:[{}]).map(memRow).join('')}</div>
  <datalist id="instr">${INSTR.map(i=>`<option value="${i}">`).join('')}</datalist>
  <button type="button" class="sm" id="addMem">+ Add person</button>
  <label>Song list</label><div id="songs">${((s.songs&&s.songs.length)?s.songs:[{}]).map(songRow).join('')}</div>
  <button type="button" class="sm" id="addSong">+ Add song</button>
  <div class="err" id="err"></div>
  <div class="acts" style="margin-top:18px"><button class="pri" id="save" style="flex:1">${slot?'Save changes':'Add to schedule'}</button><button id="cancel">Cancel</button></div>`);
  ['proj','sound'].forEach(k=>{
    $('#f_'+k+'From').onchange=()=>{const f=+$('#f_'+k+'From').value,cur=+$('#f_'+k+'To').value;$('#f_'+k+'To').innerHTML=endOptions(f,cur>f?cur:Math.min(f+60,endMin()));dutyNote(k)};
    $('#f_'+k+'To').onchange=()=>dutyNote(k);$('#f_'+k).oninput=()=>dutyNote(k);dutyNote(k);
  });
  $('#f_start').onchange=()=>{const st=+$('#f_start').value,cur=+$('#f_end').value;$('#f_end').innerHTML=endOptions(st,cur>st?cur:st+60)};
  $('#addSong').onclick=()=>{$('#songs').insertAdjacentHTML('beforeend',songRow());const r=$('#songs').lastElementChild;updateFileBar(r);r.querySelector('input').focus()};
  $('#songs').onclick=e=>{const t=e.target;if(t.dataset.rm!==undefined){const r=t.closest('.songrow');if($('#songs').children.length>1)r.remove();else{r.querySelectorAll('input,textarea').forEach(i=>{i.value=''});r.dataset.nofile='1';updateFileBar(r)}}else if(t.dataset.rmfile!==undefined){const r=t.closest('.songrow');r.querySelector('[data-k=file]').value='';r.dataset.nofile='1';updateFileBar(r)}};
  $('#songs').addEventListener('change',e=>{const inp=e.target;if(inp.type!=='file')return;const f=inp.files[0],row=inp.closest('.songrow');if(f&&f.size>MAX_MB*1024*1024){inp.value='';$('#err').textContent='That file is bigger than '+MAX_MB+' MB.'}else if(f){row.dataset.nofile='';$('#err').textContent=''}updateFileBar(row)});
  document.querySelectorAll('#songs .songrow').forEach(updateFileBar);
  $('#addMem').onclick=()=>{$('#mems').insertAdjacentHTML('beforeend',memRow());$('#mems').lastElementChild.querySelector('input').focus()};
  $('#mems').onclick=e=>{if(e.target.dataset.rm!==undefined){const r=e.target.closest('.mem');if($('#mems').children.length>1)r.remove();else r.querySelectorAll('input').forEach(i=>i.value='')}};
  $('#cancel').onclick=closeModal;
  $('#save').onclick=async()=>{
    const start=+$('#f_start').value,end=+$('#f_end').value,dur=end-start,church=$('#f_church').value.trim();
    const err=t=>{$('#err').textContent=t};
    if(!church)return err('Please enter the church name.');
    if(dur<=0)return err('End time must be after the start time.');
    if(start+dur>endMin())return err('This slot runs past the end of the event.');
    const clash=slots.find(o=>o.id!==slot?.id&&o.start<start+dur&&start<o.start+o.dur);
    if(clash)return err(`Overlaps with ${clash.church} (${fmt(clash.start)} – ${fmt(clash.start+clash.dur)}).`);
    const members=[...document.querySelectorAll('#mems .mem')].map(r=>({name:r.querySelector('[data-k=name]').value.trim(),instrument:r.querySelector('[data-k=instrument]').value.trim()})).filter(m=>m.name||m.instrument);
    const songs=[],keep=new Set(),oldFiles=((slot&&slot.songs)||[]).map(x=>x.file&&x.file.path).filter(Boolean);
    $('#save').disabled=true;
    try{
      for(const r of document.querySelectorAll('#songs .songrow')){
        const title=r.querySelector('[data-k=title]').value.trim();if(!title)continue;
        let file=null;const nf=r.querySelector('[data-k=file]').files[0];
        if(nf){
          $('#err').textContent='Uploading '+nf.name+'…';
          const path=(crypto.randomUUID?crypto.randomUUID():Date.now()+Math.random().toString(36).slice(2))+'/'+nf.name.replace(/[^\w.\- ]+/g,'_');
          const up=await sb.storage.from(BUCKET).upload(path,nf,{contentType:MIME[extOf(nf.name)]||nf.type||'application/octet-stream'});
          if(up.error)throw up.error;
          file={name:nf.name,path};
        }else if(r.dataset.nofile!=='1'){try{file=JSON.parse(r.dataset.file)}catch{}}
        if(file&&file.path)keep.add(file.path);
        songs.push({title,url:safeUrl(r.querySelector('[data-k=url]').value),lyrics:r.querySelector('[data-k=lyrics]').value.replace(/\r\n?/g,'\n').trim(),file:file&&file.path?file:null});
      }
    }catch(e){$('#save').disabled=false;return err('Could not upload the file. Use PDF, PPT, Word or an image under '+MAX_MB+' MB.')}
    $('#err').textContent='';
    const id=slot?.id||'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    const data={start,dur,church,stage:$('#f_stage').value,address:$('#f_address').value.trim(),pastor:$('#f_pastor').value.trim(),pastorPhone:$('#f_pphone').value.trim(),leadName:$('#f_lead').value.trim(),leadPhone:$('#f_lphone').value.trim(),prayer:$('#f_prayer').value.trim(),projection:$('#f_proj').value.trim(),projFrom:+$('#f_projFrom').value,projTo:+$('#f_projTo').value,sound:$('#f_sound').value.trim(),soundFrom:+$('#f_soundFrom').value,soundTo:+$('#f_soundTo').value,welcomerIds:[...document.querySelectorAll('#f_wel input:checked')].map(i=>i.value),given:(slot&&slot.given)||0,extra:(slot&&slot.extra)||0,members,songs};
    $('#save').disabled=true;
    const {error}=await sb.from('slots').upsert({id,start_min:start,data});
    if(error){$('#save').disabled=false;return err('Could not save. Please check you are still signed in as admin.')}
    const orphans=oldFiles.filter(p=>!keep.has(p));if(orphans.length)sb.storage.from(BUCKET).remove(orphans).catch(()=>{});
    closeModal();toast(slot?'Slot updated':'Slot added');openIds.add(id);await refresh();
  };
}

function openSettings(){
  modal(`<h2>Event settings</h2>
  <label>Event name</label><input id="e_title" value="${esc(info.title)}">
  <div class="row2"><div><label>Date</label><input id="e_date" type="date" value="${esc(info.date)}"></div><div><label>Hours</label><input id="e_hours" type="number" min="1" max="24" value="${info.hours}"></div></div>
  <label>Venue</label><input id="e_venue" value="${esc(info.venue)}">
  <label>Starts at</label><select id="e_start">${Array.from({length:48},(_,i)=>i*30).map(m=>`<option value="${m}"${m===info.startMin?' selected':''}>${fmt(m)}</option>`).join('')}</select>
  <label>Viewer passcode</label><input id="e_code" placeholder="Loading…" autocomplete="off">
  <div class="err" id="err"></div>
  <div class="acts" style="margin-top:18px"><button class="pri" id="save" style="flex:1">Save</button><button id="cancel">Cancel</button></div>`);
  sb.from('secrets').select('value').eq('key','viewer_passcode').maybeSingle().then(r=>{const el=$('#e_code');if(el){el.value=(r.data&&r.data.value)||'';el.placeholder='Passcode viewers type to see the schedule'}});
  $('#cancel').onclick=closeModal;
  $('#save').onclick=async()=>{
    const hours=Math.max(1,Math.min(24,+$('#e_hours').value||12));
    const data={title:$('#e_title').value.trim()||DEF.title,date:$('#e_date').value||DEF.date,venue:$('#e_venue').value.trim()||DEF.venue,startMin:+$('#e_start').value,hours};
    const code=$('#e_code').value.trim();
    if(!code)return $('#err').textContent='The viewer passcode cannot be empty.';
    const a=await sb.from('event').upsert({id:1,data});
    const b=await sb.from('secrets').upsert({key:'viewer_passcode',value:code});
    if(a.error||b.error)return $('#err').textContent='Could not save. Please check you are still signed in as admin.';
    closeModal();toast('Settings saved');await refresh();
  };
}

function scheduleText(){
  const L=[`${info.title}`,`${dateTxt()} · ${info.venue}`,''];
  [...slots].sort((a,b)=>a.start-b.start).forEach(s=>L.push(`${fmt(s.start)} – ${fmt(s.start+s.dur)}  ${s.church}${s.stage?' ['+s.stage+']':''}${s.pastor?' (Pastor '+s.pastor+')':''}`));
  return L.join('\n');
}
function openCopy(){
  modal(`<h2>Schedule text</h2><p class="sub">Copy and paste into WhatsApp or a message.</p><textarea id="ct" style="min-height:240px" readonly>${esc(scheduleText())}</textarea>
  <div class="acts"><button class="pri" id="cp" style="flex:1">Copy</button><button id="cancel">Close</button></div>`);
  $('#cancel').onclick=closeModal;
  $('#cp').onclick=async()=>{try{await navigator.clipboard.writeText($('#ct').value);toast('Copied')}catch{$('#ct').select();toast('Press and hold to copy')}};
}


/* ---------- welcomers + refreshments ---------- */
const rid=p=>p+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
const sortedSlots=()=>[...slots].sort((a,b)=>a.start-b.start);
const slotRow=s=>{const {id,...d}=s;return{id,start_min:s.start,data:d}};
const saveExtra=(id,data)=>sb.from('extras').upsert({id,data});
const saveWelcomers=()=>saveExtra('welcomers',{list:welcomers});
const saveRefr=()=>saveExtra('refreshments',refr);
const arm=k=>{armed=k;render();setTimeout(()=>{if(armed===k){armed=null;render()}},3500)};
function personLine(label,name,phone){const t=[esc(name),telLink(phone)].filter(Boolean).join(' · ');return t?`<div><b>${label}</b>${t}</div>`:''}
function wSlotHtml(s){
  const m=s.members||[];
  return `<div class="wslot" style="--c:${STAGE_C[s.stage]||'var(--gold)'}"><div class="wt">${fmt(s.start)} – ${fmt(s.start+s.dur)}${s.stage?' · '+esc(s.stage):''}</div><div class="wc">${esc(s.church)}</div><div class="info">${s.address?`<div class="addr">${esc(s.address)}</div>`:''}${personLine('Pastor',s.pastor,s.pastorPhone)}${personLine('Lead',s.leadName,s.leadPhone)}${m.length?`<div class="chips">${m.map(x=>`<span class="chip">${esc(x.name)}${x.instrument?` · <em>${esc(x.instrument)}</em>`:''}</span>`).join('')}</div>`:''}</div></div>`;
}
function welcomersHtml(){
  if(!welcomers.length)return `<div class="empty">${isAdmin?'No welcomers yet. Tap “+ Welcomer” to add the first one.':'The welcomers will be listed here soon.'}</div>`;
  const sorted=sortedSlots();
  let html=welcomers.map(w=>{
    const mine=sorted.filter(s=>(s.welcomerIds||[]).includes(w.id));
    return `<section class="wcard"><div class="whead"><div><h3>${esc(w.name)}</h3>${w.phone?`<div class="sub">${telLink(w.phone)}</div>`:''}</div>${isAdmin?`<div class="acts" style="margin:0"><button class="sm" data-wedit="${esc(w.id)}">Edit</button><button class="sm danger" data-wdel="${esc(w.id)}">${armed==='w'+w.id?'Tap again':'Delete'}</button></div>`:''}</div><div class="sub">${mine.length} ${mine.length===1?'slot':'slots'}</div>${mine.map(wSlotHtml).join('')||`<div class="gap" style="margin-top:8px"><span>No slots assigned yet${isAdmin?' · tap Edit to choose':''}</span></div>`}</section>`;
  }).join('');
  const un=sorted.filter(s=>!(s.welcomerIds||[]).some(id=>welcomers.some(w=>w.id===id)));
  if(un.length)html+=`<section class="wcard"><div class="whead"><h3>Not assigned to a welcomer yet</h3></div>${un.map(s=>`<div class="gap" style="margin-top:6px"><span>${fmt(s.start)} – ${fmt(s.start+s.dur)} · ${esc(s.church)}</span></div>`).join('')}</section>`;
  return html;
}
function openWelcomer(w){
  const sorted=sortedSlots();
  const mine=new Set(w?sorted.filter(s=>(s.welcomerIds||[]).includes(w.id)).map(s=>s.id):[]);
  modal(`<h2>${w?'Edit welcomer':'Add welcomer'}</h2><label>Name</label><input id="w_name" value="${esc(w&&w.name)}"><label>Phone (optional)</label><input id="w_phone" type="tel" value="${esc(w&&w.phone)}">
  <label>Slots for this welcomer</label>
  ${sorted.length?`<div class="row2"><select id="w_from">${timeOptions(info.startMin)}</select><select id="w_to">${endOptions(info.startMin,endMin())}</select></div><button type="button" class="sm" id="w_range" style="margin-top:6px">Select all slots in this time range</button>
  <div class="slotpick" id="w_slots">${sorted.map(s=>`<label class="slotck"><input type="checkbox" value="${esc(s.id)}"${mine.has(s.id)?' checked':''}><span><b>${fmt(s.start)} – ${fmt(s.start+s.dur)}</b> · ${esc(s.church)}</span></label>`).join('')}</div>`:'<p class="sub">No slots are scheduled yet.</p>'}
  <div class="err" id="err"></div><div class="acts" style="margin-top:18px"><button class="pri" id="save" style="flex:1">Save</button><button id="cancel">Cancel</button></div>`);
  $('#cancel').onclick=closeModal;
  const rb=$('#w_range');
  if(rb)rb.onclick=()=>{const f=+$('#w_from').value,t=+$('#w_to').value;document.querySelectorAll('#w_slots input').forEach(i=>{const s=slots.find(x=>x.id===i.value);if(s)i.checked=s.start>=f&&s.start+s.dur<=t})};
  $('#save').onclick=async()=>{
    const name=$('#w_name').value.trim(),phone=$('#w_phone').value.trim();
    if(!name)return $('#err').textContent='Please enter a name.';
    const rec={id:w?w.id:rid('w'),name,phone},old=welcomers;
    const chosen=new Set([...document.querySelectorAll('#w_slots input:checked')].map(i=>i.value));
    welcomers=w?welcomers.map(x=>x.id===w.id?rec:x):[...welcomers,rec];
    $('#save').disabled=true;
    const {error}=await saveWelcomers();
    if(error){welcomers=old;$('#save').disabled=false;return $('#err').textContent='Could not save. Did you run the latest supabase.sql?'}
    const changed=[];
    slots.forEach(s=>{const ids=s.welcomerIds||[],has=ids.includes(rec.id),want=chosen.has(s.id);if(has!==want){s.welcomerIds=want?[...ids,rec.id]:ids.filter(x=>x!==rec.id);changed.push(s)}});
    closeModal();toast(w?'Welcomer updated':'Welcomer added');render();
    if(changed.length){const rs=await Promise.all(changed.map(s=>sb.from('slots').upsert(slotRow(s))));if(rs.some(r=>r.error)){toast('Some slots could not be saved');refresh()}}
  };
}
function sandwichHtml(){
  const sw=refr.sw||{},m=sw.made||0,l=sw.left||0;
  const tile=(n,t)=>`<div class="rstat"><b>${n}</b><small>${t}</small></div>`;
  const row=(label,k,val)=>`<div class="madebar" style="margin-top:6px"><span>${label}</span><div class="stp"><button class="sm" data-sw="${k}:-1">−</button><input type="number" min="0" data-swin="${k}" value="${val}"><button class="sm" data-sw="${k}:1">+</button></div></div>`;
  return `<div class="grp" style="--c:var(--gold);margin-top:14px"><h2>Sandwiches</h2><span>${m} made · ${l} left over</span></div><div class="rstats" style="grid-template-columns:repeat(2,1fr)">${tile(m,'Made')}${tile(l,'Left over')}</div>`+(isAdmin?row('Sandwiches made','made',m)+row('Sandwiches left over','left',l):'');
}
const SNACK_MADE=100;
function refreshHtml(){
  const sorted=sortedSlots();
  const needed=sorted.reduce((t,s)=>t+(s.members||[]).length,0),given=sorted.reduce((t,s)=>t+(s.given||0),0),made=SNACK_MADE,extra=sorted.reduce((t,s)=>t+(s.extra||0),0);
  const tile=(n,l)=>`<div class="rstat"><b>${n}</b><small>${l}</small></div>`;
  let html=`<div class="rstats main">${tile(needed,'Boxes needed')}${tile(given,'Given')}${tile(extra,'Extra given')}${tile(made-given-extra,'In hand')}${tile(Math.max(0,needed-given),'Still to give')}</div>`;
  const teamFor=role=>{const re=role==='sandwich'?/sandwich/i:/snack/i,have=new Set(refr.crew.filter(c=>c.role===role).map(c=>nrm(c.name)));
    return volunteers.filter(v=>!have.has(nrm(v.name))).map(v=>({v,es:(v.entries||[]).filter(e=>re.test(e.role)).sort((a,b)=>a.from-b.from)})).filter(x=>x.es.length).sort((a,b)=>a.es[0].from-b.es[0].from)
      .map(({v,es})=>`<div class="crewrow"><div class="rb"><b>${esc(v.name)}</b><span class="rs">${es.map(e=>esc(e.role)+' · '+fmt(e.from)+' – '+fmt(e.to)).join(' · ')}</span></div></div>`).join('')};
  const crewGrp=(role,label)=>{const tm=teamFor(role),l=refr.crew.filter(c=>c.role===role).sort((a,b)=>(a.from==null?-1:a.from)-(b.from==null?-1:b.from));return `<div class="grp" style="--c:var(--gold);margin-top:14px"><h2>${label}</h2><span>${l.length+(tm?tm.split('crewrow"').length-1:0)}</span></div>${l.map(c=>`<div class="crewrow"><div class="rb"><b>${esc(c.name)}</b>${c.phone?' · '+telLink(c.phone):''}<span class="rs">${c.from!=null&&c.to!=null?fmt(c.from)+' – '+fmt(c.to):'All day'}</span></div>${isAdmin?`<div class="acts" style="margin:0"><button class="sm" data-cedit="${esc(c.id)}">Edit</button><button class="sm danger" data-cdel="${esc(c.id)}">${armed==='c'+c.id?'Tap again':'✕'}</button></div>`:''}</div>`).join('')+tm||'<div class="gap"><span>No one added yet</span></div>'}`};
  html+=crewGrp('snack','Snack boxes · in charge')+crewGrp('sandwich','Sandwiches · in charge');
  html+=`<div class="grp" style="--c:var(--gold);margin-top:14px"><h2>Snack boxes given</h2><span>${given}/${needed}</span></div>`;
  html+=sorted.length?sorted.map(s=>{const n=(s.members||[]).length,g=s.given||0,x=s.extra||0;return `<div class="teambox"><div class="crewrow${n&&g>=n?' done':''}"><div class="rb"><b>${esc(s.church)}</b><span class="rs">${fmt(s.start)} – ${fmt(s.start+s.dur)} · ${n} ${n===1?'member':'members'}</span></div><div class="stp">${isAdmin?`<button class="sm" data-give="${esc(s.id)}:-1">−</button>`:''}<span class="gv">${g}/${n}</span>${isAdmin?`<button class="sm" data-give="${esc(s.id)}:1">+</button><button class="sm" data-give="${esc(s.id)}:all">All</button>`:''}</div></div>`+(isAdmin||x?`<div class="crewrow xrow"><div class="rb"><span class="rs">Extra boxes · ${esc(s.church)}</span></div><div class="stp">${isAdmin?`<button class="sm" data-give="${esc(s.id)}:x-1">−</button>`:''}<span class="gv">${x}</span>${isAdmin?`<button class="sm" data-give="${esc(s.id)}:x1">+</button>`:''}${isAdmin?'<button class="sm" style="visibility:hidden" tabindex="-1" aria-hidden="true">All</button>':''}</div></div>`:'')+'</div>'}).join(''):'<div class="gap"><span>No teams scheduled yet</span></div>';
  html+=sandwichHtml();
  return html;
}
function openCrew(c){
  const cf=c&&c.from!=null?c.from:info.startMin,ct=c&&c.to!=null?c.to:endMin();
  modal(`<h2>${c?'Edit person':'Add person'}</h2><label>Name</label><input id="c_name" value="${esc(c&&c.name)}"><label>Phone (optional)</label><input id="c_phone" type="tel" value="${esc(c&&c.phone)}"><label>Designated time</label><div class="row2"><select id="c_from">${timeOptions(cf)}</select><select id="c_to">${endOptions(cf,ct)}</select></div><label>In charge of</label><select id="c_role"><option value="snack"${c&&c.role==='sandwich'?'':' selected'}>Snack boxes</option><option value="sandwich"${c&&c.role==='sandwich'?' selected':''}>Sandwiches</option></select><div class="err" id="err"></div><div class="acts" style="margin-top:18px"><button class="pri" id="save" style="flex:1">Save</button><button id="cancel">Cancel</button></div>`);
  $('#cancel').onclick=closeModal;
  $('#c_from').onchange=()=>{const f=+$('#c_from').value,cur=+$('#c_to').value;$('#c_to').innerHTML=endOptions(f,cur>f?cur:Math.min(f+60,endMin()))};
  $('#save').onclick=async()=>{
    const name=$('#c_name').value.trim();
    if(!name)return $('#err').textContent='Please enter a name.';
    const rec={id:c?c.id:rid('c'),name,phone:$('#c_phone').value.trim(),role:$('#c_role').value,from:+$('#c_from').value,to:+$('#c_to').value},old=refr;
    refr={...refr,crew:c?refr.crew.map(x=>x.id===c.id?rec:x):[...refr.crew,rec]};
    $('#save').disabled=true;
    const {error}=await saveRefr();
    if(error){refr=old;$('#save').disabled=false;return $('#err').textContent='Could not save. Did you run the latest supabase.sql?'}
    closeModal();toast('Saved');render();
  };
}
function handleExtra(d){
  if(!isAdmin)return false;
  if(d.wedit!==undefined){openWelcomer(welcomers.find(w=>w.id===d.wedit));return true}
  if(d.cedit!==undefined){openCrew(refr.crew.find(c=>c.id===d.cedit));return true}
  if(d.wdel!==undefined){
    if(armed==='w'+d.wdel){armed=null;const old=welcomers;welcomers=welcomers.filter(w=>w.id!==d.wdel);render();saveWelcomers().then(r=>{if(r.error){welcomers=old;toast('Could not delete');render()}})}else arm('w'+d.wdel);
    return true;
  }
  if(d.cdel!==undefined){
    if(armed==='c'+d.cdel){armed=null;const old=refr;refr={...refr,crew:refr.crew.filter(c=>c.id!==d.cdel)};render();saveRefr().then(r=>{if(r.error){refr=old;toast('Could not delete');render()}})}else arm('c'+d.cdel);
    return true;
  }
  if(d.vcadd!==undefined){
    const inp=document.getElementById('vc-'+d.vcadd),t=inp&&inp.value.trim();if(!t)return true;
    volunteers=volunteers.map(v=>v.id===d.vcadd?{...v,comments:[...(v.comments||[]),{id:rid('m'),text:t,at:new Date().toISOString()}]}:v);
    render();saveVol().then(r=>{if(r.error){toast('Could not save');refresh()}});return true;
  }
  if(d.vcdel!==undefined){
    const [vid,cid]=d.vcdel.split(':');
    volunteers=volunteers.map(v=>v.id===vid?{...v,comments:(v.comments||[]).filter(c=>c.id!==cid)}:v);
    render();saveVol().then(r=>{if(r.error){toast('Could not save');refresh()}});return true;
  }
  if(d.vedit!==undefined){openVolunteer(volunteers.find(v=>v.id===d.vedit));return true}
  if(d.vdel!==undefined){
    if(armed==='v'+d.vdel){armed=null;const old=volunteers;volunteers=volunteers.filter(v=>v.id!==d.vdel);render();saveVol().then(r=>{if(r.error){volunteers=old;toast('Could not delete');render()}})}else arm('v'+d.vdel);
    return true;
  }
  if(d.made!==undefined){setMade((refr.made||0)+(+d.made));return true}
  if(d.sw!==undefined){const [k,dl]=d.sw.split(':');setSw(k,((refr.sw||{})[k]||0)+(+dl));return true}
  if(d.give!==undefined){
    const [id,how]=d.give.split(':'),s=slots.find(x=>x.id===id);if(!s)return true;
    if(how[0]==='x'){s.extra=Math.max(0,Math.min(99,(s.extra||0)+(+how.slice(1))))}else{
    const n=(s.members||[]).length,cap=n||50;
    s.given=how==='all'?n:Math.max(0,Math.min(cap,(s.given||0)+(+how)))}
    render();sb.from('slots').upsert(slotRow(s)).then(r=>{if(r.error){toast('Could not save');refresh()}});
    return true;
  }
  return false;
}
function setSw(k,n){
  n=Math.max(0,Math.floor(+n||0));refr={...refr,sw:{...(refr.sw||{}),[k]:n}};render();
  saveRefr().then(r=>{if(r.error){toast('Could not save');refresh()}});
}
function setMade(n){
  n=Math.max(0,Math.floor(+n||0));refr={...refr,made:n};render();
  saveRefr().then(r=>{if(r.error){toast('Could not save');refresh()}});
}

/* ---------- My tasks (everyone) ---------- */
const ME_KEY='revive_me';
const nrm=x=>String(x||'').trim().toLowerCase();
const whenTxt=iso=>{try{return new Date(iso).toLocaleString('en-IN',{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'})}catch{return''}};
function pickMe(id){meId=id||'';store.set(ME_KEY,meId);render()}
function people(){
  const out=[...volunteers],seen=new Set(out.map(v=>nrm(v.name)));
  [...welcomers.map(w=>({id:'x:'+w.id,name:w.name})),...(refr.crew||[]).map(c=>({id:'x:'+c.id,name:c.name}))].forEach(p=>{const k=nrm(p.name);if(k&&!seen.has(k)){seen.add(k);out.push({id:p.id,name:p.name,entries:[],comments:[]})}});
  return out;
}
const doneKey=v=>'revive_done_'+v.id;
function getDone(v){try{return JSON.parse(store.get(doneKey(v))||'{}')}catch{return{}}}
function toggleTick(key){const v=people().find(x=>x.id===meId);if(!v)return;const d=getDone(v);if(d[key])delete d[key];else d[key]=1;store.set(doneKey(v),JSON.stringify(d));render()}
function myTasks(v){
  const n=nrm(v.name);let items=[];
  (v.entries||[]).forEach((e,i)=>items.push({from:e.from,to:e.to,title:e.role,sub:'',key:'r'+i+'-'+e.role}));
  sortedSlots().forEach(s=>{
    const where=s.church+(s.stage?' · '+s.stage:''),t={from:s.start,to:s.start+s.dur,sub:where};
    if(nrm(s.projection)===n)items.push({...t,...dutyRange(s,'proj'),title:'Projection',key:'p'+s.id});
    if(nrm(s.sound)===n)items.push({...t,...dutyRange(s,'sound'),title:'Sound',key:'s'+s.id});
    if((s.welcomerIds||[]).some(id=>nrm((welcomers.find(w=>w.id===id)||{}).name)===n)){
      items.push({...t,title:'Welcome the team',key:'w'+s.id});
      items.push({from:s.start-60,to:s.start,title:'Phone Call the lead'+(s.leadName?' – '+s.leadName:''),sub:where+' · slot starts '+fmt(s.start),tel:s.leadPhone,key:'wc'+s.id});
    }
  });
  refr.crew.filter(c=>nrm(c.name)===n).forEach(c=>items.push({from:c.from!=null?c.from:null,to:c.to,title:c.role==='sandwich'?'Sandwiches in charge':'Snack boxes in charge',sub:'Refreshments',key:'c'+c.id}));
  const slotTitles=new Set(items.filter(i=>i.key[0]!=='r').map(i=>nrm(i.title)));
  items=items.filter(i=>i.key[0]!=='r'||!slotTitles.has(nrm(i.title)));
  return items.sort((a,b)=>((a.from==null)-(b.from==null))||((a.from||0)-(b.from||0)));
}
function meHtml(){
  const P=people();
  if(!P.length)return `<div class="empty">The team list is not ready yet. Please check back soon.</div>`;
  const v=P.find(x=>x.id===meId);
  if(!v)return `<div class="grp" style="--c:var(--gold)"><h2>Who are you?</h2><span>Tap your name</span></div><div class="chips" style="margin-top:10px">${[...P].sort((a,b)=>a.name.localeCompare(b.name)).map(x=>`<button class="chip pickme" data-me="${esc(x.id)}">${esc(x.name)}</button>`).join('')}</div>`;
  const items=myTasks(v),done=getDone(v);
  let html=`<div class="whead" style="margin-bottom:8px"><div><h3>Hi, ${esc(v.name)}</h3><div class="sub">Your to-do list</div>${v.availFrom!=null?`<div class="sub">Available ${fmt(v.availFrom)} – ${fmt(v.availTo)}</div>`:''}</div><button class="sm" data-me="">Not you?</button></div>`;
  html+=items.length?items.map(t=>`<div class="todo${done[t.key]?' done':''}"><button class="tick" data-tick="${esc(t.key)}" aria-label="Mark done">${done[t.key]?'✓':''}</button><div class="tb"><b>${esc(t.title)}</b><span class="rs">${[t.from!=null?fmt(t.from)+' – '+fmt(t.to):'',t.sub].filter(Boolean).join(' · ')}</span>${t.tel?`<span class="rs">${telLink(t.tel)}</span>`:''}</div></div>`).join('')+`<div class="sub" style="margin:6px 2px">Ticks are saved on this device only.</div>`:`<div class="gap"><span>Nothing assigned to you yet</span></div>`;
  const myW=welcomers.filter(w=>nrm(w.name)===nrm(v.name)).map(w=>w.id),wsl=sortedSlots().filter(x=>(x.welcomerIds||[]).some(id=>myW.includes(id)));
  if(wsl.length)html+=`<div class="grp" style="--c:var(--gold);margin-top:14px"><h2>Welcoming</h2><span>${wsl.length} ${wsl.length===1?'slot':'slots'}</span></div>`+wsl.map(wSlotHtml).join('');
  const cm=v.comments||[];
  if(cm.length)html+=`<div class="grp" style="--c:var(--gold);margin-top:14px"><h2>Notes for you</h2><span>${cm.length}</span></div>`+cm.map(c=>`<div class="cmt"><span>${esc(c.text)}<small>${esc(whenTxt(c.at))}</small></span></div>`).join('');
  return html;
}

/* ---------- team roster (admin edits) ---------- */
const ROLES=['Projection','Sound','Welcomer','Snack boxes','Sandwiches','Usher','Prayer cover','Stage hand','Photography','Cleanup'];
const saveVol=()=>saveExtra('volunteers',{list:volunteers});
const knownRoles=()=>[...new Set([...ROLES,...volunteers.flatMap(v=>(v.entries||[]).map(e=>e.role)).filter(Boolean)])];
const overlaps=v=>{const e=v.entries||[];for(let i=0;i<e.length;i++)for(let j=i+1;j<e.length;j++)if(e[i].from<e[j].to&&e[j].from<e[i].to)return true;return false};
function teamHtml(){
  if(!volunteers.length)return `<div class="empty">No volunteers yet. Tap “+ Volunteer” to add a name, their roles and how long they are available.</div>`;
  const roles=[...new Set(volunteers.flatMap(v=>(v.entries||[]).map(e=>e.role)).filter(Boolean))].sort();
  if(teamRole&&!roles.includes(teamRole))teamRole='';
  const people=volunteers.map(v=>({v,es:[...(v.entries||[])].filter(e=>!teamRole||e.role===teamRole).sort((a,b)=>a.from-b.from)})).filter(x=>!teamRole||x.es.length).sort((a,b)=>a.v.name.localeCompare(b.v.name));
  let html=`<div class="madebar" style="border-color:var(--line)"><span>Show</span><select id="teamRole" style="max-width:200px"><option value="">All roles</option>${roles.map(r=>`<option${r===teamRole?' selected':''}>${esc(r)}</option>`).join('')}</select></div><div class="sub" style="margin:0 2px 8px">${people.length} ${people.length===1?'person':'people'}${teamRole?' with the role '+esc(teamRole):''}</div><div class="sub" style="margin:0 2px 10px">Available times only show how long someone can help. Assign the exact Projection and Sound times on each slot; they appear on the person’s “My tasks” list.</div>`;
  html+=people.map(({v,es})=>`<section class="wcard"><div class="whead"><div><h3>${esc(v.name)}</h3>${v.availFrom!=null?`<div class="sub avl">Available ${fmt(v.availFrom)} – ${fmt(v.availTo)}</div>`:''}</div><div class="acts" style="margin:0"><button class="sm" data-vedit="${esc(v.id)}">Edit</button><button class="sm danger" data-vdel="${esc(v.id)}">${armed==='v'+v.id?'Tap again':'Delete'}</button></div></div>${es.map(e=>`<div class="erow"><span class="erole">${esc(e.role)}</span><span class="etime">${fmt(e.from)} – ${fmt(e.to)}</span></div>`).join('')||'<div class="gap" style="margin-top:8px"><span>No roles added yet</span></div>'}${overlaps(v)?'<div class="warn">⚠ Some of this person’s times overlap</div>':''}<div class="cmts">${(v.comments||[]).map(c=>`<div class="cmt"><span>${esc(c.text)}<small>${esc(whenTxt(c.at))}</small></span><button class="sm danger" data-vcdel="${esc(v.id)}:${esc(c.id)}">✕</button></div>`).join('')}<div class="cadd"><input id="vc-${esc(v.id)}" placeholder="Add a comment for ${esc(v.name)}…"><button class="sm pri" data-vcadd="${esc(v.id)}">Add</button></div></div></section>`).join('');
  return html;
}
function entRow(e){return `<div class="entrow"><input class="e_role" list="roles" placeholder="Role (for example Sound)" value="${esc(e.role)}"><div class="row2"><select class="e_from">${timeOptions(e.from)}</select><select class="e_to">${endOptions(e.from,e.to)}</select></div><button type="button" class="sm danger" data-rm>Remove this role</button></div>`}
function openVolunteer(v){
  const ents=(v&&v.entries&&v.entries.length)?v.entries:[{role:'',from:info.startMin,to:endMin()}];
  const av={f:v&&v.availFrom!=null?v.availFrom:info.startMin,t:v&&v.availTo!=null?v.availTo:endMin()};
  modal(`<h2>${v?'Edit volunteer':'Add volunteer'}</h2><label>Name</label><input id="v_name" value="${esc(v&&v.name)}">
  <label>Available time</label><div class="row2"><select id="v_af">${timeOptions(av.f)}</select><select id="v_at">${endOptions(av.f,av.t)}</select></div>
  <label>Roles &amp; times</label><div id="ents">${ents.map(entRow).join('')}</div>
  <datalist id="roles">${knownRoles().map(r=>`<option value="${esc(r)}">`).join('')}</datalist>
  <button type="button" class="sm" id="addEnt">+ Add another role / time</button>
  <div class="err" id="err"></div><div class="acts" style="margin-top:18px"><button class="pri" id="save" style="flex:1">Save</button><button id="cancel">Cancel</button></div>`);
  $('#cancel').onclick=closeModal;
  $('#v_af').onchange=()=>{const f=+$('#v_af').value,cur=+$('#v_at').value;$('#v_at').innerHTML=endOptions(f,cur>f?cur:Math.min(f+60,endMin()))};
  $('#addEnt').onclick=()=>{$('#ents').insertAdjacentHTML('beforeend',entRow({role:'',from:info.startMin,to:endMin()}));$('#ents').lastElementChild.querySelector('input').focus()};
  $('#ents').onclick=e=>{if(e.target.dataset.rm!==undefined){const r=e.target.closest('.entrow');if($('#ents').children.length>1)r.remove();else r.querySelector('.e_role').value=''}};
  $('#ents').addEventListener('change',e=>{if(!e.target.classList.contains('e_from'))return;const r=e.target.closest('.entrow'),f=+e.target.value,cur=+r.querySelector('.e_to').value;r.querySelector('.e_to').innerHTML=endOptions(f,cur>f?cur:Math.min(f+60,endMin()))});
  $('#save').onclick=async()=>{
    const err=t=>{$('#err').textContent=t};
    const name=$('#v_name').value.trim();
    if(!name)return err('Please enter a name.');
    const entries=[...document.querySelectorAll('#ents .entrow')].map(r=>({role:r.querySelector('.e_role').value.trim(),from:+r.querySelector('.e_from').value,to:+r.querySelector('.e_to').value})).filter(e=>e.role);
    const af=+$('#v_af').value,at=+$('#v_at').value;
    const out=entries.find(e=>e.from<af||e.to>at);
    if(out)return err(out.role+' is outside the available time ('+fmt(af)+' – '+fmt(at)+'). Change the role time or widen the available time.');
    const bad=entries.find(e=>e.to<=e.from);
    if(bad)return err('The end time must be after the start time for '+bad.role+'.');
    const rec={...(v||{}),id:v?v.id:rid('v'),name,availFrom:af,availTo:at,entries},old=volunteers;
    volunteers=v?volunteers.map(x=>x.id===v.id?rec:x):[...volunteers,rec];
    $('#save').disabled=true;
    const {error}=await saveVol();
    if(error){volunteers=old;$('#save').disabled=false;return err('Could not save. Did you run the latest supabase.sql?')}
    closeModal();toast(v?'Volunteer updated':'Volunteer added');render();
  };
}

/* ---------- events ---------- */
async function onAct(e){
  const t=e.target.closest('button,[data-open]');if(!t)return;
  const d=t.dataset;
  if(d.open)showDetail(d.open);
  else if(d.me!==undefined)pickMe(d.me);
  else if(d.tick!==undefined)toggleTick(d.tick);
  else if(handleExtra(d)){}
  else if(d.tog){openIds.has(d.tog)?openIds.delete(d.tog):openIds.add(d.tog);render()}
  else if(d.copy){const [sid,ix]=d.copy.split(':');const sl=slots.find(s=>s.id===sid);const txt=String(sl?.songs?.[+ix]?.lyrics||'');try{await navigator.clipboard.writeText(txt);toast('Lyrics copied')}catch{const el=document.getElementById('ly-'+d.copy);if(el){const r=document.createRange();r.selectNodeContents(el);const sel=getSelection();sel.removeAllRanges();sel.addRange(r)}toast('Selected. Press and hold to copy')}}
  else if(d.lyr){openSongs.has(d.lyr)?openSongs.delete(d.lyr):openSongs.add(d.lyr);render()}
  else if(d.add&&isAdmin)openForm(null,+d.add);
  else if(d.edit&&isAdmin)openForm(slots.find(s=>s.id===d.edit));
  else if(d.del&&isAdmin){
    if(armed===d.del){armed=null;const sl=slots.find(s=>s.id===d.del);const paths=((sl&&sl.songs)||[]).map(x=>x.file&&x.file.path).filter(Boolean);const {error}=await sb.from('slots').delete().eq('id',d.del);if(error){toast('Could not delete');render()}else{if(paths.length)sb.storage.from(BUCKET).remove(paths).catch(()=>{});toast('Slot deleted');await refresh()}}
    else{armed=d.del;render();setTimeout(()=>{if(armed===d.del){armed=null;render()}},3500)}
  }
}
$('#list').addEventListener('click',onAct);
$('#modalHost').addEventListener('click',onAct);
$('#list').addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.open){e.preventDefault();showDetail(e.target.dataset.open)}});
$('#q').addEventListener('input',e=>{filter=e.target.value.trim();render()});
$('#tabs').onclick=e=>{const b=e.target.closest('button');if(!b)return;userNav=true;view=b.dataset.v;render()};
$('#addBtn').onclick=()=>view==='welcomers'?openWelcomer():view==='refresh'?openCrew():view==='team'?openVolunteer():openForm(null);
$('#list').addEventListener('change',e=>{if(isAdmin&&e.target.id==='teamRole'){teamRole=e.target.value;render()}else if(isAdmin&&e.target.id==='madeInput')setMade(e.target.value);else if(isAdmin&&e.target.dataset.swin)setSw(e.target.dataset.swin,e.target.value)});
$('#setBtn').onclick=openSettings;
$('#copyBtn').onclick=openCopy;
$('#outBtn').onclick=()=>signOut('');

/* ---------- start ---------- */
(async()=>{
  render();
  if(!sb){
    $('#gate').innerHTML=`<div class="gbox"><h1>REVIVE 2026</h1><p>Setup needed</p><div class="note" style="text-align:left">Open <b>config.js</b> and paste your Supabase project URL and anon key, then redeploy. See README.md.</div></div>`;
    return;
  }
  try{
    const r=await enterAdmin();
    if(r===true)return;
    const code=store.get(KEY);
    if(code&&await enterViewer(code))return;
    showGate(r==='notadmin'?'This account is not an admin.':'');
  }catch(e){showGate('Could not connect. Check your internet and reload.')}
})();
