/* ===== 🤖 Từ kịch bản ra bảng phân cảnh (script-board.js) =====
   Dán kịch bản → danh sách thẻ cảnh {name, sec, say, text, shot} → sửa từng thẻ → ✓ Tạo: mỗi thẻ = 1 frame trống đầu cảnh
   (f.scene = tên, dur = số giây, chữ trên màn hình = 1 chữ, ghi chú f.xn = góc máy + lời thoại).
   Chia bằng tay (nhận CẢNH 1 – Tên và mốc 00:00 – 01:15 ở dòng kế. Nếu không có tiêu đề, mỗi đoạn cách nhau 1 dòng trống = 1 cảnh) luôn dùng được; 🤖 Chia bằng AI là TUỲ CHỌN: gửi kịch bản tới Google
   Gemini bằng khoá của chính người dùng (localStorage fs-gemini-key, như 🤖 AI nhân vật), yêu cầu JSON rồi kiểm tra kỹ (ksClean).
   Chữ từ AI chỉ vào trang qua value/textContent (ô nhập) hoặc escHtml. */
const KS_MODEL = 'gemini-2.5-flash';
const KS_SHOTS = [['', '—'], ['wide', 'Toàn cảnh'], ['med', 'Trung cảnh'], ['close', 'Cận cảnh'], ['ecu', 'Đặc tả'], ['pov', 'Góc nhìn nhân vật']];
var KS = { cards: [], text: '' };
const ksShotName = k => (KS_SHOTS.find(s => s[0] === k) || KS_SHOTS[0])[1];
// rough seconds for spoken words (~2.6 words/s), at least 1.5 s
const ksSecFor = s => { const n = String(s || '').trim().split(/\s+/).filter(Boolean).length; return Math.max(1.5, Math.round(n / 2.6 * 2) / 2); };
// manual split: paragraphs separated by an empty line; "Tên: …" on the first line = scene name
// A timecoded screenplay takes precedence over the paragraph fallback.
function ksTimed(txt) {
  const heads = [...txt.matchAll(/^[ \t#*]*(cảnh[ \t]+\d+\b[^\n]*)/gimu)];
  if (!heads.length) return null;
  const clock = v => v.split(':').reduce((a, x) => 60 * a + Number(x.replace(',', '.')), 0);
  const hasTimes = /\d+:\d\d\s*[-–—→]+\s*\d+:\d\d/.test(txt);
  let last = null;
  return heads.map((h, i) => {
    const block = txt.slice(h.index + h[0].length, heads[i + 1]?.index).trim();
    const m = /^(?:[* ]*)(\d+(?::[0-5]\d){1,2}(?:[.,]\d+)?)\s*[-–—→]+\s*(\d+(?::[0-5]\d){1,2}(?:[.,]\d+)?)\**[ \t]*$/m.exec(block);
    if (hasTimes && !m) throw new Error('Thiếu mốc thời gian hợp lệ ở ' + h[1]);
    const say = (m ? block.replace(m[0], '') : block).trim();
    const start = m && clock(m[1]), end = m && clock(m[2]);
    if (m && (end - start < 0.5 || (last != null && Math.abs(last - start) > 0.001)))
      throw new Error('Kiểm tra mốc thời gian ở ' + h[1] + ' (các cảnh phải nối tiếp nhau, dài từ 0,5 giây).');
    last = end;
    return { name: h[1].replace(/[*: ]+$/, ''), sec: m ? end - start : ksSecFor(say), say, text: '', shot: '' };
  });
}
function ksSplit(txt) {
  const clean = String(txt || '').replace(/\r/g, '').trim();
  if (/^[#* \t]*cảnh[ \t]+\d+\b/im.test(clean) && (/^[#* \t]*cảnh[ \t]+\d+\s*[-–—]/im.test(clean) || /\d+:\d\d\s*[-–—→]+\s*\d+:\d\d/.test(clean))) {
    const first = clean.search(/^[#* \t]*cảnh[ \t]+\d+\b/im);
    const cards = ksTimed(clean);
    if (first > 0) cards[0].say = clean.slice(0, first).trim() + '\n' + cards[0].say;
    return cards;
  }
  return String(txt || '').replace(/\r/g, '').split(/\n\s*\n+/).map(s => s.trim()).filter(Boolean).map((s, k) => {
    const lines = s.split('\n'), m = lines.length > 1 && /^([^:]{1,40}):\s*$/.exec(lines[0]);
    const say = (m ? lines.slice(1) : lines).join(' ').replace(/\s+/g, ' ').trim();
    return { name: m ? m[1].trim() : `Cảnh ${k + 1}`, sec: ksSecFor(say), say, text: '', shot: '' };
  });
}
// whatever came back from the AI → safe cards (or null)
function ksClean(raw) {
  let a = raw; if (a && !Array.isArray(a)) a = a.scenes || a.cards || null;
  if (!Array.isArray(a)) return null;
  const str = (v, n) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, n) : '';
  const shots = KS_SHOTS.map(s => s[0]);
  const out = a.filter(c => c && typeof c === 'object').map((c, k) => {
    const sec = Number(c.sec != null ? c.sec : c.seconds);
    return { name: String(c.name || c.title || '').trim() || `Cảnh ${k + 1}`, sec: Number.isFinite(sec) ? Math.max(0.5, Math.round(sec * 2) / 2) : ksSecFor(c.say), say: String(c.say || c.dialogue || '').trim(), text: str(c.text || c.onscreen, 60), shot: shots.includes(c.shot) ? c.shot : '' };
  });
  return out.length ? out : null;
}
function ksPrompt(txt) {
  return 'Split this film script into scenes for a storyboard. Reply with ONLY a JSON array, no other text. ' +
    'Each item: {"name": short scene name in the script\'s language (max 4 words), "sec": seconds (number, respect all timecodes), "say": all spoken lines with speaker names in NAME: dialogue format, separated by newlines, ' +
    '"text": short on-screen caption (max 6 words, may be empty), "shot": one of "wide", "med", "close", "ecu", "pov" or ""}. Keep the order. Script:\n\n' + txt;
}
async function ksAi(txt, fetchFn = fetch) {
  const key = lsGet(AI_KEY_LS); if (!key) throw Object.assign(new Error('Chưa có khoá Gemini.'), { noKey: 1 });
  let r;
  try {
    r = await fetchFn(AI_ENDPOINT + encodeURIComponent(KS_MODEL) + ':generateContent', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: ksPrompt(txt) }] }], generationConfig: { responseMimeType: 'application/json' } }) });
  } catch (e) { throw new Error('📶 Không kết nối được Google. Kiểm tra mạng rồi thử lại, hoặc dùng ✂ Chia bằng tay.'); }
  let j = null; try { j = await r.json(); } catch (e) { j = null; }
  if (!r.ok) throw aiErrMsg(r.status, j);
  if (j?.candidates?.[0]?.finishReason === 'MAX_TOKENS') throw new Error('AI trả về thiếu nội dung. Hãy chia bằng tay hoặc gửi từng phần.');
  const parts = (((j && j.candidates || [])[0] || {}).content || {}).parts || [];
  let t = parts.map(p => p.text || '').join('').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim(), data = null;
  try { data = JSON.parse(t); } catch (e) { const m = /\[[\s\S]*\]/.exec(t); if (m) { try { data = JSON.parse(m[0]); } catch (e2) { data = null; } } }
  const cards = ksClean(data); if (!cards) throw new Error('🤔 AI trả về dữ liệu không đọc được. Thử lại, hoặc dùng ✂ Chia bằng tay.');
  if (/\d+:\d\d\s*[-–—→]+\s*\d+:\d\d/.test(txt)) {
    const timed = ksTimed(txt.replace(/\r/g,''));
    if (timed) {
      if (timed.length !== cards.length) throw new Error('Số cảnh AI không khớp kịch bản. Dùng chia bằng tay để giữ đúng thời lượng.');
      cards.forEach((c,i)=>{c.sec=timed[i].sec;});
    }
  }
  return cards;
}
/* --- building the frames --- */
function ksTextObj(s) { return { id: newId(), str: s, x: W / 2, y: H * 0.78, size: 96, color: '#ffe14d', style: 'comic', rot: 0 }; }
function ksFrameFor(c, src) {
  const f = newFrameObj(src ? src.bgId : S.frames[0].bgId, true);
  f.dur = Math.round(Math.max(0.5, +c.sec || 2) * 1000); f.scene = c.name || 'Cảnh';
  if (['wide','med','close','ecu'].includes(c.shot)) {
    const z = {wide:1,med:1.35,close:2,ecu:3}[c.shot];
    f.cam = {...camClamp({x:W/2,y:H/2,z}),tr:'cut'};
  }
  if (c.text) f.texts = [ksTextObj(c.text)];
  const note = [c.shot ? '🎥 ' + ksShotName(c.shot) : '', c.say ? '🗣 ' + c.say : ''].filter(Boolean).join('\n'); if (note) f.xn = note;
  if (S.pp && S.pp.parts.length && src) {   // characters stay where they are but hidden (like + Frame trống)
    f.pp = ppClone(src.pp); f.ppKey = false; f.lip = lipCopy(src) || {}; delete f.lip.m; delete f.lip.pid; delete f.lip.lv; delete f.lip.eb;
    f.lip.off = {}; for (const r of ppRoots()) f.lip.off[r.id] = 1;
  }
  return f;
}
// mode 'new' = a new project, 'end' = after the last frame (1 undo step)
async function ksBuild(cards, mode) {
  cards = (cards || []).filter(Boolean); if (!cards.length) return false;
  if (playing) stopPlay(); commitFloating();
  if (mode === 'new') {
    if (!await createProject(W < H ? 1080 : 1920, W < H ? 1920 : 1080)) return false;
    const f0 = S.frames[0], n0 = ksFrameFor(cards[0], null);
    Object.assign(f0, { dur: n0.dur, scene: n0.scene, cam:n0.cam }); if (n0.texts) f0.texts = n0.texts; if (n0.xn) f0.xn = n0.xn;
    const rest = cards.slice(1).map(c => ksFrameFor(c, f0));
    for (const f of rest) S.frames.push(f);
    for (const f of S.frames) await drawThumb(f);
    buildStrip(); await selectFrame(0); histRebase(); scheduleSave(); evictSoon();
  } else {
    const at = S.frames.length, last = S.frames[at - 1], added = cards.map(c => ksFrameFor(c, last));
    await insertFrames(at, added); if (S.pp && S.pp.parts.length) ppRetween(); buildStrip(); await selectFrame(at); scheduleSave(); evictSoon();
  }
  toast(`🎬 Đã tạo ${cards.length} cảnh, ${Math.round(cards.reduce((s, c) => s + (+c.sec || 0), 0))} giây. Ghi chú cảnh ở Thuộc tính → Frame.`, 3200);
  return true;
}
/* --- the dialog: step 1 paste, step 2 cards --- */
function ksCardHtml(c, k) {
  return `<div class="ksCard" data-ksi="${k}"><div class="ksHead"><b>${k + 1}</b><input type="text" data-ksf="name" ><label>Giây <input type="number" data-ksf="sec" min="0.5" step="0.001"></label>` +
    `<select data-ksf="shot">${KS_SHOTS.map(s => `<option value="${s[0]}">${s[1]}</option>`).join('')}</select><button class="chip small" data-ksdel="${k}" title="Bỏ cảnh này">🗑</button></div>` +
    `<textarea data-ksf="say" rows="2" placeholder="Lời thoại / lời đọc"></textarea><input type="text" data-ksf="text" maxlength="60" placeholder="Chữ trên màn hình (có thể để trống)"></div>`;
}
// values go in through .value (never as HTML), so text from the AI can't run as code
function ksFill(box) {
  box.innerHTML = KS.cards.map(ksCardHtml).join('') || '<p class="hint">Chưa có cảnh nào.</p>';
  box.querySelectorAll('.ksCard').forEach(el => {
    const c = KS.cards[+el.dataset.ksi];
    el.querySelectorAll('[data-ksf]').forEach(inp => {
      inp.value = c[inp.dataset.ksf] != null ? c[inp.dataset.ksf] : '';
      inp.addEventListener('input', () => { const k = inp.dataset.ksf; c[k] = k === 'sec' ? Math.max(0.5, +inp.value || 0.5) : inp.value; ksTotal(box); });
    });
  });
  ksTotal(box);
}
function ksTotal(box) { const t = box.closest('.dlg') && box.closest('.dlg').querySelector('#ksTot'); if (t) t.textContent = `${KS.cards.length} cảnh · ${Math.round(KS.cards.reduce((s, c) => s + (+c.sec || 0), 0) * 10) / 10} giây`; }
async function ksDialog(mode0) {
  let mode = mode0 || 'new';
  const v = await modal({
    title: '🤖 Từ kịch bản ra bảng phân cảnh',
    html: `<div class="ksStep1"><p class="hint">Dán kịch bản. <b>✂ Chia bằng tay</b>: nhận CẢNH 1 – Tên và mốc 00:00 – 01:15 ở dòng kế. Nếu không có tiêu đề, mỗi đoạn cách nhau 1 dòng trống = 1 cảnh (dòng đầu "Tên cảnh:" = tên). <b>🤖 Chia bằng AI</b> (tuỳ chọn) sẽ <b>gửi kịch bản tới Google (Gemini)</b> bằng khoá của bạn.</p>
<textarea id="ksTxt" rows="7" placeholder="Bạn có biết…&#10;&#10;Cảnh 2:&#10;…"></textarea>
<div class="btnrow"><button class="btn" id="ksHand">✂ Chia bằng tay</button><button class="btn" id="ksAiBtn">🤖 Chia bằng AI</button><span class="lbl" id="ksMsg"></span></div></div>
<div class="ksStep2" hidden><div class="btnrow"><span class="lbl" id="ksTot"></span><button class="chip small" id="ksAdd">＋ Cảnh</button><button class="chip small" id="ksBack">↩ Sửa kịch bản</button></div>
<div class="ksList" id="ksList"></div>
<div class="btnrow"><label class="lbl"><input type="radio" name="ksMode" value="new"> Dự án mới</label><label class="lbl"><input type="radio" name="ksMode" value="end"> Thêm vào cuối dự án này</label></div></div>`,
    buttons: [{ label: 'Huỷ', value: null }, { label: '✓ Tạo', value: 'go', primary: true, cls: 'ksGo', action: () => KS.cards.length > 0 }],
    onOpen: ov => {
      const s1 = ov.querySelector('.ksStep1'), s2 = ov.querySelector('.ksStep2'), list = ov.querySelector('#ksList'), msg = ov.querySelector('#ksMsg'), txt = ov.querySelector('#ksTxt'), go = ov.querySelector('.ksGo');
      txt.value = KS.text; go.disabled = true;
      ov.querySelectorAll('[name=ksMode]').forEach(r => { r.checked = r.value === mode; r.addEventListener('change', () => { mode = r.value; }); });
      const show = cards => { KS.cards = cards; s1.hidden = true; s2.hidden = false; go.disabled = false; ksFill(list); };
      ov.querySelector('#ksHand').addEventListener('click', () => { KS.text = txt.value; let c; try { c = ksSplit(txt.value); } catch (err) { msg.textContent = err.message; return; } if (!c.length) { msg.textContent = 'Kịch bản đang trống.'; return; } show(c); });
      ov.querySelector('#ksAiBtn').addEventListener('click', async e => {
        KS.text = txt.value; if (!txt.value.trim()) { msg.textContent = 'Kịch bản đang trống.'; return; }
        if (!lsGet(AI_KEY_LS)) { msg.textContent = 'Chưa có khoá Gemini: dùng ✂ Chia bằng tay, hoặc thêm khoá ở 🤖 AI nhân vật.'; return; }
        e.target.disabled = true; msg.textContent = '⏳ AI đang chia cảnh…';
        try { show(await ksAi(txt.value)); msg.textContent = ''; } catch (err) { msg.textContent = err.message || String(err); }
        e.target.disabled = false;
      });
      ov.querySelector('#ksAdd').addEventListener('click', () => { KS.cards.push({ name: `Cảnh ${KS.cards.length + 1}`, sec: 2, say: '', text: '', shot: '' }); ksFill(list); });
      ov.querySelector('#ksBack').addEventListener('click', () => { s1.hidden = false; s2.hidden = true; go.disabled = true; });
      list.addEventListener('click', e => { const b = e.target.closest('[data-ksdel]'); if (!b) return; KS.cards.splice(+b.dataset.ksdel, 1); ksFill(list); });
    }
  });
  if (v === 'go') await ksBuild(KS.cards, mode);
}

