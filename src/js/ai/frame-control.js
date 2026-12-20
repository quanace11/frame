/* Frame 2.5D · D7 accessible, local UI control for character actions. */
(() => {
  'use strict';
  const actorList = () => {
    const ps = typeof S !== 'undefined' && Array.isArray(S.pp && S.pp.parts) ? S.pp.parts : [];
    return ps.filter(p => !p.parent && p.c && p.id).map((p, i) => ({
      id:p.id, name:String(p.name || p.label || p.lname || (typeof window.lyrName==='function' ? lyrName(p) : '') || p.role || ('Nhân vật '+(i+1))).slice(0,80)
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
  function preview(actorId,motionId) {
    const a=actorList().find(x=>x.id===actorId), m=motionList().find(x=>x.id===motionId);
    if(!a) return {ok:false,message:'Không tìm thấy vai đã chọn.'};
    if(!m) return {ok:false,message:'Động tác không được hỗ trợ.'};
    const states=typeof window.mxStates==='function'?mxStates('g:'+motionId,false):[];
    return {ok:true,actor:a,motion:m,frames:states.length,message:'Sẽ áp dụng '+m.label+' cho '+a.name+'. Chưa thay đổi cảnh.'};
  }
  async function run(actorId,motionId) {
    const p=preview(actorId,motionId); if(!p.ok) return p;
    if(typeof window.mxUse!=='function') return {ok:false,message:'Thư viện động tác chưa sẵn sàng.'};
    selectActor(actorId);
    const result=await mxUse('g:'+motionId);
    if(!result) return {ok:false,message:'Không thể áp dụng động tác. Kiểm tra vai trò xương bắt buộc.'};
    return {ok:true,message:'Đã áp dụng '+p.motion.label+' cho '+p.actor.name+'.'};
  }
  function open() {
    const actors=actorList(), motions=motionList();
    if(!actors.length){window.toast('Chưa có nhân vật ghép trong cảnh');return;}
    if(!motions.length){window.toast('Chưa có thư viện động tác');return;}
    const opts=actors.map(a=>'<option value="'+a.id.replace(/&/g,'&amp;').replace(/"/g,'&quot;')+'">'+a.name.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]))+'</option>').join('');
    const acts=motions.map(m=>'<option value="'+m.id+'">'+m.label+'</option>').join('');
    const html='<p>Điều khiển bằng các nút và danh sách có nhãn. Chọn vai theo ID, chọn động tác, xem trước rồi mới áp dụng. Không dùng API AI.</p>'+
      '<label class="set-row" for="frameActorSelect">Chọn vai <select id="frameActorSelect" style="min-height:42px;min-width:180px">'+opts+'</select></label>'+
      '<label class="set-row" for="frameActionSelect">Động tác <select id="frameActionSelect" style="min-height:42px;min-width:180px">'+acts+'</select></label>'+
      '<div class="set-row"><button class="btn" id="frameControlPreview">Xem trước</button><button class="btn primary" id="frameControlApply">Áp dụng</button></div>'+
      '<div id="frameControlStatus" role="status" class="lbl" style="white-space:pre-wrap;margin-top:8px"></div>';
    window.modal({title:'Điều khiển Frame · D7',html,buttons:[{label:'Đóng',value:null}],onOpen:ov=>{
      const q=s=>ov.querySelector(s),status=q('#frameControlStatus');
      q('#frameControlPreview').addEventListener('click',()=>{
        const r=preview(q('#frameActorSelect').value,q('#frameActionSelect').value);
        status.textContent=r.ok?r.message+' ('+r.frames+' frame động tác).':'Không thể xem trước: '+r.message;
      });
      q('#frameControlApply').addEventListener('click',async()=>{
        const btn=q('#frameControlApply');btn.disabled=true;
        try{const r=await run(q('#frameActorSelect').value,q('#frameActionSelect').value);status.textContent=r.message;}
        catch(e){status.textContent='Lỗi: '+String(e.message||e);}
        finally{btn.disabled=false;}
      });
    }});
  }
  window.FrameStudioControl=Object.freeze({actors:actorList,motions:motionList,preview,run,open});
  window.addEventListener('DOMContentLoaded',()=>{
    const host=document.querySelector('#moreHold');
    if(host&&!document.querySelector('#frameStudioControlBtn')){
      const b=document.createElement('button');b.type='button';b.id='frameStudioControlBtn';b.className='chip small';
      b.textContent='Điều khiển Frame';b.title='Chọn nhân vật và điều khiển động tác bằng giao diện';
      b.addEventListener('click',open);host.appendChild(b);
    }
  });
})();
