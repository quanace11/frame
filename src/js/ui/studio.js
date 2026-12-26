/* Studio uses the existing project for an episode. Scene IDs survive reordering and ZIP. */
const PROD_STATES = ['Chưa làm', 'Đang dựng', 'Đã làm chuyển động', 'Đã lồng tiếng', 'Hoàn thành', 'Cần sửa'];
const PROD_TABS = ['Studio', 'Kịch bản', 'Thiết kế', 'Nhân vật', 'Hoạt hình', 'Âm thanh', 'Xuất phim'];
const PROD_TOOLS = [
  ['projects','kho','assets','struct','export'],
  ['script','lines','board','struct','xnotes','director'],
  ['img','layers','scene','prop','partlib','aifx','refs'],
  ['chars','views','rigstudio','drawrig','aichar','partlib'],
  ['comedy','motionlib','fight','gagdf','gagface','director','pq','xsheet'],
  ['lines','record','dialog','sub','gagsnd'],
  ['assemble','batch','video','gif','export','cover']
];
const prodExtra = {
  comedy: ['Diễn xuất hài', () => prodComedy()],
  lines: ['Bảng thoại theo cảnh', () => prodLines()],
  chars: ['Kho nhân vật', () => charLibDialog()],
  views: ['Kiểm tra và đổi góc', () => prodViews()],
  record: ['Thu giọng', () => recDialog()],
  sub: ['Phụ đề', () => subDialog()],
  assemble: ['Xuất cảnh và ghép tập', () => vqScenes()],
  batch: ['Tải từng cảnh · ít lưu trữ', () => prodBatch()]
};
const prodStatus = id => Number(S.ser?.studio?.[id]?.state) || 0;
function prodUpdate(id, change) {
  const studio = { ...S.ser?.studio };
  studio[id] = { ...studio[id], ...change };
  S.ser = { ...S.ser, studio }; scheduleSave();
}
function prodBoard(scenes, list) {
  const ser = S.ser || {}, ep = list.filter(p => p.id !== curProjId && p.series && p.series === ser.name)
    .sort((a,b) => a.season - b.season || a.episode - b.episode);
  const rows = scenes.map((s,i) => {
    const state = prodStatus(S.frames[s.a].id);
    return `<article class="row ${s.a <= S.cur && s.b >= S.cur ? 'current' : ''}">
      <button class="grow" data-go="${i}">${i+1} · ${escHtml(s.name)} <small>${+s.sec.toFixed(2)} s</small></button>
      <select aria-label="Tiến độ cảnh ${i+1}" data-state="${i}">${PROD_STATES.map((v,k) => `<option value="${k}" ${k===state?'selected':''}>${v}</option>`).join('')}</select>
      <button data-play="${i}">▶ Xem</button><button data-lines="${i}">Thoại</button></article>`;
  }).join('');
  return `<div class="row">
    <input class="grow" id="prodTitle" placeholder="Tên phim" maxlength="40" value="${escHtml(ser.name || '')}">
    <label>Phần <input id="prodSeason" class="num" type="number" min="1" max="999" value="${+ser.season || 1}"></label>
    <label>Tập <input id="prodEp" class="num" type="number" min="1" max="999" value="${+ser.ep || 1}"></label>
    <button id="prodKeep">Lưu thông tin</button><button id="prodNew">＋ Tập mới</button></div>
    <div class="row">${ep.map(p => `<button data-project="${escHtml(p.id)}">P${+p.season} · T${+p.episode} · ${escHtml(p.name)}</button>`).join('')}</div>
    <strong>${escHtml(S.projName)} · ${+scenes.reduce((t,s)=>t+s.sec,0).toFixed(2)} giây</strong>
    <progress id="prodProgress" max="${scenes.length}"></progress><p id="prodCount"></p>${rows}`;
}
async function studioDialog(tab = 0) {
  if (playing) stopPlay();
  const scenes = sceneList(), list = await projIndex();
  const items = MENU_GROUPS.flatMap(g => g[1]);
  const tools = PROD_TOOLS[tab].map(k => `<button data-action="${k}">${prodExtra[k]?.[0] || items.find(i => i[0] === k)?.[2] || k}</button>`).join('');
  const v = await modal({ title: 'Studio · ' + S.projName,
    html: `<div class="prod"><nav>${PROD_TABS.map((t,i) => `<button class="${i===tab?'on':''}" data-tab="${i}">${t}</button>`).join('')}</nav>
      ${tab === 0 ? prodBoard(scenes,list) : ''}<div class="tools">${tools}</div><p id="prodBytes"></p></div>`,
    buttons: [{label:'Về bàn vẽ'}],
    onOpen(ov, close) {
      const q = sel => ov.querySelector(sel);
      const count = () => {
        const done = scenes.filter(s => prodStatus(S.frames[s.a].id) === 4).length;
        q('#prodProgress').value = done;
        q('#prodCount').textContent = `Hoàn thành ${done}/${scenes.length} cảnh`;
      };
      if (!tab) count();
      stoEstimate().then(e => {
        const bytes = S.frames.reduce((sum,f) => sum + [f.canvas,f.col,f.play].reduce((n,c)=> n+(c ? c.width*c.height*4 : 0),0),0);
        q('#prodBytes').textContent = 'Ước tính bộ nhớ ảnh frame và xem thử ' + stoFmt(bytes) + (e ? ' · Lưu trữ còn ' + stoFmt(e.free) : '');
      });
      ov.onchange = e => {
        const i = e.target.dataset.state;
        if (i != null) { prodUpdate(S.frames[scenes[i].a].id,{state:+e.target.value}); count(); }
      };
      ov.onclick = e => {
        const b = e.target.closest('.prod button'); if (!b) return;
        if (b.id === 'prodKeep' || b.id === 'prodNew') {
          const name = q('#prodTitle').value.trim();
          if (!name) return toast('Nhập tên phim trước');
          S.ser = { ...S.ser, name, season: clamp(q('#prodSeason').value | 0,1,999), ep: clamp(q('#prodEp').value | 0,1,999) };
          scheduleSave();
        }
        close({ ...b.dataset, id:b.id });
      };
    }
  });
  if (!v) return;
  if (v.tab != null) return studioDialog(+v.tab);
  if (v.id === 'prodNew' || v.id === 'prodKeep') {
    if (!await saveBeforeLeaving()) return;
    if (v.id === 'prodNew') {
      const {name,season,ep,hoi} = S.ser;
      const next = 1 + Math.max(ep,...list.filter(p=>p.series===name && p.season===season).map(p=>+p.episode || 0));
      if (next > 999) return toast('Hãy bắt đầu phần mới');
      if (!await createProject(W,H,`${name} · P${season} T${next}`)) return;
      S.ser = {name,season,ep:next,...(hoi ? {hoi} : {})}; scheduleSave();
    }
    return studioDialog();
  }
  if (v.project) { if (await openProject(v.project)) return studioDialog(); return; }
  if (v.action) return prodExtra[v.action] ? prodExtra[v.action][1]() : menuRun(v.action);
  const s = scenes[v.go ?? v.play ?? v.lines]; if (!s) return;
  await selectFrame(s.a);
  if (v.play != null) { playRangeOnce = [s.a,s.b]; return startPlay(); }
  if (v.lines != null) return prodLines();
}