// Preview on a disposable canvas and pose. Never write a preview key.
async function ksEventDialog(rid) {
  const esc=t=>String(t).replace(/[&<>"]/g,c=>"&#"+c.charCodeAt(0)+";");
  const i=S.cur,f=curFrame(),roots=ppRoots().filter(p=>!p.prop);
  if(f.cam&&!f.cam.el)return toast('Đã giữ nguyên key camera có sẵn');
  if(f.cam?.locked){
    const ok=await modal({title:'Mốc đang khóa',buttons:[{label:'Giữ khóa'},{label:'Mở khóa',value:true}]});
    if(ok)await ppSnapStep(()=>{f.cam={...f.cam,locked:false};markEdited(f)});
    return;
  }
  const old=f.cam?.el||{};
  let data,err;
  const val=await modal({title:'Mốc dựng · hình '+(i+1),html:`
    <label>Nhân vật <select id="evWho">${roots.map(r=>`<option value="${esc(r.id)}">${esc(lyrName(r))}</option>`).join('')}</select></label>
    <label>Cỡ cảnh <select id="evKind"><option value="face">Cận người nghe</option><option value="medium">Trung</option><option value="full">Toàn thân</option><option value="shoe">Giày</option><option value="hand">Tay</option><option value="wide">Toàn cảnh</option></select></label>
    <p><label>Âm thanh <select id="evSound"><option value="">Không thêm</option><option value="actor">Bước khi chạm đất</option><option value="outside">Bước ngoài hình</option></select></label></p>
    <label>Phản ứng <select id="evFace"></select></label>
    <label>Giữ đến hình <input id="evEnd" type="number" min="${i+1}" max="${S.frames.length}" value="${i+1}"></label>
    <p><label><input type="checkbox" id="evLock"> Khóa mốc</label></p>
    <canvas width="448" height="252" style="width:100%;background:#253848"></canvas><p class="hint" id="evInfo"></p>`,
    buttons:[{label:'Hủy'},{label:'Áp dụng',primary:true,value:true,action:()=>!err}],
    onOpen:ov=>{
      const get=s=>ov.querySelector(s), who=get('#evWho'),face=get('#evFace');
      who.value=old.rid||rid;if(!who.value)who.selectedIndex=0;
      get('#evKind').value=old.kind||'face';get('#evSound').value=old.sound||'';
      get('#evEnd').value=Math.min(S.frames.length,(old.end??i)+1);
      const reset=()=>{face.innerHTML='<option value="">Giữ nguyên</option>'+(ppPart(who.value)?.sets||[]).filter(s=>s.k==='face').map(s=>`<option value="${esc(s.id)}">${esc(s.name)}</option>`).join('')};
      reset();face.value=old.reaction||'';who.onchange=reset;
      const preview=()=>{
        const cv=get('canvas'),x=cv.getContext('2d');x.resetTransform();x.clearRect(0,0,cv.width,cv.height);
        data={i,rid:who.value,kind:get('#evKind').value,sound:get('#evSound').value,reaction:face.value,end:Number(get('#evEnd').value)-1,lock:get('#evLock').checked};
        err='';
        try{
          if(!Number.isInteger(data.end)||data.end<i||data.end>=S.frames.length)throw Error('Kiểm tra hình kết thúc');
          const cam=drEventKey(f,data.rid,data.kind),P=ppClone(f.pp||{}),root=ppPart(data.rid);
          if(root.lk)throw Error('Nhân vật đang khóa');
          const set=root.sets?.find(s=>s.id===data.reaction);
          if(set)for(const p of charParts(root)){const v=set.v[charRid(p)];if(v!=null)ppQ({pp:P},p.id).v=v}
          x.translate(cv.width/2,cv.height/2);x.scale(cv.width/W*cam.z,cv.height/H*cam.z);x.translate(-cam.x,-cam.y);
          const bg=bgOf(f);if(bg?.canvas)x.drawImage(bg.canvas,0,0);
          drawPuppet(x,P,f.lip);
        }catch(e){err=e.message}
        get('#evInfo').textContent=err||'Xem trước lớp nhân vật và nền. Áp dụng có thể hoàn tác.';
      };
      ov.oninput=preview;ov.onchange=preview;preview();
    }});
  if(val&&data&&!err)await ppSnapStep(()=>{drEventWrite(data)});
}
