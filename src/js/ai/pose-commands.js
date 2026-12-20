/* Frame 2.5D safe pose commands. All edits are local and committed as one undo step. */
(() => {
  'use strict';
  const finite = n => typeof n === 'number' && Number.isFinite(n);
  const idOk = v => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,95}$/.test(v);
  const parts = () => typeof S !== 'undefined' && Array.isArray(S.pp && S.pp.parts) ? S.pp.parts : [];
  const actorOf = p => {
    try { return typeof window.ppCharOf === 'function' ? ppCharOf(p) || (!p.parent ? p.id : null) : (!p.parent ? p.id : null); }
    catch (_) { return !p.parent ? p.id : null; }
  };
  function validate(commands) {
    const errors = [], out = [];
    if (!Array.isArray(commands) || !commands.length) return { ok: false, errors: [{ field: '$', message: 'Cần ít nhất một lệnh.' }], commands: [] };
    if (commands.length > 100) return { ok: false, errors: [{ field: '$', message: 'Tối đa 100 lệnh mỗi lần.' }], commands: [] };
    const turns = new Map(), scene = sceneList().find(sc=>sc.a<=S.cur && S.cur<=sc.b);
    const ps = parts(), frames = typeof S !== 'undefined' && Array.isArray(S.frames) ? S.frames : [];
    commands.forEach((c, i) => {
      const fail = (field, message) => errors.push({ index: i, field, message });
      if (!c || typeof c !== 'object' || Array.isArray(c)) { fail('$', 'Lệnh phải là object.'); return; }
      for (const k of Object.keys(c)) if (!['actorId','partId','frameIndex','rotationDelta','dx','dy'].includes(k)) fail(k, 'Trường không hỗ trợ.');
      if (!idOk(c.actorId)) fail('actorId', 'ID vai không hợp lệ.');
      if (!idOk(c.partId)) fail('partId', 'ID khớp không hợp lệ.');
      if (!Number.isInteger(c.frameIndex) || c.frameIndex < 0 || c.frameIndex >= frames.length) fail('frameIndex', 'Frame không tồn tại.');
      const actor = ps.find(p => p.id === c.actorId && !p.parent);
      if (!actor || actorOf(actor) !== c.actorId) fail('actorId', 'Không tìm thấy vai trong dự án.');
      const part = ps.find(p => p.id === c.partId && actorOf(p) === c.actorId);
      if (scene && (c.frameIndex<scene.a || c.frameIndex>scene.b)) fail('frameIndex','Ngoài cảnh hiện tại.');
      const pose = frames[c.frameIndex]?.pp?.[c.partId];
      if (actor?.lk || part?.lk || pose?.pin) fail('partId','Vai hoặc khớp đang khóa.');
      if (!part) fail('partId', 'Khớp không thuộc vai đã chọn.');
      for (const k of ['rotationDelta','dx','dy']) if (Object.hasOwn(c,k) && !finite(c[k])) fail(k, 'Giá trị phải là số hữu hạn.');
      if (errors.some(e=>e.index===i)) return;
      const key = c.frameIndex + '/' + c.partId;
      const angle = (turns.get(key) ?? pose?.r ?? 0) + (c.rotationDelta ?? 0);
      turns.set(key, angle);
      if (part.al && (angle < part.al[0] || angle > part.al[1])) fail('rotationDelta','Vượt giới hạn khớp.');
      if (Math.abs(Number(c.rotationDelta || 0)) > 180) fail('rotationDelta', 'Góc chỉnh phải trong ±180°.');
      if (Math.abs(Number(c.dx || 0)) > 1000) fail('dx', 'Dịch X phải trong ±1000 px.');
      if (Math.abs(Number(c.dy || 0)) > 1000) fail('dy', 'Dịch Y phải trong ±1000 px.');
      if (!errors.some(e => e.index === i)) out.push({ actorId:c.actorId, partId:c.partId, frameIndex:c.frameIndex,
        rotationDelta:Number(c.rotationDelta || 0), dx:Number(c.dx || 0), dy:Number(c.dy || 0) });
    });
    return { ok: errors.length === 0, errors, commands: errors.length ? [] : out };
  }
  function preview(commands) {
    const v = validate(commands);
    return { ok:v.ok, errors:v.errors, changes:v.ok ? v.commands.map(c => ({ action:'adjust-joint', ...c })) : [] };
  }
  async function apply(commands) {
    const v = validate(commands);
    if (!v.ok) return { ok:false, errors:v.errors };
    if (typeof window.ppSnapStep !== 'function' || typeof ppPoseFor !== 'function' || typeof window.ppSetCharPose !== 'function') {
      return { ok:false, errors:[{ field:'$', message:'Bộ máy nhân vật ghép chưa sẵn sàng.' }] };
    }
    await ppSnapStep(async () => {
      for (const c of v.commands) {
        const f = S.frames[c.frameIndex], P = { ...(f.pp || {}) }, q = { ...(P[c.partId] || {}) };
        q.r = (Number(q.r) || 0) + c.rotationDelta;
        q.dx = (Number(q.dx) || 0) + c.dx;
        q.dy = (Number(q.dy) || 0) + c.dy;
        P[c.partId] = q;
        ppSetCharPose(f, c.actorId, P, true);
      }
      return { addedFrames:[] };
    });
    return { ok:true, applied:v.commands.length };
  }
  function open() {
    const html = '<p>Chỉnh tư thế bằng bảng điều khiển hoặc JSON đã kiểm tra. Có thể xem trước, hủy hoặc áp dụng; một lần áp dụng tạo đúng một bước hoàn tác.</p>' +
      '<label>Khớp <select id="posePart"></select></label><div class="set-row"><label>Góc xoay (°) <input id="framePoseRot" type="number" min="-180" max="180" step="1" value="0"></label><label>Dịch X <input id="framePoseDx" type="number" min="-1000" max="1000" step="1" value="0"></label><label>Dịch Y <input id="framePoseDy" type="number" min="-1000" max="1000" step="1" value="0"></label><button class="btn" id="framePoseAddControl">Thêm lệnh từ bảng</button></div>' +
      '<textarea id="framePoseCommands" rows="8" spellcheck="false" style="width:100%;box-sizing:border-box;font:12px monospace"></textarea>' +
      '<div class="set-row"><button class="btn" id="framePosePreview">Xem trước</button><button class="btn primary" id="framePoseApply">Áp dụng</button></div>' +
      '<div id="framePoseStatus" role="status" class="lbl" style="white-space:pre-wrap;margin-top:8px"></div>';
    if (typeof window.modal !== 'function') { window.toast('Không mở được bảng sửa tư thế'); return; }
    window.modal({ title:'Sửa tư thế bằng lệnh', html, buttons:[{label:'Đóng',value:null}], onOpen:ov => {
      const q=s=>ov.querySelector(s), input=q('#framePoseCommands'), status=q('#framePoseStatus');
      const pick=q('#posePart');
      for(const p of parts()) pick.add(new Option((p.role||p.name||'Gốc')+' · '+actorOf(p)+' · '+p.id,p.id,false,p.id===ppSel));
      input.value='[]';
      const read=()=>{try{return JSON.parse(input.value);}catch(e){return {__parseError:e.message};}};
      q('#framePoseAddControl').addEventListener('click',()=>{
        const ps=parts(),sel=ps.find(p=>p.id===pick.value),actor=sel&&actorOf(sel);
        if(!sel||!actor){status.textContent='Chưa có khớp/vai để điều khiển. Chọn nhân vật ghép trước.';return;}
        const current=read();if(current&&current.__parseError){status.textContent='JSON hiện tại lỗi; sửa hoặc khôi phục trước khi thêm.';return;}
        if(!Array.isArray(current)){status.textContent='Cần mảng lệnh.';return;}
        const list=current;
        list.push({actorId:actor,partId:sel.id,frameIndex:Number(S.cur)||0,
          rotationDelta:Number(q('#framePoseRot').value)||0,dx:Number(q('#framePoseDx').value)||0,dy:Number(q('#framePoseDy').value)||0});
        input.value=JSON.stringify(list,null,2);status.textContent='Đã thêm một lệnh từ bảng điều khiển. Bấm Xem trước để kiểm tra.';
      });
      q('#framePosePreview').addEventListener('click',()=>{
        const raw=read(); if(raw && raw.__parseError){status.textContent='JSON lỗi: '+raw.__parseError;return;}
        const p=preview(raw); status.textContent=p.ok ? 'Chưa ghi. '+JSON.stringify(p.changes) :
          p.errors.map(e=>'['+e.index+'] '+e.field+': '+e.message).join('\n');
      });
      q('#framePoseApply').addEventListener('click',async()=>{
        const raw=read(); if(raw && raw.__parseError){status.textContent='JSON lỗi: '+raw.__parseError;return;}
        const p=preview(raw); if(!p.ok){status.textContent=p.errors.map(e=>'['+e.index+'] '+e.field+': '+e.message).join('\n');return;}
        q('#framePoseApply').disabled=true;
        try { const r=await apply(raw); if(r.ok)input.value='[]'; status.textContent=r.ok ? 'Đã áp dụng '+r.applied+' lệnh. Có thể Hoàn tác một lần.' : r.errors.map(e=>e.message).join('\n'); }
        catch(e){status.textContent='Không áp dụng được: '+String(e.message||e);}
        finally {q('#framePoseApply').disabled=false;}
      });
    }});
  }
  window.FramePoseCommands = Object.freeze({ validate, preview, apply, open });
  window.addEventListener('DOMContentLoaded',()=>{
    const host=document.querySelector('#moreHold');
    if(host && !document.querySelector('#framePoseCommandsBtn')){
      const b=document.createElement('button');b.type='button';b.id='framePoseCommandsBtn';b.className='chip small';
      b.textContent='Sửa tư thế bằng lệnh';b.title='Xem trước và áp dụng chỉnh khớp bằng lệnh JSON';
      b.addEventListener('click',()=>{closePop();open();});host.appendChild(b);(OPT_MORE.pp ||= []).push(b.id);
    }
  });
})();