// One completed download per scene. Advance only after the user saves it.
async function prodBatch() {
  if (playing) stopPlay();
  if (!await saveBeforeLeaving()) return;
  const scenes = sceneList(), key = 'fs-batch-' + curProjId;
  const start = scenes.findIndex(s => S.frames[s.a].id === lsGet(key));
  let first = 0;
  const choice = await modal({title:'Xuất từng cảnh', html:`<div class="prod"><p>Lưu lần lượt từng tệp. Nếu dừng, lần sau sẽ bắt đầu ở cảnh chưa lưu. Khi sửa cảnh cũ, chọn lại cảnh đó.</p>
    <label>Bắt đầu <select id="prodStart">${scenes.map((s,i)=>`<option value="${i}" ${i===start?'selected':''}>${i+1} · ${escHtml(s.name)}</option>`).join('')}</select></label></div>`,
    buttons:[{label:'Đóng'},{label:'Xuất',primary:true,value:true,action:()=>{ first=+$('#prodStart').value; }}] });
  if (!choice) return;
  const prev = XS;
  try {
    for (let i=first; i<scenes.length; i++) {
      const s = scenes[i], label = `Cảnh ${i+1}/${scenes.length} · ${s.name}`;
      lsSet(key,S.frames[s.a].id); XS = {a:s.a,b:s.b};
      const pm = xfProgress(label); let result;
      try { result = await exportVideo({msg:t=>pm.set(label+' · '+t), isCancelled:()=>pm.stopped}); }
      finally { pm.close(); }
      if (!result || pm.stopped) return;
      const file = 'scene-' + String(i+1).padStart(4,'0') + '.' + result.ext;
      const saved = await modal({title:label,html:`<p>${file} · ${stoFmt(result.blob.size)}</p>`,
        buttons:[{label:'Dừng'},{label:'Lưu',primary:true,value:true,action:()=>deliverFile(result.blob,file)}]});
      if (!saved) return;
      lsSet(key,scenes[i+1] ? S.frames[scenes[i+1].a].id : '');
    }
    toast('Đã xuất đến cảnh cuối');
  } catch (e) { toast('Dừng xuất · '+e.message,4000); }
  finally { XS = prev; }
}

