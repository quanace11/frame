/* Frame 2.5D shot presets and synchronized impact timing. */
(() => {
  'use strict';
  const SHOTS = { duel:'Bám đôi → cận mặt → toàn cảnh', est:'Mở màn', reveal:'Hé lộ', push:'Đẩy vào mặt', talk:'Đối đáp', third:'Một phần ba' };
  const finite=(n)=>typeof n==='number'&&Number.isFinite(n);
  function planShot(kind) {
    if(!Object.prototype.hasOwnProperty.call(SHOTS,kind)) return {ok:false,message:'Kiểu camera không hỗ trợ.'};
    if(typeof window.drApply!=='function') return {ok:false,message:'Bộ máy đạo diễn chưa sẵn sàng.'};
    return {ok:true,label:SHOTS[kind],message:'Sẽ đặt camera '+SHOTS[kind]+' cho cảnh đang xem.'};
  }
  async function applyShot(kind) {
    const p=planShot(kind);if(!p.ok)return p;
    if(kind==='duel'){
      const sc=sceneList().find(s=>s.a<=S.cur&&s.b>=S.cur);
      if(!sc||sc.b-sc.a<2)return {ok:false,message:'Cần ít nhất ba frame trong cảnh.'};
      const frames=S.frames.slice(sc.a,sc.b+1),next=S.frames[sc.b+1];
      const roles=drSubjects(frames[0]).filter(r=>r.role==='torso');
      if(roles.length!==2)return {ok:false,message:'Cần hai nhân vật có thân đang hiện.'};
      for(const f of frames)await ensureLoaded(f);
      const index=Math.floor(frames.length*.65);
      const close=await drShot(frames[index],'close',roles[0].id);
      const restore=next&&!next.cam?camAt(sc.b+1,0):null;
      await ppSnapStep(()=>{
        fcCamera(frames,roles[0].id,roles[1].id,new Set(),DR_WIDE());
        if(close)frames[index].cam=drKey(close);
        if(restore){next.cam=drKey(restore);next.ver++;}
        for(const f of frames)f.ver++;
      });
      return {ok:true,message:'Đã bám đôi và trở về toàn cảnh.'};
    }
    const ok=await drApply({k:kind,all:false,quiet:true});
    return ok?{ok:true,message:'Đã đặt camera '+p.label+'.'}:{ok:false,message:'Không đặt được camera.'};
  }
  function impactPreview(kind,offsetMs,strength) {
    if(typeof S==='undefined'||!S.frames||!S.frames[S.cur])return {ok:false,message:'Không có frame đang chọn.'};
    if(typeof kind!=='string'||!Object.hasOwn(SFX,kind))return {ok:false,message:'Loại tiếng động không hỗ trợ.'};
    if(!Number.isInteger(offsetMs)||offsetMs<0||offsetMs>30000)return {ok:false,message:'Mốc tiếng phải từ 0 đến 30000 ms.'};
    if(!finite(strength)||strength<0||strength>1)return {ok:false,message:'Cường độ phải từ 0 đến 1.'};
    const f=S.frames[S.cur];
    if(!fits(f.id,offsetMs))return {ok:false,message:'Mốc vượt quá cảnh hiện tại.'};
    return {ok:true,frameId:f.id,offsetMs,strength,kind};
  }
  function fits(id,ms) {
    const i=S.frames.findIndex(f=>f.id===id),sc=sceneList().find(s=>s.a<=i&&i<=s.b);
    const T=frameStartTimes();
    return sc && S.cur>=sc.a && S.cur<=sc.b && ms<Math.round((T[sc.b+1]-T[i])*1000);
  }
  async function addImpact(kind,offsetMs=200,strength=0.65) {
    const p=impactPreview(kind,offsetMs,strength);if(!p.ok)return p;
    const id=newId();
    await ppSnapStep(()=>{
      S.audio=S.audio||{};S.audio.sfx=S.audio.sfx||[];
      S.audio.sfx.push({id,frameId:p.frameId,kind,vol:0.9,dt:offsetMs/1000,vlImpact:kind==='whoosh'?0:strength});
    });
    fxSyncBar();
    return {ok:true,id,message:'Đã đặt '+kind+' tại '+offsetMs+' ms.'};
  }
  async function moveImpact(eventId,offsetMs) {
    const sfx=S.audio?.sfx?.find(x=>x.id===eventId && finite(x.vlImpact));
    if(!sfx||!Number.isInteger(offsetMs)||offsetMs<0||offsetMs>30000||!fits(sfx.frameId,offsetMs))
      return {ok:false,message:'Mốc không thuộc cảnh hoặc ngoài thời lượng.'};
    await ppSnapStep(()=>{sfx.dt=offsetMs/1000;});
    fxSyncBar();
    return {ok:true,message:'Đã dời mốc tới '+offsetMs+' ms.'};
  }
  // Derive all three cues from the audio clip, without modifying camera keys.
  function windows(T) {
    const out=[];
    for(const c of S.audio?.sfx||[]){
      if(!finite(c.vlImpact)||c.vlImpact<=0||c.kind==='whoosh')continue;
      const i=S.frames.findIndex(f=>f.id===c.frameId);
      if(i<0)continue;
      let end=i+1;
      while(end<S.frames.length&&!S.frames[end].scene)end++;
      const t0=clipStart(c,'sfx',T), t1=Math.min(t0+.25,T[end]);
      if(t0!=null&&t0<t1)out.push({t0,t1,power:Math.min(1,c.vlImpact),kx:!!c.kx});
    }
    return out;
  }
  function draw(ctx,power) {
    if(!power)return;
    ctx.save();ctx.translate(W/2,H/2);
    ctx.strokeStyle='#ffca54';ctx.lineWidth=Math.max(1,H/180);ctx.globalAlpha=power;
    for(let j=0;j<12;j++){
      ctx.rotate(Math.PI/6);ctx.beginPath();ctx.moveTo(0,H*.04);ctx.lineTo(0,H*(j%2 ? .09 : .13));ctx.stroke();
    }
    ctx.restore();
  }
  function open() {
    const html='<p>Chọn cỡ cảnh có sẵn hoặc đặt tiếng va chạm đồng bộ với rung camera. Mốc được tính từ đầu frame đang chọn.</p>'+
      '<label class="set-row">Cỡ cảnh <select id="frameShotKind" class="chip small">'+Object.entries(SHOTS).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
      '<button class="btn" id="frameShotApply">Đặt camera</button><hr>'+
      '<label class="set-row">Tiếng động <select id="frameImpactKind" class="chip small">'+['slap','punch','whoosh','bonk','splat','zip','gong'].filter(k=>typeof SFX!=='undefined'&&SFX[k]).map(k=>'<option value="'+k+'">'+(SFX[k].label||k)+'</option>').join('')+'</select></label>'+
      '<label class="set-row">Mốc (ms) <input id="frameImpactMs" type="number" min="0" max="30000" step="10" value="200"></label>'+
      '<label class="set-row">Cường độ <input id="frameImpactStrength" type="number" min="0" max="1" step="0.05" value="0.65"></label>'+
      '<button class="btn primary" id="frameImpactApply">Đặt tiếng + rung</button>'+
      '<label>Mốc đã tạo <select id="impactList"></select></label><button class="btn" id="moveImpact">Dời mốc</button>'+
      '<div id="frameShotStatus" role="status" class="lbl" style="white-space:pre-wrap;margin-top:8px"></div>';
    window.modal({title:'Camera và tiếng',html,buttons:[{label:'Đóng',value:null}],onOpen:ov=>{
      const q=s=>ov.querySelector(s),status=q('#frameShotStatus');
      const refresh=()=>{
        const list=q('#impactList');list.replaceChildren();
        for(const c of S.audio?.sfx||[])if(finite(c.vlImpact)&&fits(c.frameId,0))
          list.add(new Option(c.kind+' · '+Math.round(c.dt*1000)+' ms · '+c.id,c.id));
        q('#moveImpact').disabled=!list.length;
      };
      refresh();
      q('#moveImpact').onclick=async()=>{
        const r=await moveImpact(q('#impactList').value,Number(q('#frameImpactMs').value));
        status.textContent=r.message;refresh();
      };
      q('#frameShotApply').addEventListener('click',async()=>{const b=q('#frameShotApply');b.disabled=true;try{const r=await applyShot(q('#frameShotKind').value);status.textContent=r.message;}catch(e){status.textContent=String(e.message||e);}finally{b.disabled=false;}});
      q('#frameImpactApply').addEventListener('click',async()=>{const b=q('#frameImpactApply');b.disabled=true;try{const r=await addImpact(q('#frameImpactKind').value,Number(q('#frameImpactMs').value),Number(q('#frameImpactStrength').value));status.textContent=r.message;refresh();}catch(e){status.textContent=String(e.message||e);}finally{b.disabled=false;}});
    }});
  }
  window.FrameFightDirector=Object.freeze({windows,draw,planShot,applyShot,impactPreview,addImpact,moveImpact,open});
  window.addEventListener('DOMContentLoaded',()=>{const host=document.querySelector('#moreHold');if(host&&!document.querySelector('#frameFightDirectorBtn')){
    const b=document.createElement('button');b.type='button';b.id='frameFightDirectorBtn';b.className='chip small';b.textContent='Camera + tiếng';b.title='Đặt cỡ cảnh và đồng bộ mốc va chạm';b.addEventListener('click',()=>{closePop();open();});host.appendChild(b);(OPT_MORE.pp ||= []).push(b.id);
  }});
})();
