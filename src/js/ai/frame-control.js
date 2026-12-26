/* Frame 2.5D accessible, local UI control for character actions. */
(() => {
  'use strict';
  const actorList = () => {
    const ps = typeof S !== 'undefined' && Array.isArray(S.pp && S.pp.parts) ? S.pp.parts : [];
    return ps.filter(p => !p.parent && p.c && p.id && p.role).map((p, i) => ({
      id:p.id, name:String(p.lname || p.label || p.name || (typeof window.lyrName==='function' ? lyrName(p) : '') || p.role || ('Nhân vật '+(i+1))).slice(0,80)
    }));
  };
  const motionList = () => {
    const ids = ['guard_stance','retreat_dodge','spring_jump'];
    return ids.filter(id => typeof MX_MOVES !== 'undefined' && MX_MOVES[id]).map(id => ({id,label:({
      guard_stance:'Thủ thế / giơ tay',retreat_dodge:'Lùi né',spring_jump:'Bật nhảy'
    })[id]}));
  };
  function selectActor(id) {
    if (!actorList().some(a=>a.id===id)) throw new Error('Vai không còn trong cảnh. Hãy chọn lại bằng ID.');
    if(typeof ppSel!=='undefined')ppSel=id;else window.ppSel=id;
    if (typeof window.ppSyncBar==='function') ppSyncBar();
    if (typeof window.requestRender==='function') requestRender();
  }
  function preview(actorId,motionId, lift=0) {
    const a=actorList().find(x=>x.id===actorId), m=motionList().find(x=>x.id===motionId);
    if(!a) return {ok:false,message:'Không tìm thấy vai đã chọn.'};
    if(!m) return {ok:false,message:'Động tác không được hỗ trợ.'};
    if(ppPart(actorId).lk)return {ok:false,message:'Vai đang khóa.'};
    const roles=new Set(lyrParts(actorId).map(p=>p.role));
    const missing=MX_REQUIRED_ROLES[motionId].filter(k=>!roles.has(k));
    if(missing.length)return {ok:false,message:'Thiếu xương '+missing.join(', ')};
    if(!Number.isFinite(lift)||Math.abs(lift)>60)return {ok:false,message:'Góc nâng cần nằm trong ±60°.'};
    const [name,keys]=GESTURES[motionId];
    const gesture=[name,keys.map(k=>k.a?.armR!=null && motionId==='guard_stance' ?
      {...k,a:{...k.a,armR:k.a.armR-lift}} : k)];
    const states=mxStates('g:'+motionId,false,gesture);
    return {ok:true,actor:a,motion:m,gesture,states,frames:states.length,message:'Sẽ áp dụng '+m.label+' cho '+a.name+'. Chưa thay đổi cảnh.'};
  }
  async function run(actorId,motionId,lift=0,ms=80) {
    const p=preview(actorId,motionId,lift); if(!p.ok) return p;
    if(typeof window.mxUse!=='function') return {ok:false,message:'Thư viện động tác chưa sẵn sàng.'};
    if(!Number.isInteger(ms)||ms<40||ms>500)return {ok:false,message:'Nhịp phải từ 40 đến 500 ms.'};
    if(playing)stopPlay();
    selectActor(actorId);
    const start=S.cur;
    const result=await ppGesture(motionId,{ch:actorId,g:p.gesture,mir:false,dur:ms/1000});
    if(result)await selectFrame(start+result);
    if(!result) return {ok:false,message:'Không thể áp dụng động tác. Kiểm tra vai trò xương bắt buộc.'};
    return {ok:true,message:'Đã áp dụng '+p.motion.label+' cho '+p.actor.name+'.'};
  }
  function open() {
    const actors=actorList(), motions=motionList();

    if(!motions.length){window.toast('Chưa có thư viện động tác');return;}
    const opts=actors.map(a=>'<option value="'+a.id.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">'+a.name.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+' · '+escHtml(a.id)+'</option>').join('');
    const acts=motions.map(m=>'<option value="'+m.id+'">'+m.label+'</option>').join('');
    const html='<p>Điều khiển bằng các nút và danh sách có nhãn. Chọn vai theo ID, chọn động tác, xem trước rồi mới áp dụng. Không dùng API AI.</p>'+
      '<label class="set-row" for="frameActorSelect">Chọn vai <select id="frameActorSelect" style="min-height:42px;min-width:180px">'+opts+'</select></label>'+
      '<label class="set-row" for="frameActionSelect">Động tác <select id="frameActionSelect" style="min-height:42px;min-width:180px">'+acts+'</select></label>'+
      '<label>Nhịp (ms) <input id="vlSpeed" type="number" min="40" max="500" value="80"></label>'+
      '<label>Nâng tay phải khi thủ (°) <input id="vlLift" type="number" min="-60" max="60" value="0"></label>'+
      '<canvas width="240" height="108" id="vlFig" hidden></canvas>'+
      '<div class="set-row"><button class="btn" id="frameControlPreview">Xem trước</button><button class="btn primary" id="frameControlApply">Áp dụng</button></div>'+
      '<div id="frameControlStatus" role="status" class="lbl" style="white-space:pre-wrap;margin-top:8px"></div>';
    window.modal({title:'Điều khiển Frame',html,buttons:[{label:'Thêm mẫu',value:'kit'},{label:'Đóng',value:null}],onOpen:(ov,close)=>{
      const q=s=>ov.querySelector(s),status=q('#frameControlStatus');
      if(!actors.length)status.textContent='Chưa có nhân vật ghép.';
      q('#frameControlPreview').addEventListener('click',()=>{
        const r=preview(q('#frameActorSelect').value,q('#frameActionSelect').value,Number(q('#vlLift').value));
        const cv=q('#vlFig'),g=cv.getContext('2d');cv.hidden=!r.ok;
        if(r.ok){g.clearRect(0,0,240,108);[.2,.5,.85].forEach((t,i)=>mxDrawFig(g,r.states[Math.floor(t*r.frames)],40+80*i,50,60));}
        status.textContent=r.ok?r.message+' ('+r.frames+' frame động tác).':'Không thể xem trước: '+r.message;
      });
      q('#frameControlApply').addEventListener('click',async()=>{
        const btn=q('#frameControlApply');btn.disabled=true;
        try{const r=await run(q('#frameActorSelect').value,q('#frameActionSelect').value,Number(q('#vlLift').value),Number(q('#vlSpeed').value));status.textContent=r.message;if(r.ok)close(null);}
        catch(e){status.textContent='Lỗi: '+String(e.message||e);}
        finally{btn.disabled=false;}
      });
    }}).then(v=>{if(v==='kit')kitDialog();});
  }
  // bảng này tự gọi run() lúc đang mở; chỉ lệnh gọi từ ngoài mới phải hỏi apiBusy()
  window.FrameStudioControl=Object.freeze({actors:actorList,motions:motionList,preview,run:async(...a)=>apiBusy()?{ok:false,message:API_BUSY}:run(...a),open});
  window.addEventListener('DOMContentLoaded',()=>{
    const host=document.querySelector('#moreHold');
    if(host&&!document.querySelector('#frameStudioControlBtn')){
      const b=document.createElement('button');b.type='button';b.id='frameStudioControlBtn';b.className='chip small';
      b.textContent='Điều khiển Frame';b.title='Chọn nhân vật và điều khiển động tác bằng giao diện';
      b.addEventListener('click',()=>{closePop();open();});host.appendChild(b);(OPT_MORE.pp ||= []).push(b.id);
    }
  });
})();