function prodParse(note) {
  const cues = [];
  const text = String(note || '').replace(/^🎥.*\n?/,'').replace(/^🗣\s*/,'').replace(/\*/g,'');
  for (const m of text.matchAll(/^\s*([\p{Lu}\d][\p{Lu}\d ._-]{0,45}?)\s*(?:\([^\n]*?\))?\s*:[ \t]*(?:\n\s*)?([^\n]+)/gmu)) {
    const say = m[2].trim().replace(/^["“]|["”]$/g,'');
    const tail = text.slice(m.index + m[0].length);
    const pause = /^\s*(?:im lặng|ngừng|nghỉ)(?: khoảng)?\s+(\d+|một|hai|ba|bốn|năm)\s+giây/iu.exec(tail);
    const gap = pause ? Number(pause[1]) || ['','một','hai','ba','bốn','năm'].indexOf(pause[1].toLowerCase()) : 0;
    const p = ppRoots().find(r => libNorm(r.lname || '') === libNorm(m[1]));
    cues.push({name:m[1],say,rid:p?.id || '',mood:dlMood(say),sec:ksSecFor(say),gap});
  }
  if (!cues.length && text.trim()) cues.push({say:text,mood:dlMood(text),sec:ksSecFor(text),gap:0});
  for (let i=1;i<cues.length;i++) {
    if (cues[i-1].rid && cues[i-1].rid!==cues[i].rid) cues[i].listener=cues[i-1].rid;
  }
  return cues;
}
function prodOption(value, title, selected) {
  return `<option value="${escHtml(value)}" ${String(value)===String(selected)?'selected':''}>${escHtml(title)}</option>`;
}
async function prodLines() {
  const scene = stAt(sceneList(),S.cur), f = S.frames[scene.a];
  const oldLines = S.ser?.studio?.[f.id]?.lines;
  const rows = Array.isArray(oldLines) ? jcopy(oldLines) : prodParse(f.xn), roots = ppRoots(), voices = voiceClips();
  const pending = new Map();
  let busy = false, autoRead;
  const cast = (id,label) => prodOption('',label,id)+roots.map((r,i)=>prodOption(r.id,fcName(r.id,i),id)).join('');
  const moods = id => Object.entries(DL_MOODS).map(([k,v])=>prodOption(k,v[0],id)).join('');
  const v = await modal({title:'Bảng thoại · '+scene.name,
    html:`<div class="prod"><p>Thời gian tính từ đầu cảnh. Chọn giọng để chuyển cả đoạn thu tới đầu câu. Mỗi đoạn dùng một lần. Nhép theo chữ ước tính, ưu tiên phụ đề có sẵn của đoạn thu.</p>
      <div class="row"><label><input type="checkbox" id="nhAuto"> Tự gọi NH12 khi dựng</label><button id="nhAll">NH12 · Tạo giọng cả cảnh</button><span role="status" id="nhStatus"></span></div>
      <div class="row"><button id="prodAdd">＋ Câu</button><button id="prodFit">Căn vừa cảnh</button><strong id="prodTime"></strong></div><div id="prodRows"></div></div>`,
    buttons:[{label:'Huỷ'},{label:'Lưu bảng',value:'save',action:()=>{
      if (busy || rows.some(c=>pending.has(c))) { toast('Chọn Dựng vào cảnh để gắn giọng NH12'); return false; }
      return true;
    }},{label:'Dựng vào cảnh',value:'apply',primary:true,action:async()=>{
      if (busy || !await autoRead()) return false;
      if (rows.some(c=>pending.has(c) && c.sec<pending.get(c).sec)) { toast('Tăng độ dài câu để đủ chỗ cho giọng NH12'); return false; }
      if (!rows.length || prodLength(rows)>scene.sec+0.0005) { toast(pending.size?'Kéo dài cảnh hoặc rút ngắn lời thoại':'Kiểm tra thời lượng hoặc bấm Căn vừa cảnh'); return false; }
      const clips = rows.map(c=>c.clip).filter(Boolean);
      if (new Set(clips).size !== clips.length || clips.some(id=>!voices.some(c=>c.id===id))) { toast('Chọn đoạn thu khác nhau cho từng câu'); return false; }
      if (rows.some(c=>c.listener && !ppPart(c.listener))) { toast('Chọn lại người nghe'); return false; }
      if (rows.some(c=>c.rid && (c.rid===c.listener || !ppPart(c.rid)))) { toast('Kiểm tra người nói và người nghe'); return false; }
      return true;
    }}],
    onOpen(ov) {
      const box=ov.querySelector('#prodRows');
      const time=()=>{
        let t=0;
        box.querySelectorAll('strong').forEach((b,i)=>{ b.textContent=t.toFixed(2)+' s · '+(rows[i].name || 'Câu '+(i+1)); t+=rows[i].sec+rows[i].gap; });
        ov.querySelector('#prodTime').textContent=`${t.toFixed(2)} / ${scene.sec.toFixed(2)} giây`;
      };
      const draw=()=>{
        box.innerHTML=rows.map((c,i)=>`<article data-line="${i}"><div class="row"><strong class="grow"></strong>
          <button data-nh="${i}">NH12</button>${pending.has(c)?'<button data-listen="'+i+'">▶ Nghe</button>':''}
          <button data-remove="${i}">Bỏ câu</button></div><textarea class="cue" data-k="say">${escHtml(c.say)}</textarea>
          <div class="row"><label>Nói <select data-k="rid">${cast(c.rid,'Lời dẫn')}</select></label>
          <select aria-label="Cảm xúc" data-k="mood">${moods(c.mood)}</select>
          <label>Nghe <select data-k="listener">${cast(c.listener,'Không')}</select></label>
          <select aria-label="Phản ứng" data-k="reaction">${moods(c.reaction || 'normal')}</select></div>
          <div class="row"><label>Giây <input class="num" type="number" data-k="sec" min="0.1" step=".1" value="${+c.sec}"></label>
          <label>Nghỉ <input class="num" type="number" min="0" step=".1" data-k="gap" value="${+c.gap}"></label>
          <select aria-label="Giọng" data-k="clip">${prodOption('','Không dời giọng',c.clip)+voices.map((a,j)=>prodOption(a.id,(j+1)+' · '+(a.name||'Giọng'),c.clip)).join('')}</select>
          <label>Âm % <input class="num" type="number" data-k="vol" min="0" max="200" value="${Number(c.vol ?? 100)}"></label>
          <select data-k="shot" aria-label="Camera">${[['','Giữ máy'],['wide','Toàn'],['med','Trung'],['close','Cận người nói'],['listen','Cận người nghe']].map(x=>prodOption(...x,c.shot)).join('')}</select></div></article>`).join('');
        time();
      };
      box.oninput=e=>{
        const k=e.target.dataset.k; if (!k) return;
        const row=rows[e.target.closest('article').dataset.line];
        if (k==='say' || k==='clip') {
          pending.delete(row);
          e.target.closest('article').querySelector('[data-listen]')?.remove();
        }
        row[k]= e.target.type==='number' ? clamp(+e.target.value,+e.target.min, k==='vol'?200:86400) : e.target.value;
        time();
      };
      const status=ov.querySelector('#nhStatus');
      const generate=async list=>{
        if (busy) return;
        const jobs=list.filter(c=>c.say.trim() && (!c.clip || voices.find(a=>a.id===c.clip)?.name?.startsWith('NH12 · ')));
        if (!jobs.length) { status.textContent='Nhập lời hoặc bỏ chọn bản thu có sẵn.'; return; }
        busy=true;
        const panel=box.closest('.prod');
        panel.inert=true;
        const controller=new AbortController();
        const timer=setInterval(()=>{if (!ov.isConnected) controller.abort();},500);
        try {
          for (const [i,c] of jobs.entries()) {
            status.textContent='NH12 · Đang đọc '+(i+1)+'/'+jobs.length+'…';
            if (c.say.trim().length>400) throw Error('Chia câu dài thành đoạn tối đa 400 ký tự.');
            const res=await fetch('http://127.0.0.1:17812/nh12',{method:'POST',signal:controller.signal,
              headers:{'Content-Type':'application/json'},body:JSON.stringify({text:c.say.trim()})});
            if (!res.ok) throw Error(res.status===503?'Mo-Frame chưa cài giọng NH12. Chép ref.wav vào cạnh Mo-Frame.cmd rồi mở lại.':'Lỗi NH12 '+res.status+'. Kiểm tra cửa sổ máy chủ.');
            const buf=await res.arrayBuffer();
            const decoded=await new OfflineAudioContext(1,48000,48000).decodeAudioData(buf.slice(0));
            c.sec=Math.ceil(decoded.duration*1000)/1000;
            pending.set(c,{buf,sec:c.sec});
          }
          status.textContent=prodLength(rows)>scene.sec?'Thiếu thời gian. Kéo dài cảnh hoặc rút gọn lời.':'Bấm Dựng vào cảnh để gắn giọng.';
        } catch(err) {
          status.textContent=err instanceof TypeError?'Mở Mo-Frame.cmd trên cùng máy và cấp quyền mạng cục bộ.':err.message;
        } finally {
          clearInterval(timer);
          busy=false;
          panel.inert=false;
          draw();
        }
      };
      const auto=ov.querySelector('#nhAuto');
      auto.checked=(localStorage.getItem('frame.nh12.auto') ?? (location.origin==='http://127.0.0.1:17812'?'1':'0'))==='1';
      auto.onchange=()=>localStorage.setItem('frame.nh12.auto',auto.checked?'1':'0');
      autoRead=async()=>{
        if (!auto.checked) return true;
        const todo=rows.filter(c=>c.say.trim() && !pending.has(c) &&
          (!c.clip || voices.some(a=>a.id===c.clip && a.name?.startsWith('NH12 · '))));
        if (todo.length) await generate(todo);
        return ov.isConnected && todo.every(c=>pending.has(c));
      };
      ov.querySelector('#nhAll').onclick=()=>generate(rows);
      box.onclick=e=>{
        const d=e.target.dataset;
        if (d.nh!=null) return generate([rows[d.nh]]);
        if (d.listen!=null) {
          const url=URL.createObjectURL(new Blob([pending.get(rows[d.listen]).buf],{type:'audio/wav'}));
          const audio=new Audio(url);
          audio.onended=audio.onerror=()=>URL.revokeObjectURL(url);
          audio.play().catch(audio.onerror);
          return;
        }
        if (e.target.dataset.remove!=null) { rows.splice(+e.target.dataset.remove,1); draw(); } };
      ov.querySelector('#prodAdd').onclick=()=>{rows.push({say:'',sec:1,gap:0,mood:'normal'});draw();box.lastChild.scrollIntoView();};
      ov.querySelector('#prodFit').onclick=()=>{
        if (rows.some(c=>pending.has(c))) return toast('Giữ thời lượng thật của giọng NH12. Hãy chỉnh khoảng nghỉ hoặc độ dài cảnh.');
        const free=scene.sec-rows.reduce((t,c)=>t+c.gap,0)-rows.length*0.1;
        if (free<0) return toast('Giảm khoảng nghỉ trước');
        const total=rows.reduce((t,c)=>t+c.sec,0);
        rows.forEach(c=>{c.sec=Math.floor((0.1+free*c.sec/total)*1000)/1000;}); draw();
      };
      draw();
    }
  });
  if (!v) return;
  prodUpdate(f.id,{lines:rows});
  if (v==='apply') await prodDirect(scene,rows,pending);
}
const prodLength = rows => rows.reduce((t,c)=>t+c.sec+c.gap,0);

