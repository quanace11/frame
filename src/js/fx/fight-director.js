/* Frame 2.5D · D8 shot presets and synchronized impact timing. */
(() => {
  'use strict';
  const SHOTS = { est:'Mở màn', reveal:'Hé lộ', push:'Đẩy vào mặt', talk:'Đối đáp', third:'Một phần ba' };
  const finite=(n)=>typeof n==='number'&&Number.isFinite(n);
  function planShot(kind) {
    if(!Object.prototype.hasOwnProperty.call(SHOTS,kind)) return {ok:false,message:'Kiểu camera không hỗ trợ.'};
    if(typeof window.drApply!=='function') return {ok:false,message:'Bộ máy đạo diễn chưa sẵn sàng.'};
    return {ok:true,label:SHOTS[kind],message:'Sẽ đặt camera '+SHOTS[kind]+' cho cảnh đang xem.'};
  }
  async function applyShot(kind) {
    const p=planShot(kind);if(!p.ok)return p;
    const ok=await drApply({k:kind,all:false,quiet:true});
    return ok?{ok:true,message:'Đã đặt camera '+p.label+'.'}:{ok:false,message:'Không đặt được camera.'};
  }
  function impactPreview(kind,offsetMs,strength) {
    if(typeof S==='undefined'||!S.frames||!S.frames[S.cur])return {ok:false,message:'Không có frame đang chọn.'};
    if(typeof SFX==='undefined'||!SFX[kind])return {ok:false,message:'Loại tiếng động không hỗ trợ.'};
    if(!Number.isInteger(offsetMs)||offsetMs<0||offsetMs>30000)return {ok:false,message:'Mốc tiếng phải từ 0 đến 30000 ms.'};
    if(!finite(strength)||strength<0||strength>1)return {ok:false,message:'Cường độ phải từ 0 đến 1.'};
    const f=S.frames[S.cur],duration=Math.max(1,Math.round((Number(f.dur)||0.1)*1000));
    if(offsetMs>duration)return {ok:false,message:'Mốc tiếng nằm ngoài thời lượng frame.'};
    return {ok:true,frameId:f.id,offsetMs,strength,kind};
  }
  async function addImpact(kind,offsetMs=200,strength=0.65) {
    const p=impactPreview(kind,offsetMs,strength);if(!p.ok)return p;
    if(typeof window.ppSnapStep!=='function')return {ok:false,message:'Bộ máy hoàn tác chưa sẵn sàng.'};
    await ppSnapStep(async()=>{
      const f=S.frames[S.cur],sec=Math.max(0.05,offsetMs/1000),base=typeof window.camAt==='function'?camAt(S.cur):{z:1,x:W/2,y:H/2};
      f.cam={...base,tr:'smooth',s:{...base},d:sec,e:'linear',hit:strength};
      S.audio=S.audio||{};S.audio.sfx=S.audio.sfx||[];
      S.audio.sfx.push({id:newId(),frameId:f.id,kind,vol:0.9,dt:sec});
      f.ver++;return {addedFrames:[]};
    });
    if(typeof window.fxSyncBar==='function')fxSyncBar();
    if(typeof window.scheduleSave==='function')scheduleSave();
    return {ok:true,message:'Đã đặt camera rung và tiếng '+(SFX[kind].label||kind)+' cùng mốc '+Math.max(0.05,offsetMs/1000).toFixed(3)+' giây.'};
  }
  async function moveImpact(eventId,offsetMs) {
    const sfx=(S.audio&&S.audio.sfx||[]).find(x=>x.id===eventId),f=sfx&&S.frames.find(x=>x.id===sfx.frameId);
    if(!sfx||!f)return {ok:false,message:'Không tìm thấy mốc va chạm.'};
    const duration=Math.max(1,Math.round((Number(f.dur)||0.1)*1000));
    if(!Number.isInteger(offsetMs)||offsetMs<0||offsetMs>duration)return {ok:false,message:'Mốc mới nằm ngoài frame.'};
    await ppSnapStep(async()=>{
      const sec=Math.max(0.05,offsetMs/1000);sfx.dt=sec;
      if(f.cam){f.cam={...f.cam,d:sec};}
      f.ver++;return {addedFrames:[]};
    });
    return {ok:true,message:'Đã dời tiếng và rung camera cùng nhau.'};
  }
  function open() {
    const html='<p>Chọn cỡ cảnh có sẵn hoặc đặt tiếng va chạm đồng bộ với rung camera. Mốc được tính từ đầu frame đang chọn.</p>'+
      '<label class="set-row">Cỡ cảnh <select id="frameShotKind" class="chip small">'+Object.entries(SHOTS).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')+'</select></label>'+
      '<button class="btn" id="frameShotApply">Đặt camera</button><hr>'+
      '<label class="set-row">Tiếng động <select id="frameImpactKind" class="chip small">'+['bonk','splat','zip','gong'].filter(k=>typeof SFX!=='undefined'&&SFX[k]).map(k=>'<option value="'+k+'">'+SFX[k].label+'</option>').join('')+'</select></label>'+
      '<label class="set-row">Mốc (ms) <input id="frameImpactMs" type="number" min="0" max="30000" step="10" value="200"></label>'+
      '<label class="set-row">Cường độ <input id="frameImpactStrength" type="number" min="0" max="1" step="0.05" value="0.65"></label>'+
      '<button class="btn primary" id="frameImpactApply">Đặt tiếng + rung</button>'+
      '<div id="frameShotStatus" role="status" class="lbl" style="white-space:pre-wrap;margin-top:8px"></div>';
    window.modal({title:'Camera và tiếng · D8',html,buttons:[{label:'Đóng',value:null}],onOpen:ov=>{
      const q=s=>ov.querySelector(s),status=q('#frameShotStatus');
      q('#frameShotApply').addEventListener('click',async()=>{const b=q('#frameShotApply');b.disabled=true;try{const r=await applyShot(q('#frameShotKind').value);status.textContent=r.message;}catch(e){status.textContent=String(e.message||e);}finally{b.disabled=false;}});
      q('#frameImpactApply').addEventListener('click',async()=>{const b=q('#frameImpactApply');b.disabled=true;try{const r=await addImpact(q('#frameImpactKind').value,Number(q('#frameImpactMs').value),Number(q('#frameImpactStrength').value));status.textContent=r.message;}catch(e){status.textContent=String(e.message||e);}finally{b.disabled=false;}});
    }});
  }
  window.FrameFightDirector=Object.freeze({planShot,applyShot,impactPreview,addImpact,moveImpact,open});
  window.addEventListener('DOMContentLoaded',()=>{const host=document.querySelector('#moreHold');if(host&&!document.querySelector('#frameFightDirectorBtn')){
    const b=document.createElement('button');b.type='button';b.id='frameFightDirectorBtn';b.className='chip small';b.textContent='Camera + tiếng';b.title='Đặt cỡ cảnh và đồng bộ mốc va chạm';b.addEventListener('click',open);host.appendChild(b);
  }});
})();
