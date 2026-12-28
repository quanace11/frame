// Tầng 13. Only the sample builder creates a project. Actions use ordinary puppet keys.
const EL_FACES = ['Bình thường','Chú ý','Nghi ngờ','Nín thở','Giật mình','Hoảng sợ'];
const elEase = t => { t = clamp(t,0,1); return t*t*(3-2*t); };
async function elAlt(p, name, c, dx=0, dy=0) {
  const png = await (await toBlob(c)).arrayBuffer();
  p.alts.push({name,c,png,dx,dy});
  return p.alts.length;
}
async function elArt(c) {
  const h = lyrParts(c.r).find(p=>p.role==='head'), hand=c.body.palmR;
  for (let j=0;j<EL_FACES.length;j++) {
    const cv=makeCanvas(h.c.width,h.c.height), x=cv.getContext('2d');
    x.drawImage(h.c,0,0);
    x.translate(h.px-h.ox,h.py-h.oy); x.scale(1.25,1.25);
    const oval=(a,b,w,r,col)=>{x.fillStyle=col;x.beginPath();x.ellipse(a,b,w,r,0,0,7);x.fill()};
    if(j) {
      x.fillStyle='#f1c79b';x.fillRect(10,-60,20,22);x.fillRect(17,-26,14,7);
      oval(20,-45,9,[5,6,4,6,8,9][j],'#fff6df');
      oval(j===1?21:15,-45,j>=4?2:3,4,'#131d2b');
      x.strokeStyle='#192535';x.lineWidth=2.3;x.beginPath();x.moveTo(11,-55);
      x.lineTo(27,j===2?-50:j>=4?-59:-56);x.stroke();
      oval(24,-22,5,j>=4?j-1:1,'#432531');
    }
    const v=await elAlt(h,EL_FACES[j],cv);
    setCapture(c.r,EL_FACES[j],'face',[h.id],{pp:{[h.id]:{v}}});
  }
  // Hold the head still during the saccade. The blink and glance are
  // independent pictures so scrubbing and exporting yield the same expression.
  for(const [name,eye,open] of [['Chớp mắt',21,0],['Liếc giữa',18,5],['Liếc trái',15,6]]){
    const cv=makeCanvas(h.c.width,h.c.height),x=cv.getContext('2d');
    x.drawImage(h.alts[1].c,0,0);x.translate(h.px-h.ox,h.py-h.oy);x.scale(1.25,1.25);
    x.fillStyle='#f1c79b';x.fillRect(10,-52,20,14);
    x.beginPath();x.ellipse(20,-45,9,open||1,0,0,7);x.fillStyle=open?'#fff6df':'#1d2736';x.fill();
    if(open){x.beginPath();x.ellipse(eye,-45,3,4,0,0,7);x.fillStyle='#131d2b';x.fill()}
    await elAlt(h,name,cv);
  }
  // A separate three-quarter drawing keeps the original neck pivot.
  for(const j of [3,4,5]){
    const cv=makeCanvas(h.c.width,h.c.height),x=cv.getContext('2d');
    x.translate(h.px-h.ox,h.py-h.oy);x.scale(1.25,1.25);
    const dark='#222a3a',skin='#f1c79b';
    const oval=(a,b,w,r,col)=>{x.fillStyle=col;x.beginPath();x.ellipse(a,b,w,r,0,0,7);x.fill()};
    x.fillStyle=skin;x.fillRect(-8,-28,16,35);
    oval(-12,-87,11,10,dark);oval(0,-45,34,39,dark);oval(5,-43,28,35,skin);
    oval(-23,-39,7,10,skin);
    x.fillStyle=dark;x.beginPath();x.moveTo(-29,-28);x.quadraticCurveTo(-16,-65,27,-65);x.quadraticCurveTo(-16,-105,-29,-28);x.fill();
    for(const a of [2,23]){
      oval(a,-44,a===2?9:7,j+2,'#fffaf1');oval(a-4,-44,2.6,4,dark);
      x.beginPath();x.moveTo(a-7,-56);x.lineTo(a+6,-57+(a===2?-2:2));x.strokeStyle=dark;x.lineWidth=2;x.stroke();
    }
    x.beginPath();x.moveTo(14,-41);x.lineTo(17,-35);x.lineTo(13,-34);x.strokeStyle='#ad795a';x.stroke();
    oval(10,-23,5,j===3?1:j===4?3:5,'#58332b');
    await elAlt(h,'Ngoái · '+EL_FACES[j],cv);
  }
  const art=tgRadioArt(hand);
  await elAlt(hand,'Bộ đàm',art.c,art.dx,art.dy);
  hand.alts.at(-1).elGrip=art.elGrip;
}
function elBackground(b,dir) {
  const x=b.canvas.getContext('2d'), box=(col,...r)=>{x.fillStyle=col;x.fillRect(...r)};
  const grad=(x0,y0,x1,y1,...colors)=>{
    const g=x.createLinearGradient(x0,y0,x1,y1);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
  };
  const glow=(cx,cy,r,col)=>{
    const g=x.createRadialGradient(cx,cy,0,cx,cy,r);
    g.addColorStop(0,col);g.addColorStop(1,'transparent');box(g,cx-r,cy-r,2*r,2*r);
  };
  x.save();if(dir<0){x.translate(W,0);x.scale(-1,1)}
  box(grad(0,0,0,560,'#081322','#254452','#142736','#0a1723'),0,0,W,H);
  for(let j=0;j<13;j++){
    box('#09152577',j*104,0,2,555);box('#b8e5e715',j*104+2,0,1,555);
    for(const y of [128,449])box('#0f2630',j*104+10,y,3,3);
  }
  for(const y of [375,403,425])box('#0b1925',0,y,820,4);
  box('#5c8286',0,375,820,1);box('#0b1320',0,529,W,26);
  box('#182a36',0,10,W,18);box('#627c80',0,28,W,2);
  // Recessed service doors and illuminated floor indicator.
  box('#0a141f',805,44,427,514);
  box(grad(0,65,0,555,'#56646d','#253745','#112331'),814,54,409,501);
  box('#101923',825,99,386,456);
  for(const start of [830,1020]){
    box(grad(start,0,start+185,0,'#354651','#5d7682','#435965','#314452'),start,107,185,448);
    box('#93b3bf',start,107,2,448);box('#263847',start+178,107,3,448);
    box(grad(0,107,0,555,'#070f1aa1','#bbffff11','#14243144','#0c1d2b99'),start,107,185,448);
  }
  box('#0c1822',969,61,96,33);glow(1016,81,85,'#ff853526');
  x.fillStyle='#ffbc73';x.font='bold 24px monospace';x.save();if(dir<0){x.translate(2010,0);x.scale(-1,1)}x.fillText('▼ 13',980,86);x.restore();
  box('#0a1420',763,292,35,68);box('#677785',765,293,31,2);
  for(const cy of [310,339]){
    x.beginPath();x.arc(780,cy,9,0,7);x.strokeStyle=cy===310?'#ffc27d':'#52727d';x.lineWidth=2;x.stroke();
  }
  glow(780,310,45,'#ff9c4555');
  box(grad(0,555,0,H,'#20333e','#374e5b','#12202f'),0,555,W,180);
  for(let j=0;j<7;j++)box('#0a172575',0,559+j*j*7,W,2);
  for(let j=-6;j<=6;j++){
    x.beginPath();x.moveTo(640+135*j,555);x.lineTo(640+233*j,H);x.strokeStyle='#0b182577';x.stroke();
  }
  box('#72858d',815,554,410,5);box('#0b151f',815,560,410,3);
  box(grad(0,562,0,H,'#a1e7f232','#8ed4e000'),827,562,383,158);
  for(const cx of [193,550]){
    glow(cx,73,305,'#61d7d93d');glow(cx,74,112,'#8bfff74f');
    box('#142835',cx-130,58,260,22);box('#d0fff8',cx-119,68,238,7);
    box(grad(0,560,0,720,'#52a5ad00','#83dbe21c'),cx-109,560,218,160);
  }
  box(grad(0,0,W,0,'#040b1899','#00000000','#00000000','#070c1844'),0,0,W,H);
  x.restore();markEdited(b);
}
// Shorten the gait for the shorter leg. Raise the hip displacement only as needed.
function elPose(f,c,i,origin,ground,other=false) {
  const B=c.body, phase=(a,b)=>other?1:elEase((i-a)/(b-a));
  const u=phase(4,26),v=phase(28,50),w=phase(52,76);
  const leg=Math.min(...['L','R'].map(k=>c.L.leg[k].reduce((a,b)=>a+b)*c.sc));
  const scale=leg/235, R=(-26+102*u+104*w)*scale,L=(26+102*v)*scale;
  // Integrate a trapezoidal velocity profile, easing only at entry and stop.
  const time=clamp(i,0,76), ramp=14;
  const path=time<ramp?time*time/(2*ramp):time>76-ramp?76-ramp-(76-time)**2/(2*ramp):time-ramp/2;
  const mid=other?154*scale:154*scale*path/(76-ramp),targets={},state={};
  const lift=elEase((i-79)/24)-(other?0:elEase((i-369)/40)),turn=elEase((i-249)/34);
  const breath=Math.sin(i*Math.PI/44)*(1-elEase((i-144)/15)+.55*elEase((i-340)/24));
  const lean=2-5*turn+1.4*elEase(i/12)-2.5*elEase((i-63)/16)+1.1*elEase((i-79)/12)+.35*breath;
  c.base={x:origin+c.face*mid,y:ground};
  let drop=(12-3*Math.sin(Math.PI*(u+v+w))**2)*scale;
  for(const k of ['L','R']){
    const t=mspFoot(c,k),s=k==='R'?u+w:v,dx=c.face*((k==='R'?R:L)-mid);
    t.x+=dx;t.y-=24*scale*Math.sin(Math.PI*s)**2;targets[k]=t;
    const shoe=B['sole'+k],start=k==='L'?28:i<27?4:52;
    const roll=other||!shoe?0:12*elEase((i-start+4)/4)*(1-elEase((i-start)/11));
    if(roll){
      const toe=ppTipOf(shoe),a=roll*c.face*DEG;
      const x=(toe.x-shoe.px)*c.sc*c.nat*c.face,y=(toe.y-shoe.py)*c.sc;
      t.x+=x*(1-Math.cos(a))+y*Math.sin(a);t.y+=y*(1-Math.cos(a))-x*Math.sin(a);
      t.roll=roll;
    }
    const reach=c.L.leg[k].reduce((a,b)=>a+b)*c.sc-.1;
    const up=B['thigh'+k],otherHip=B['thigh'+(k==='R'?'L':'R')];
    const offsetX=(up.px-otherHip.px)*.5*c.sc*c.face*c.nat,offsetY=(up.py-otherHip.py)*.5*c.sc;
    const angle=lean*c.face*DEG,hipX=offsetX*Math.cos(angle)-offsetY*Math.sin(angle),hipY=offsetX*Math.sin(angle)+offsetY*Math.cos(angle);
    const span=t.x-c.base.x-hipX;
    drop=Math.max(drop,t.y-ground+c.L.hip*c.sc-hipY-Math.sqrt(Math.max(0,reach*reach-span*span)));
    state[k]=s%1?'swing':!other&&(k==='R'?(i>=1&&i<=4)||(i>=49&&i<=52):i>=25&&i<=28)?'heel':'flat';
  }
  const shrug=elEase((i-260)/16)-.65*elEase((i-302)/28), swing=(c.main==='R'?L-R:R-L)*.42/scale*(1-lift);
  const miss=mspPut(f,c,[0,drop/(MSP_K*c.u),lean,swing+54*lift+.8*breath,18+swing+154*lift-.6*breath,10+161*lift,-swing-12*turn,15-swing],targets);
  if(miss>.01)throw Error('Chân ngoài tầm với');
  for(const k of ['L','R']){
    f.pp[B['upperArm'+k].id].dy=(-8*shrug-1.3*breath)*scale;
    const shoe=B['sole'+k];
    if(shoe&&targets[k].roll)f.pp[shoe.id].r+=targets[k].roll*c.nat;
  }
  const h=lyrParts(c.r).find(p=>p.role==='head'),hand=B['palm'+c.main];
  if(h){
    f.pp[h.id].r=-3*turn+2*shrug;
    const mood=i<100?0:i<153?1:i<230?2:i<291?3:i<336?4:5;
    const n=(h.alts||[]).findIndex(a=>a.name===EL_FACES[mood]);
    if(n>=0)f.pp[h.id].v=n+1;
    const detail=i>=113&&i<=115?'Chớp mắt':i===153?'Liếc giữa':i>153&&i<159?'Liếc trái':null;
    if(detail){const k=h.alts?.findIndex(a=>a.name===detail);if(k>=0)f.pp[h.id].v=k+1}
    const view=h.alts?.findIndex(a=>a.name==='Ngoái · '+EL_FACES[mood]||a.name==='Ngoái lại');
    if(view>=0&&i>=275)f.pp[h.id].v=view+1;
  }
  if(hand&&c.radio){
    const grip=hand.alts?.find(q=>q.elGrip)?.elGrip;
    if(grip)tgRadioBind(f,c.radio,hand,grip);
  }
  state.face=c.face;
  f.pp[c.r].elFeet=state;
  ppLayerSetKey(f,c.r,true);ppLayerSetEase(f,c.r,'linear');
}
async function elBuild(dir=1,follow=false) {
  if(await createProject(1280,720,'Tầng 13')===false)throw Error('Chưa lưu được dự án đang mở');
  S.fps=24;S.xfOpt={...S.xfOpt,vfps:24};const f=curFrame();await ensureLoaded(f);
  const b=bgOf(f);await ensureLoaded(b);elBackground(b,dir);
  const a=await mspFigure(600,610,1.25,'#238985','Người trực'),d=await mspFigure(300,610,1.25,'#ae533b','Người phía sau');
  const A=mspCast(a,-1,null,dir).c,D=mspCast(d,-1,null,dir).c;
  for(const c of [A,D]){ppOffSet(f,c.r,0);await elArt(c);c.radio=await tgRadioLayer(c.r)}
  for(let i=1;i<480;i++)S.frames.push(prodHold(f));
  S.frames.forEach((g,i)=>{
    g.dur=1000/24;
    elPose(g,A,i,dir===1?550:730,610);
    elPose(g,D,i,dir===1?-14:1294,610,true);
    if(i<336)g.lip={...g.lip,off:{...g.lip?.off,[d]:1}};
    if(follow&&i<96)g.cam=drKey({z:1.28,x:A.base.x,y:360},{el:{kind:'full',rid:a,i}});
    g.ver++;g.playKey='';
  });
  const cuts=[[0,'full'],[96,'shoe'],[144,'face'],[240,'medium'],[336,'wide']];
  for(const [i,kind] of cuts)if(i||!follow)drEventWrite({i,kind,rid:a});
  elMarks(S.frames,a);
  const sfx=[26,50,76,108,132].map(i=>({id:newId(),kind:'step',frameId:S.frames[i].id,vol:i<96?.55:.4,...(i<96?{elActor:a}:{elOutside:true})}));
  const buf=Uint8Array.from(atob(EL_VOICE),ch=>ch.charCodeAt(0)).buffer;
  S.audio={sfx,voice:{id:newId(),name:'Bộ đàm · ngoài hình',frameId:S.frames[144].id,buf,vol:1,elRole:'radio'}};
  const lines=[[.2,1.4,'Đứng yên.'],[1.62,3.82,'Tôi nhìn thấy anh trên camera.'],[4.32,5.95,'Sao cả hai người'],[6.45,7.9,'cùng quay lại thế?']];
  S.audio.subs={cid:S.audio.voice.id,st:'line',w:lines.flatMap(([a,b,line])=>{
    const words=line.split(' '),d=(b-a)/words.length;
    return words.map((t,j)=>({t,a:a+j*d,b:a+(j+1)*d,nl:j===words.length-1}));
  })};
  ppRetween();S.cur=0;histRebase();buildStrip();updateFrameUI();setTool('puppet');ppSel=a;ppSyncBar();render();scheduleSave();
  return a;
}
async function elDialog(){
  const rid=ppPart(ppSel)?.prop?.owner||(S.pp&&ppSel&&ppCharOf(ppPart(ppSel)))||ppRoots()[0]?.id;
  let ov;
  const r=await modal({title:'Tầng 13 · Đi, dừng và ngoái lại',html:`<p>Tạo dự án mẫu 20 giây · 24 fps · 720p. Dự án đang mở sẽ được lưu.</p>
    <label><input id="elLeft" type="checkbox"> Đi sang trái</label>
    <label><input id="elFollow" type="checkbox"> Camera bám khi đi</label>
    <p><label><input type="checkbox" id="elCut" checked> Khi chèn 14 giây, cắt cận mặt nếu thiếu góc ngoái</label></p>
    <p class="hint">Dùng mốc để cắt cảnh trong dự án hiện tại. Khóa máy có sẵn được giữ nguyên.</p>`,
    onOpen:x=>ov=x,buttons:[{label:'Đóng'},...(rid?[{label:'Chèn vào vai đang chọn',value:'insert'},{label:'Bộ đàm',value:'radio'},...(tgRadioFor(rid)?[{label:'Tách bộ đàm',value:'release'}]:[]),{label:'Đặt mốc',value:'event'},{label:'Đo chân',value:'measure'},{label:'Khoảng chuyển',value:'transition'}]:[]),{label:'Tạo dự án mẫu',value:'new',primary:true}]});
  try{
    if(r==='insert')return await elInsert(rid,ov.querySelector('#elLeft').checked?-1:1,ov.querySelector('#elCut').checked);
    if(r==='release')return await tgRadioRelease(rid);
    if(r==='radio')return await tgRadioDialog(rid);
    if(r==='event')return await ksEventDialog(rid);
    if(r==='transition')return ntDialog(rid);
    if(r==='measure'){
      const a=elMeasure(rid);return modal({title:'Trượt đế · giới hạn 2 px',html:a.map(q=>`<p>${q.k} · hình ${q.start+1}–${q.end+1} · ${q.travel.toFixed(3)} px ${q.travel>2?'⚠':'✓'}</p>`).join('')||'Chưa đánh dấu pha đặt phẳng.'});
    }
    if(r==='new'){const pm=progress('Đang dựng 480 hình…');try{await elBuild(ov.querySelector('#elLeft').checked?-1:1,ov.querySelector('#elFollow').checked)}finally{pm.close()}}
  }catch(e){toast(e.message,4000)}
}
function elMarks(frames,rid){
  for(const times of [[4,26,28],[28,50,52],[52,76,79],[153,249,302]]){
    const b=newId();
    times.forEach((i,j)=>{
      const f=frames[i];f.nh=[...nhOf(f),{id:newId(),b,c:kbWho(rid),k:NH_ORDER[j]}];
    });
  }
}
async function elInsert(rid,dir,cut){
  const cast=mspCast(rid,-1,null,dir);
  if(!cast.ok)throw Error('Thiếu bộ phận: '+cast.missing.join(', '));
  if(ppPart(rid).lk)throw Error('Vai đang khóa');
  const src=curFrame(),at=S.cur,c=cast.c;await ensureLoaded(src);
  const radio=tgRadioFor(rid),binding=src.pp?.[radio?.id]?.tgh;
  if(binding){
    c.radio=radio;
    if(c.body.palmL?.id===binding.id)c.main='L';
  }
  const M=ppMats(src.pp||{}),p=c.body.thighR,hip=mspAt(M,p,mspPiv(p));
  const floor=pbLowest(rid,ppPoseFor0(src)),ground=Number.isFinite(floor)?floor:H*.86;
  const frames=Array.from({length:336},(_,i)=>{
    const f=prodHold(src);f.dur=1000/24;elPose(f,c,i,hip.x,ground);
    if(i===249&&cut){
      const head=lyrParts(rid).find(q=>q.role==='head');
      if(head&&!head.alts?.some(a=>a.name==='Ngoái lại'||a.name==='Ngoái · Nín thở'))f.cam=drEventKey(f,rid,'face');
    }
    return f;
  });
  elMarks(frames,rid);
  const restore=camAt(Math.min(at+1,S.frames.length-1));
  await ppSnapStep(()=>{
    ppLayerSetKey(src,rid,true);
    const next=S.frames[at+1];if(next)ppLayerSetKey(next,rid,true);
    S.frames.splice(at+1,0,...frames);
    if(frames[249].cam&&S.frames[at+337]&&!S.frames[at+337].cam)S.frames[at+337].cam=drKey(restore);
    S.audio={...S.audio,sfx:[...(S.audio?.sfx||[]),...[26,50,76].map(i=>({id:newId(),frameId:frames[i].id,kind:'step',vol:.55,elActor:rid}))]};
    frames.forEach(f=>queueThumbFor(f));
  });
}