// Split at cue boundaries, keeping immutable PNG buffers shared until the first edit.
async function prodSplit(scene, cuts) {
  const addedFrames=[], T=frameStartTimes();
  for (let i=scene.b;i>=scene.a;i--) {
    const f=S.frames[i], start=T[i]-T[scene.a], end=T[i+1]-T[scene.a];
    const edges=[start,...cuts.filter(t=>t>start+0.0005 && t<end-0.0005),end];
    if (edges.length<3) continue;
    await ensurePng(f,true);
    const parts=[];
    for (let j=1;j<edges.length-1;j++) {
      const g=prodHold(f); g.dur=(edges[j+1]-edges[j])*1000;
      parts.push(g);
    }
    if (f.tre) { parts[parts.length-1].tre=f.tre; delete f.tre; }
    f.dur=(edges[1]-start)*1000;
    S.frames.splice(i+1,0,...parts); addedFrames.push(...parts);
  }
  return addedFrames;
}
// Only replace a prior take if it is still the last undo step and nothing
// has changed behind the editor. Never undo a subsequent manual adjustment.
function prodLastTake(id) {
  const last = undoStack[undoStack.length-1];
  if (last?.dialogueScene !== id) return false;
  const after = last.multi[0].snap.after, now = histSnap();
  return now.sig === after.sig && now.frames.every(f => now.fm.get(f) === after.fm.get(f));
}
async function prodDirect(scene,rows,pending=new Map()) {
  const id = S.frames[scene.a].id;
  const cuts=new Set(), base=frameStartTimes()[scene.a];
  let t=0, missing=0;
  const plan=rows.map(c=>{
    const a=t, b=a+c.sec;
    t=b+c.gap;
    [a,b,t].forEach(x=>cuts.add(+x.toFixed(4)));
    const mouth=c.rid && lyrParts(c.rid).find(p=>p.role==='mouth');
    if (c.rid && !mouth) missing++;
    if (mouth) for(let x=a+0.1;x<b-0.02 && cuts.size<=1200;x+=0.1) cuts.add(+x.toFixed(4));
    const words=c.say.trim().split(/\s+/).filter(Boolean);
    return {c,a,b,mouth,words:words.map((w,k)=>({t:w,A:a+k*c.sec/words.length,B:a+(k+1)*c.sec/words.length}))};
  });
  if (cuts.size>1200) return toast('Chia cảnh thoại nhỏ hơn trước khi dựng (tối đa 1.200 mốc mỗi lần)',4000);
  histFlush();
  if (prodLastTake(id)) {
    await undo();
    scene = sceneList().find(s=>S.frames[s.a].id===id);
    if (!scene) return;
  } else if (S.ser?.studio?.[id]?.directed) {
    const proceed = await modal({title:'Cảnh đã được dựng',html:'<p>Không thể tự tách các chỉnh sửa khác khỏi lần dựng cũ. Dựng chồng có thể giữ lại góc máy và mốc thoại cũ. Bảng thoại đã được lưu.</p>',
      buttons:[{label:'Giữ nguyên cảnh'},{label:'Dựng chồng',value:true}]});
    if (!proceed) return;
  }
  await ppSnapStep(async()=>{
    const addedFrames=await prodSplit(scene,[...cuts].sort((a,b)=>a-b)), T=frameStartTimes();
    for (const {c,a,b,mouth,words} of plan) {
      if (pending.has(c)) {
        const old=voiceClips().find(x=>x.id===c.clip);
        const generated={name:'NH12 · '+c.say.slice(0,45),buf:pending.get(c).buf,vol:1,frameId:id};
        if (old) {
          generated.id=old.id;
          if (S.audio.voice===old) S.audio.voice=generated;
          else S.audio.voices[S.audio.voices.indexOf(old)]=generated;
        } else voiceAdd(generated);
        if (!mouth) delete generated.mouth;
        c.clip=generated.id;
      }
      const clip=voiceClips().find(x=>x.id && x.id===c.clip);
      if (clip) { clipSetStart(clip,'voice',base+a,T); clip.vol=(c.vol ?? 100)/100; if (mouth) clip.mouth=mouth.id; }
      const subs=clip && dlWords(T), face=dlFaces(c.rid)[c.mood], reaction=dlFaces(c.listener)[c.reaction || 'normal'];
      let first=true;
      for (let i=scene.a;i<=scene.b+addedFrames.length;i++) {
        const mid=(T[i]+T[i+1])/2-base, f=S.frames[i]; if (mid<a || mid>=b+c.gap) continue;
        for (const rid of [c.rid,c.listener]) if (rid && ppPart(rid)) {
          for (const view of vwGroup(rid)) ppOffSet(f,view.id,view.id===rid?0:1);
        }
        if (mouth) {
          const sh=mid>=b ? 'closed' : (subs && subs.c===clip ? dlShapeTime(subs.w,mid+base) : dlShapeTime(words,mid));
          f.lip={...f.lip,m:{...f.lip?.m,[mouth.id]:sh==='o'||sh==='e'?sh:dlNum(sh||'closed')}};
        }
        if (face) dlFaceOn(f,c.rid,face,true);
        if (reaction) dlFaceOn(f,c.listener,reaction,true);
        if (c.listener && ppPart(c.listener)) {
          const head=lyrParts(c.listener).find(p=>p.role==='head');
          if (head) { ppQ(f,head.id).r=mid<b ? (c.reaction==='wow'?-10:6) : 0; ppMarkKey(f,head.id); }
        }
        if (first && c.shot) {
          const rid=c.shot==='listen'?c.listener:c.rid;
          const box=rid && ppPart(rid) && vwBox(f,rid);
          f.cam={...camClamp({z:c.shot==='wide'?1:c.shot==='med'?1.35:2,x:box?box.x:W/2,y:box?box.y-box.h*0.75:H/2}),tr:'cut'};
        }
        first=false; f.ver++; queueThumbFor(f);
      }
    }
    return {addedFrames};
  });
  const last = undoStack[undoStack.length-1];
  if (last?.multi?.[0]?.snap) last.dialogueScene = id;
  prodUpdate(id,{directed:true,lines:rows});
  if (pending.size) { waveKey=''; updateWaves(); fxSyncBar(); scheduleSave(); }
  toast('Đã dựng '+rows.length+' câu'+(missing?' · '+missing+' câu thiếu mảnh miệng':'')+' · Có thể hoàn tác',4000);
}

async function prodViews(rid) {
  const roots=ppRoots();
  if (!roots.length) return toast('Thêm nhân vật vào cảnh trước');
  const root=ppPart(rid) || setRoot() || roots[0], group=vwGroup(root.id);
  const shown=vwShown(curFrame(),group) || root;
  const head=lyrParts(shown.id).find(p=>p.role==='head'), avail=vwAvail(group);
  const cards=Object.entries(avail).map(([k,a])=>{
    const parts=lyrParts(a.rid), missing=['head','torso','armL','armR','legL','legR','eyes','mouth'].filter(role=>!parts.some(p=>p.role===role));
    const mouth=parts.find(p=>p.role==='mouth'), eyes=parts.find(p=>p.role==='eyes');
    const warning=[missing.length?'Thiếu '+missing.join(', '):'',mouth && !mouth.alts?.length?'Chưa có hình miệng khác':'',eyes && !eyes.alts?.length?'Chưa có hình mắt khác':''].filter(Boolean);
    return `<button data-view="${k}"><div></div>${VW_LONG[k]} ${a.fl?'· lật':''}<br><small>${warning.join(' · ') || 'Đủ vai cơ bản'}</small></button>`;
  }).join('');
  const v=await modal({title:'Góc nhìn · frame '+(S.cur+1),html:`<div class="prod"><div class="row">
    <select id="prodActor">${roots.map((r,i)=>prodOption(r.id,fcName(r.id,i),root.id)).join('')}</select>
    <button id="prodSetup">Ghép các góc</button><button id="prodColors">Đồng bộ màu từ góc đang hiện</button></div>
    <p>Chạm hình để đổi từ frame này hoặc trong vùng đã chọn. Màu đồng bộ theo màu gốc. Kiểm tra tay cầm đạo cụ nếu dùng ảnh lật.</p>
    <div class="tools">${cards}</div>
    ${head ? `<p>Đầu riêng ở frame này · thêm hình thay thế cho mảnh đầu để đổi hướng</p><div class="row">
      <select id="prodHead">${[head,...(head.alts||[])].map((_,i)=>prodOption(i,swName(head,i),curFrame().pp?.[head.id]?.v||0)).join('')}</select>
      <label>Nghiêng ° <input type="number" class="num" id="prodTilt" min="-90" max="90" value="${Math.round(curFrame().pp?.[head.id]?.r||0)}"></label><button id="prodHeadGo">Áp cho đầu</button></div>`:''}</div>`,
    buttons:[{label:'Đóng'}],onOpen(ov,close) {
      ov.querySelector('#prodActor').onchange=e=>close({rid:e.target.value});
      ov.querySelectorAll('[data-view]').forEach(b=>{
        const a=avail[b.dataset.view], c=charThumb(charParts(ppPart(a.rid)),120);
        if (a.fl) c.style.transform='scaleX(-1)';
        b.firstChild.append(c); b.onclick=()=>close({view:b.dataset.view});
      });
      ov.querySelector('#prodSetup').onclick=()=>close({setup:true});
      ov.querySelector('#prodColors').onclick=()=>close({colors:true});
      if (head) ov.querySelector('#prodHeadGo').onclick=()=>close({head:+$('#prodHead').value,r:clamp(+$('#prodTilt').value,-90,90)});
    }});
  if (!v) return;
  if (v.rid) return prodViews(v.rid);
  if (v.setup) return vwSetupDialog(root.id);
  if (v.view) return vwSwitch(v.view,root.id);
  if (v.colors) {
    if (!shown.cs?.sw?.length) return csDialog(shown.id);
    for (const p of group) if (p!==shown) {
      const sw=shown.cs.sw.map(x=>({...x}));
      csSet(p,{...p.cs,sw:[...sw,...(p.cs?.sw||[]).filter(x=>!sw.some(y=>y.f===x.f || y.k===x.k))]});
    }
    return toast('Đã đồng bộ bảng màu cho '+group.length+' góc');
  }
  if (head) await ppSnapStep(()=>{
    const f=curFrame(); Object.assign(ppQ(f,head.id),{v:v.head,r:v.r}); ppMarkKey(f,head.id); markEdited(f);
  });
}

const PROD_COMEDY = {
  frozen:['Chết lặng',[{head:-5,mouth:1,dy:-0.02,n:1,hold:9},{back:1,n:2}]],
  blank:['Cạn lời',[{head:12,torso:5,sh:-0.02,n:5,hold:6},{back:1,n:4}]],
  proud:['Tự tin quá mức',GESTURES.hips[1]],
  fear:['Sợ hãi',[{a:{armL:120,foreL:-45,armR:60,foreR:-135},sh:0.04,shiv:3,n:3,hold:8},{back:1,n:3}]],
  shock:['Giật mình',GESTURES.startle[1]],
  shy:['Ngượng ngùng',GESTURES.scratch[1]],
  hungry:['Đói bụng',[{a:{armL:100,foreL:8,armR:80,foreR:172},torso:15,head:12,n:5,hold:6},{back:1,n:4}]],
  master:['Giả vờ cao thủ',GESTURES.cross[1]],
  launch:['Bị đá bay',[{dx:-0.1,dy:0.03,n:2},{dx:0.55,dy:-0.28,torso:100,n:4},{dx:0.85,dy:0.12,torso:175,n:4,shake:8,hold:2}]],
  beg:['Quỳ xin bái sư',GESTURES.beg[1]]
};
async function prodComedy() {
  const roots=ppRoots();
  if (!roots.length) return toast('Cần thêm nhân vật ghép');
  const v=await modal({title:'Diễn xuất hài',html:`<div class="prod"><div class="row">
    <select id="pcActor">${roots.map((r,i)=>prodOption(r.id,fcName(r.id,i),ppSelChar())).join('')}</select>
    <label>Mức <select id="pcStrength"><option value=".65">Nhẹ</option><option value="1" selected>Vừa</option><option value="1.35">Mạnh</option></select></label>
    <label>Giây <input class="num" id="pcSeconds" type="number" min=".5" max="20" step=".1" value="1.5"></label>
    <label><input type="checkbox" id="pcMirror">Lật hướng</label></div>
    <p>Thêm chuyển động sau frame này. Cần đặt vai trò cho đầu và các khớp tay chân.</p>
    <div class="tools">${Object.entries(PROD_COMEDY).map(([k,g])=>`<button data-gag="${k}">${g[0]}</button>`).join('')}</div></div>`,
    buttons:[{label:'Đóng'}],onOpen(ov,close){
      ov.querySelectorAll('[data-gag]').forEach(b=>b.onclick=()=>close({id:b.dataset.gag,ch:$('#pcActor').value,a:+$('#pcStrength').value,sec:clamp(+$('#pcSeconds').value,.5,20),mir:$('#pcMirror').checked}));
    }});
  if (!v) return;
  const g=jcopy(PROD_COMEDY[v.id]);
  let n=0;
  for (const step of g[1]) {
    n+=(step.n||0)+(step.hold||0);
    for (const k of ['head','torso','dx','dy','sh','shiv','shake','mouth']) if (step[k]) step[k]*=v.a;
  }
  const poses=await ppGesture(v.id,{...v,g,raw:true});
  if (!poses?.poses.length) return;
  const at=S.cur;
  await ppSnapStep(async()=>{
    const addedFrames=[], src=curFrame(); await ensurePng(src);
    poses.poses.forEach((pp,i)=>{
      const f=prodHold(src); f.pp=pp; f.dur=v.sec*1000/n;
      ppLayerSetKey(f,v.ch,true);
      if (v.id==='launch' && i===n-3) f.shake=8*v.a;
      addedFrames.push(f);
    });
    S.frames.splice(at+1,0,...addedFrames);
    return {addedFrames};
  });
  playRangeOnce=[at+1,at+n]; startPlay();
}
function prodHold(f) {
  const g=newFrameObj(f.bgId,true);
  lookCopy(g,f);
  return Object.assign(g,{png:f.png,colPng:f.colPng,vec:cloneVec(f.vec),pp:ppClone(f.pp||{}),lip:lipCopy(f),texts:jcopy(f.texts||[]),
    ppK:f.ppK && {...f.ppK},ppKey:f.ppKey,ppE:f.ppE && {...f.ppE},ppEase:f.ppEase,dur:f.dur});
}
