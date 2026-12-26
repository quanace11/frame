/* ===== 🔎 Tìm tính năng + 🎓 Bài học (tính năng 19) =====
   FEATURES = bảng đăng ký duy nhất: {id, e (emoji), name, desc (1 câu), kw (từ khoá, không dấu cũng được), run(), at?}
   `at` = chỗ cần nhìn sau khi mở (selector hoặc hàm trả về phần tử): nhấp nháy 1,6 s (`fdFlash`).
   Các mục Menu (MENU_GROUPS) tự vào bảng (`fdFromMenu`), nên thêm mục Menu là tìm được ngay.
   findDialog(q) (phím /, Menu → ô tìm ở đầu, Menu → Trợ giúp → Tìm tính năng): gõ = lọc (`fdSearch`, không dấu qua libNorm,
   mọi từ phải khớp, khớp tên xếp trước), Enter = mở dòng đầu, ↑↓ = chọn.
   🎓 Bài học: LESSONS = [{id, e, name, steps: [{at, text, done(st)}]}]. lsnStart(id): lớp tối phủ màn hình (`#lsnHole` có
   box-shadow tối, khoét đúng nút cần bấm, không chặn chạm), thẻ `#lsnCard` (bước n/N, Bỏ qua, Bước sau); mỗi 250 ms
   (`lsnTick`) đo lại chỗ nút và gọi done(st) (st = trạng thái lúc bắt đầu bước: số frame, số bước hoàn tác…), đúng thì tự
   sang bước sau. Xong bài thì nhớ ở localStorage 'fs-lessons'. */
function fdTool(t, at) { return { run: () => setTool(t), at: at || `.tool[data-tool="${t}"]` }; }
function fdPP(tab, at) { const t = `[data-tabs="pp"] .tabb[data-t="${tab}"]`; return { run: () => { setTool('puppet'); openTab('pp', tab); }, at: at ? [at, t, '#ppEmpty'] : [t, '#ppEmpty'] }; }
function fdFX(tab, at) { const t = `[data-tabs="fx"] .tabb[data-t="${tab}"]`; return { run: () => { setTool('fx'); openTab('fx', tab); }, at: at ? [at, t] : t }; }
function fdClick(sel) { return { run: () => { const b = document.querySelector(sel); if (b) b.click(); }, at: sel }; }
const FEATURES = [
  { id: 'views', e: '🔄', name: 'Góc nhân vật (8 hướng)', desc: 'Một nhân vật có nhiều góc nhìn, mỗi góc 1 bộ xương riêng: thêm, thay, gỡ góc, xem trước và đổi góc theo frame.', kw: 'goc nhin nhan vat da goc 8 huong chinh dien nghieng sau lung chech xoay turnaround view angle', run: () => { setTool('puppet'); vwSetupDialog(ppSelChar()); } },
  { id: 'viewturn', e: '🔄', name: 'Xem từng hình lúc quay người', desc: 'Xem các hình trước và sau lúc nhân vật đổi góc: tay nào cầm kiếm, chân có nhảy chỗ không, chạy chậm.', kw: 'quay nguoi doi huong tung hinh tung khung cam kiem tay nao turn step frame', run: () => { setTool('puppet'); vwTurnDialog(ppSelChar()); } },
  { id: 'rigmap', e: '🦴', name: 'Liên kết khớp giữa các góc', desc: 'Nối đầu, vai, khuỷu, gối… tương ứng giữa các góc của một nhân vật; đặt tư thế nghỉ và điểm neo (cầm đồ, chạm đất).', kw: 'lien ket khop mapping joint skeleton rig diem neo anchor tu the nghi rest pose trai phai giai phau', run: () => { setTool('puppet'); rjDialog(ppSelChar()); } },
  { id: 'rigcal', e: '📐', name: 'Hiệu chuẩn đa góc', desc: 'Đưa các góc của một nhân vật về cùng chiều cao, mặt đất, tâm, điểm cầm vũ khí; xem thử xoay 360°.', kw: 'hieu chuan can chinh goc nhan vat chieu cao mat dat ban chan tam diem cam kiem xoay 360 calibrate turntable', run: () => { setTool('puppet'); rcDialog(ppSelChar()); } },
  { id: 'rig3d', e: '🧊', name: 'Xương 3D', desc: 'Tạo dáng 1 lần bằng bộ xương 3D; app tự chọn góc hình và dựng tay chân ở mọi hướng, có quay người và đi bộ.', kw: 'xuong 3d skeleton quay nguoi xoay huong ik keyframe di bo chay goc nhin yaw', run: () => { setTool('puppet'); r3Dialog(ppSelChar()); } },
  { id: 'cam3d', e: '🎥', name: 'Camera 3D', desc: 'Máy quay bay quanh nhân vật, lại gần, lên cao; góc hình và phông 3D đổi theo máy.', kw: 'camera 3d xoay bay quanh orbit may quay goc may phong nen 3d vo dai day vao can canh crane', run: () => { setTool('puppet'); c3Dialog(); } },
  { id: 'fight3d', e: '🥋', name: 'Đánh nhau 3D', desc: 'Hai nhân vật nhiều góc bước tới, đấm, đá, đỡ, né, té ngã trong không gian 3D; tay chân chạm đúng chỗ ở mọi góc máy.', kw: 'danh nhau 3d chien dau vo thuat dam da do ne te nga fight combat don', run: () => { setTool('puppet'); f3Dialog(ppSelChar()); } },
  { id: 'fightfx', e: '🐉', name: 'Nội lực và máy quay', desc: 'Khí quanh cổ tay, hai rồng quấn thân lao vào nhau, nổ, tia chỉ lực, bụi chân; máy tự lùi đủ chỗ cho đầu rồng. Tắt được từng thứ để xuất bản sạch.', kw: 'rong dragon noi luc khi cong chuong song long doi chuong no tia chi luc bui rung camera may quay vfx hieu ung danh nhau', run: () => { setTool('puppet'); fvDialog(ppSelChar()); } },
  { id: 'airfight', e: '🕊', name: 'Không chiến 3D', desc: 'Lao vào, chạm đòn, bật nhảy, trao đòn trên không, đánh văng rồi tiếp đất gập gối; bóng ở trên sàn, chỉnh được 5 mốc thời gian.', kw: 'khong chien danh nhau tren khong nhay bat nhay da bay song chuong vang ra tiep dat vo thuat 3d wushu air combat jump', run: () => { setTool('puppet'); afDialog(ppSelChar()); } },
  { id: 'poseswap', e: '🖐', name: 'Hình thay theo động tác', desc: 'Gán hình bàn tay, tay chân hoặc cả dáng theo góc, động tác, pha, bên người; có danh sách hình còn thiếu và khung mẫu để vẽ.', kw: 'hinh thay sprite swap pose ban tay nam xoe chi kiem chi ket an song chuong dang nhay tiep dat hinh con thieu', run: () => { setTool('puppet'); psDialog(ppSelChar()); } },
  { id: 'handlib', e: '✋', name: 'Kho bàn tay', desc: 'Nhập nhiều hình bàn tay PNG, đặt cổ tay và điểm nắm; tay cầm kiếm tự lấy đúng hình theo bên và góc, khoá được từng đoạn', kw: 'ban tay nam kiem kiem chi thu the cam kiem tay mo xoe trao mong vuot claw grip hand library png ngon tay chuoi kiem', run: () => menuRun('handlib') },
  { id: 'fightg', e: '🦶', name: 'Võ thuật có trọng lượng', desc: 'Chưởng, chỉ lực, đỡ, né với chân trụ khoá tại chỗ, bước từng chân, lực đi từ chân sau lên bàn tay và điểm chạm chung.', kw: 'vo thuat trong luong chuong chi luc the dung thu the cung bo ma bo hu bo chan tru khoa chan buoc phat luc do ne grounded stance palm', run: () => { setTool('puppet'); fgDialog(ppSelChar()); } },
  { id: 'vflip', e: '🪞', name: 'Lật khung nhìn', desc: 'Lật ngang cách nhìn để soát lỗi hình (méo, lệch); bài vẽ không đổi.', kw: 'lat khung nhin flip mirror soat loi guong', run: () => flipView(), at: '#flipBtn' },
  { id: 'refs', e: '📌', name: 'Ảnh tham khảo', desc: 'Thẻ nhỏ trên khung vẽ chứa 1–4 ảnh để nhìn theo khi vẽ, kéo và phóng được, không vào video.', kw: 'anh tham khao reference board nhin theo mau', run: () => rbToggle(true), at: '#rbCard' },
  { id: 'pfx', e: '🖌', name: 'Khoanh để tô · Miết màu · Làm mờ', desc: 'Loại bút mới: vẽ 1 vòng để tô kín vào lớp Màu, miết màu như ngón tay, làm mờ viền.', kw: 'khoanh to lasso fill miet mau smudge lam mo blur nhoe but', run: () => { setTool('brush'); brushPop(); }, at: '#brushBtn' },
  { id: 'camfollow', e: '🎯', name: 'Camera bám nhân vật', desc: 'Camera tự chạy theo nhân vật hoặc đầu nhân vật, có vùng chết để không rung, mỗi frame thành camera key sửa tay được.', kw: 'camera bam theo nhan vat follow track tu dong chay theo dau', run: () => cfDialog() },
  { id: 'brush', e: '✏️', name: 'Bút vẽ', desc: 'Vẽ nét lên frame, có lực nhấn bút.', kw: 'but ve net pen brush', ...fdTool('brush') },
  { id: 'eraser', e: '🧽', name: 'Tẩy', desc: 'Xoá nét vẽ, có cỡ tẩy riêng.', kw: 'tay xoa eraser', ...fdTool('eraser') },
  { id: 'fill', e: '🪣', name: 'Đổ màu', desc: 'Chạm vào vùng kín để tô màu.', kw: 'do mau to mau fill bucket', ...fdTool('fill') },
  { id: 'ld3', e: '🧊', name: 'Tay ra trước (góc chính diện / nghiêng)', desc: 'Kéo bàn tay lại gần vai: tay chĩa về phía mình, ngắn lại và to lên theo phối cảnh. Thuộc tính → 🧊 Góc nhìn.', kw: 'tay ra truoc ra sau phoi canh chinh dien nghieng 90 3d to len xuong goc nhin depth', run: () => { setTool('puppet'); ppDrag = 'd3'; ppSyncBar(); }, at: '[data-ppd="d3"]' },
  { id: 'shape', e: '⬛', name: 'Vẽ hình', desc: 'Đường thẳng, chữ nhật, tròn, sao…', kw: 'hinh chu nhat tron elip sao duong thang shape', ...fdTool('shape') },
  { id: 'vkbool', e: '◐', name: 'Trừ / giao hình (giữ lỗ)', desc: 'Khoét hình dưới bằng hình trên, hoặc giữ phần chung. Sửa nét → Cả nét → chọn 2 hình → ◐ Trừ.', kw: 'tru giao hinh khoet lo subtract intersect boolean pathfinder cat hinh', run: () => { setLayer('vec'); setTool('vedit'); S.vdm = 'move'; updVecBar(); }, at: '#vkBool' },
  { id: 'bezpen', e: '✒', name: 'Bút Bézier (tay cầm)', desc: 'Chấm điểm, kéo ra tay cầm để uốn cong như Pen tool. Công cụ Hình → ✒ Bút Bézier.', kw: 'but bezier pen tool tay cam duong cong diem neo handle path', run: () => { shSetKind('pen'); setTool('shape'); }, at: '#shKindBtn' },
  { id: 'pick', e: '💧', name: 'Hút màu', desc: 'Lấy màu từ chỗ chạm trên khung vẽ.', kw: 'hut mau do mau eyedropper', ...fdTool('pick') },
  { id: 'lasso', e: '➰', name: 'Chọn vùng', desc: 'Khoanh 1 phần hình để dời, xoay, phóng to.', kw: 'chon vung khoanh lasso cat dan', ...fdTool('lasso') },
  { id: 'warp', e: '🫳', name: 'Kéo uốn', desc: 'Khoanh rồi kéo để uốn cong hình.', kw: 'keo uon warp bop meo', run: () => { setTool('lasso'); S.selMode = 'warp'; syncLassoBar(); }, at: '#lassobar' },
  { id: 'vedit', e: '〰', name: 'Sửa nét', desc: 'Kéo chấm để sửa nét vector đã vẽ.', kw: 'sua net vector cham diem', ...fdTool('vedit') },
  { id: 'puppet', e: '🧍', name: 'Ghép nhân vật', desc: 'Chọn, kéo tay chân, tạo dáng nhân vật.', kw: 'ghep nhan vat puppet tao dang xuong khop', ...fdTool('puppet') },
  { id: 'import', e: '🖼', name: 'Nhập ảnh / tách nền', desc: 'Đưa ảnh vào: tách nền, cắt nhân vật, ảnh mờ để đồ.', kw: 'nhap anh tach nen xoa phong cat nhan vat import anh mo do', ...fdClick('#importBtn') },
  { id: 'multilayer', e: '📥', name: 'Nhập nhiều lớp / SVG / PSD', desc: 'Nhiều PNG, 1 ZIP hoặc 1 file PSD (giữ các lớp) thành nhân vật có xương hoặc layer riêng; file SVG thành nét ở lớp Nét.', kw: 'nhap nhieu lop layer png zip svg psd photoshop procreate illustrator figma krita vector', run: () => mlPick(), at: '#importBtn' },
  { id: 'walk', need: 1, e: '🚶', name: 'Cho nhân vật đi bộ / chạy', desc: 'Nhân vật bước đi sang trái, phải hoặc tới chỗ bạn kéo.', kw: 'di bo chay buoc walk run sang ben', ...fdPP('frames', '[data-walk="1"]') },
  { id: 'path', need: 1, e: '〰', name: 'Đường đi', desc: 'Vẽ đường, nhân vật đi theo qua nhiều frame.', kw: 'duong di quy dao path', ...fdPP('frames', '#ppPathBtn') },
  { id: 'alive', need: 1, e: '😌', name: 'Tự sống động', desc: 'Nhân vật tự chớp mắt, thở, đung đưa nhẹ khi phát và xuất video.', kw: 'song dong chop mat tho dung dua blink breathe idle', ...fdPP('frames', '#alBtn') },
  { id: 'perfcap', need: 1, e: '🎬', name: 'Diễn trực tiếp (ghi lại khi phát)', desc: 'Bấm ⏺, phim chạy kèm âm thanh, kéo tay/đầu nhân vật bằng ngón tay, app ghi lại thành keyframe.', kw: 'dien truc tiep ghi lai record take performance capture keo tay', run: () => { setTool('puppet'); pcSync(); }, at: '#pcRecBtn' },
  { id: 'keytime', need: 1, e: '⏱', name: 'Thời gian keyframe (giãn, đảo, lặp, lệch nhịp)', desc: 'Kéo dài/thu ngắn chuyển động, cho chạy ngược, lặp nhiều lần hoặc cho các layer trễ nhau vài frame.', kw: 'gian co dao nguoc lap lech nhip stretch reverse loop offset stagger keyframe thoi gian', run: () => { if (!S.lgOpen) $('#lgBtn').click(); ktDialog(); }, at: '#lgKt' },
  { id: 'charstyles', need: 1, e: '🎨', name: 'Màu nhân vật (Da, Tóc, Áo… đổi 1 lần là cả người đổi)', desc: 'Đặt tên các màu của nhân vật: đổi 1 ô là mọi mảnh, mọi frame đổi theo; lưu phiên bản màu (đội nhà / đội khách).', kw: 'mau nhan vat style styles doi mau da toc ao quan phien ban mau doi nha doi khach palette', ...fdPP('parts', '#csBtn') },
  { id: 'bubbles', e: '💬', name: 'Bong bóng thoại (nói, nghĩ, hét, thì thầm)', desc: 'Chữ kiểu Bóng thoại có 4 dáng, tự to theo chữ, bật ra khi hiện; kéo chấm hồng ở mũi đuôi tới miệng nhân vật để đuôi bám theo.', kw: 'bong bong thoai loi noi nghi het thi tham duoi speech bubble balloon dialog', run: () => { setTool('fx'); openTab('fx', 'text'); fxNewStyle = 'bubble'; fxSyncBar(); }, at: '[data-fxs="bubble"]' },
  { id: 'stickers', e: '🏷', name: 'Nhãn dán (❗ ❓ 💢 💦 ✨…)', desc: 'Nhãn dán viền trắng vẽ sẵn trong Kho hình: chấm than, chấm hỏi, gân giận, mồ hôi, lấp lánh, giật mình, im lặng…', kw: 'nhan dan sticker cham than hoi gan gian mo hoi lap lanh giat minh', run: () => { assetDialog('stick'); } },
  { id: 'vecknife', e: '✂', name: 'Dao cắt, nối, gộp hình, bớt điểm (nét vector)', desc: 'Sửa nét: ✂ Cắt = vạch qua nét để tách; 🔗 Nối = kéo đầu nét vào đầu nét kia; ⊕ Gộp hình = 2 hình kín chồng nhau thành 1; 〰 Bớt điểm có thanh kéo xem thử.', kw: 'dao cat net tach noi net gop hinh hop union bot diem giam cham knife join reduce points vector', run: () => { setLayer('vec'); setTool('vedit'); S.vdm = 'knife'; updVecBar(); }, at: '[data-vdm="knife"]' },
  { id: 'strokewidth', e: '🖌', name: 'Nét có độ dày thay đổi + Bút của tôi', desc: 'Bảng bút: 6 kiểu đầu nét (Nhọn 2 đầu, Nhọn cuối, Phồng giữa, Mực tàu, Bút dạ vát). Sửa nét → 📏 Độ dày: kéo 1 chỗ trên nét ra/vào để dày/mảnh. 💾 Lưu bút hay dùng.', kw: 'do day net nhon dau net thon vuot but cua toi luu but width tool profile taper brush preset', run: () => { setTool('brush'); brushPop(); }, at: '#brushBtn' },
  { id: 'crowd', need: 1, e: '🏟', name: 'Đám đông (nhân bản nhân vật thành khán giả)', desc: 'Chọn 1 nhân vật đã có chuyển động, kéo 1 vùng: app xếp nhiều hàng người giống nó, lệch nhịp, khác cỡ, khác màu áo.', kw: 'dam dong khan gia co vu nhan ban crowd audience fans stadium', run: () => { setTool('puppet'); cwBegin(); }, at: '#cwBtn' },
  { id: 'physics', need: 1, e: '⚙', name: 'Thả rơi (vật lý: rơi, nảy, lăn)', desc: 'Chọn 1 hình, kéo mũi tên để ném, chọn Bóng nảy / Nặng / Nhẹ như lá, app tạo sẵn các frame rơi và nảy.', kw: 'tha roi vat ly nay lan bong nem trong luc physics drop bounce gravity', run: () => { setTool('puppet'); phBegin(); }, at: '#phBtn' },
  { id: 'gest', need: 1, e: '👋', name: 'Cử chỉ', desc: 'Vẫy tay, chỉ tay, quỳ gối… cho nhân vật đang chọn.', kw: 'cu chi vay tay quy goi gesture', ...fdPP('frames', '#ppGests') },
  { id: 'pose', e: '🤸', name: 'Tạo dáng', desc: 'Kéo tay chân, keyframe, lật nhân vật.', kw: 'tao dang tu the keyframe lat', ...fdPP('pose') },
  { id: 'parts', e: '🧩', name: 'Mảnh & hình của nhân vật', desc: 'Đổi hình mảnh, kho nhân vật, cắt từng bộ phận.', kw: 'manh hinh bo phan kho nhan vat cat', ...fdPP('parts') },
  { id: 'text', e: '🔤', name: 'Chữ', desc: 'Thêm chữ, phụ đề, chữ động.', kw: 'chu text phu de tieu de chu dong', ...fdFX('text', '#fxAddTxt') },
  { id: 'motionlib', e: '🎬', name: 'Thư viện chuyển động (võ thuật, kiếm, khinh công…)', desc: 'Một hộp cho mọi chuyển động có sẵn: cơ bản, hội thoại, hài, võ thuật (đấm, đá, đỡ, né, té), kiếm (rút, chém, đâm), khinh công (nhảy, đáp, bay lướt), cảm xúc + của tôi + của nhân vật.', kw: 'thu vien chuyen dong vo thuat vo hiep kiem khinh cong dam da do ne chem dam nhay dap te run motion library martial sword', run: () => { setTool('puppet'); mxDialog(); }, at: '#mxBtn' },
  { id: 'rigcheck', e: '🩺', name: 'Kiểm tra bộ xương', desc: 'Báo khớp nằm ngoài hình, gắn sai cha con, thiếu mảnh, trùng vai trò, đổi nhầm trái/phải; chỉ đúng mảnh, mở 🔧 Sửa khớp, thử xoay từng khớp. Không tự sửa.', kw: 'kiem tra xuong bo xuong khop sai cha con thieu manh trai phai rig check validate skeleton joint', run: () => { setTool('puppet'); rkDialog(); }, at: '#rkBtn' },
  { id: 'jointgap', e: '🧪', name: 'Thử 4 dáng khó (hở khớp)', desc: 'Đặt nhân vật ở dáng gập tay, ngồi xổm, đá cao, giơ tay qua đầu; chỉ khớp nào hở hoặc lộ giấy trắng và mảnh nào cần vẽ thêm. ◯ Bo tròn khớp hoặc ✎ Vẽ ở dáng đó.', kw: 'thu dang kho ho khop lo manh che khop tay ao tach gap tay ngoi xom da cao gio tay joint gap', run: () => { setTool('puppet'); cgDialog(); }, at: '#cgBtn' },
  { id: 'balance', e: '⚖', name: 'Trọng tâm và cân bằng', desc: 'Đứng 1 chân (đá) thì hông dồn sang chân trụ, tiếp đất thì gập gối, dừng lại thì người còn đà nghiêng tới, mất cân bằng thì bước chân đỡ. Chân trụ không trượt, chỉnh mức cường điệu.', kw: 'trong tam can bang chan tru da tiep dat gap goi quan tinh dung lai mat thang bang cuong dieu balance weight center of mass', run: () => { setTool('puppet'); bnDialog(); }, at: '#bnBtn' },
  { id: 'smartib', need: 1, e: '🪄', name: 'Nội suy thông minh (lấy đà, vượt đà, lệch nhịp)', desc: 'Giữa 2 keyframe: thu tay lấy đà rồi mới đánh, vượt quá rồi về, thân đi trước tay đi sau; các hình giữa sửa tay được.', kw: 'noi suy thong minh lay da vuot da lech nhip tween anticipation overshoot overlap follow through hinh giua ease', run: () => { setTool('puppet'); niDialog(); }, at: '#lgNi' },
  { id: 'chain', e: '🔗', name: 'Chuỗi động tác', desc: 'Ghép nhiều động tác (thế thủ, bật nhảy, phi cước, đáp đất, rút kiếm, chém, thu thế…) thành 1 chuỗi liền: động tác sau bắt đầu từ dáng cuối động tác trước, chỉnh thời gian chuyển tiếp, giữ chân trụ, thay 1 động tác giữa chuỗi.', kw: 'chuoi dong tac ghep noi chuyen tiep combo lien hoan thu the bat nhay phi cuoc dap dat rut kiem chem thu the chan tru thay dong tac', run: () => { setTool('puppet'); cnDialog(); }, at: '#cnBtn' },
  { id: 'mpath', e: '〰', name: 'Quỹ đạo chuyển động', desc: 'Hiện đường đi của bàn tay, bàn chân, đầu, vũ khí qua các frame; chấm = mỗi frame (to = keyframe), màu = nhanh/chậm. Kéo chấm để sửa dáng frame đó. Không có trong video.', kw: 'quy dao duong di chuyen dong motion path onion tay chan dau vu khi kiem gay toc do nhanh cham keo cham sua dang', run: () => qdToggle(true), at: '#qdBtn' },
  { id: 'stancepick', e: '🥋', name: 'Bảng chọn thế', desc: 'Chọn thế thủ, công, né, bay, tiếp đất bằng ảnh nhỏ của chính nhân vật; chọn vai, xem thử theo hướng hiện tại, ghim thế hay dùng, áp cho 1 frame hoặc sửa mẫu dùng chung.', kw: 'bang chon the tu the vo thuat thu cong ne bay tiep dat ghim mau dung chung vai xanh vai do stance pose', run: () => { setTool('puppet'); bthDialog(ppSel); }, at: '#bthBtn' },
  { id: 'stancegap', e: '⏱', name: 'Khoảng chuyển giữa hai thế', desc: 'Bóng mờ hình trước và hình sau, chạy lặp 1× / 0,5× / 0,25×, khoá riêng mốc lấy đà, chạm, thu thế, đổi thời gian lấy đà mà lúc chạm giữ nguyên.', kw: 'khoang chuyen hai the lay da cham thu the khoa moc bong mo chay cham lap transition anticipation contact recovery lock ghost', run: () => { setTool('puppet'); ntDialog(ppSel); }, at: '#ntBtn' },
  { id: 'poselib', e: '🧘', name: 'Thư viện tư thế', desc: '15 tư thế có sẵn (đứng tấn, thủ thế, rút kiếm, cầm gậy, thiền, cúi chào, quỳ, ngã, nằm, nhảy, lơ lửng, tiếp đất…) + lưu tư thế của tôi; xem trước trên nhân vật, áp cả người / thân trên / thân dưới, lật, giữ khớp.', kw: 'thu vien tu the dang pose dung tan thu the rut kiem cam gay thien cui chao quy nga nam nhay lo lung tiep dat luu tu the lat than tren than duoi', run: () => { setTool('puppet'); pbDialog(); }, at: '#pbBtn' },
  { id: 'k1test', e: '🥋', name: 'Bài kiểm tra K1: đánh nhau nền trắng', desc: 'Dựng cảnh 10 giây hai người đánh nhau trên nền trắng rồi đo: khớp, gối, chân trượt, xuyên người, nhảy chỗ, đọc được đòn.', kw: 'kiem tra k1 danh nhau nen trang bai test do tieu chi fight test', run: () => k1Dialog() },
  { id: 'k2test', e: '🥢', name: 'Bài kiểm tra K2: gậy đấu kiếm', desc: 'Dựng cảnh 15 giây đấu gậy với kiếm: rút vũ khí, quét, chặn, né, phản công, thu thế; đo điểm nắm, quỹ đạo vũ khí, chỗ hai vũ khí chạm nhau.', kw: 'kiem tra k2 gay kiem vu khi dau binh khi bai test diem nam quy dao weapon test', run: () => k2Dialog() },
  { id: 'k3test', e: '🎬', name: 'Bài kiểm tra K3: phim 30 giây', desc: 'Dựng phim võ hiệp 30 giây (3 cảnh): biểu cảm, lời thoại, đánh nhau có vũ khí, camera, âm thanh, rừng trúc, hiệu ứng võ công; tự đo từng phần.', kw: 'kiem tra k3 phim hoan chinh 30 giay bai test thoai bieu cam camera am thanh boi canh vo cong film test', run: () => k3Dialog() },
  { id: 'msample', e: '🤺', name: 'Bài thử kiếm và chưởng', desc: 'Dựng đoạn mẫu 95 hình của Codex: người cầm kiếm bên trái, người ra chưởng bên phải; đo góc, bàn chân, khoảng cách.', kw: 'bai thu kiem chuong codex chi tiet mau chuyen dong thanh van mac sword palm sample test', run: () => mspDialog() },
  { id: 'grab', e: '🤝', name: 'Nắm / túm / kéo (cận chiến)', desc: 'Tay người A dính vào cổ tay, cổ áo, thân hoặc vũ khí của người B tới lúc buông; kéo B đi theo hoặc tay A bám theo B.', kw: 'nam tum keo giang co can chien vat grab hold drag grapple', run: () => { setTool('puppet'); grDialog(); } },
  { id: 'rsjoint', e: '🦴', name: 'Vẽ khớp khi đang gập (Xưởng ghép xương)', desc: 'Trong ✎ Vẽ của xưởng: chạm chấm ở khớp, kéo nút ⟳ để gập thử rồi vẽ bù chỗ hở; hiện các mảnh khác rõ, mờ hoặc ẩn.', kw: 've khop xoay khop gap thu cho ho manh khac mo ro an xuong ghep xuong joint paint', run: () => rsOpen().then(() => rsMode('paint')) },
  { id: 'faceto', e: '👀', name: 'Đối mặt (2 nhân vật nhìn nhau)', desc: 'Hai vai luôn quay về phía nhau theo chỗ đứng, chỉ đầu hoặc cả người, đầu nghiêng theo người kia.', kw: 'doi mat nhin nhau quay mat huong lat dau face each other look at', run: () => { setTool('puppet'); faDialog(); }, at: '#faBtn' },
  { id: 'qinggong', e: '🕊', name: 'Khinh công + rút gậy', desc: 'Chọn chỗ đáp hoặc kiểu bay (thẳng lên, nhảy lùi, lướt, lao tới, lộn người, lộn hai vòng, tung cước, lao bổ xuống, lơ lửng, bị đánh bay, đáp rồi trượt) có bóng + bụi + camera theo; đeo gậy sau lưng, rút ra tay, đổi tay, cất lại.', kw: 'khinh cong lon nguoi lon hai vong lao bo xuong lo lung ngu khong hover dive tung cuoc nhay lui luot ngang lao toi bi danh bay truot nhay bay dap bat nhay gay kiem dao cu rut doi tay cat deo lung jump leap staff draw stow', run: () => { setTool('puppet'); kcDialog(); }, at: '#kcBtn' },
  { id: 'jctl', e: '🎛', name: 'Điều khiển khớp bằng lệnh', desc: 'Gõ lệnh như "nâng tay phải 15", "hạ hông 20", "khoá chân trái", "sớm 3"; AI bên ngoài viết lệnh rồi dán vào, xem trước, hoàn tác được.', kw: 'dieu khien khop lenh ai nang tay ha hong khoa chan voi toi som muon nghieng luc giu tu the chinh xac joint control command', run: () => { setTool('puppet'); jcDialog(); } },
  { id: 'ckview', e: '👁', name: 'Lớp xem kiểm tra', desc: 'Hiện trên khung vẽ: chỗ và frame tiếp đất, vệt cổ tay, vệt mũi vũ khí, frame có chân trượt hoặc khớp rời. Không có trong video xuất.', kw: 'lop xem kiem tra tiep dat vet co tay mui kiem vu khi khung loi truot chan khop roi truoc khi xuat overlay debug', run: () => ckSet(true), at: '#ckBar' },
  { id: 'mcheck', e: '🔎', name: 'Kiểm tra chuyển động', desc: 'Tìm khớp quá giới hạn, gối / khuỷu gập ngược, chân trượt, đòn chưa chạm, vũ khí rời tay, nhân vật ra khỏi khung camera; Tới chỗ lỗi, sửa 1 hoặc sửa tất cả rồi so trước / sau.', kw: 'kiem tra chuyen dong loi khop gioi han gap nguoc truot chan don cham vu khi roi tay camera ra khoi khung sua tat ca motion check', run: () => { setTool('puppet'); mcDialog(); } },
  { id: 'gwar', e: '⚔', name: 'Đánh nhiều người', desc: '1 người đấu 2 hoặc 3: xếp lượt từng cặp, người đang chờ thủ thế, lắc lư, bước chân giữ khoảng cách.', kw: 'danh nhieu nguoi 1 dau 2 1 dau 3 hon chien quan au group fight multi', run: () => { setTool('puppet'); gwDialog(); } },
  { id: 'paintbg', e: '🖼', name: 'Nền tranh nhiều lớp', desc: 'Nhập trời, núi, rừng xa, đất, thân trúc có va chạm và tiền cảnh thành các lớp riêng; chỉnh độ sâu, sương, màu. Chỉ có 1 ảnh thì dùng làm nền phẳng.', kw: 'nen tranh nhieu lop troi nui rung dat truc tien canh do sau suong mau parallax nen phang', run: () => { setTool('puppet'); bpDialog(); } },
  { id: 'chieu', e: '📜', name: 'Thư viện chiêu (mẫu chiêu dùng lại)', desc: 'Đấm – đỡ, đá – né, quét gậy, chém kiếm, chưởng, bật né, vận khí: dùng cho 2 vai bất kỳ, đổi bên, tốc độ, lực, tiếng, tàn ảnh; sửa riêng từng lần dùng. 🛠 Xưởng: tạo, sửa, nhân bản, xoá mẫu; tích lực, phát lực, tầm đánh, màu, camera; xuất / nhập; danh sách cho AI.', kw: 'xuong chieu tao chieu tich luc phat luc tam danh camera xuat nhap thu vien chieu mau chieu vo dam do da ne quet gay chem kiem chuong bat ne van khi tan anh move library template', run: () => { setTool('puppet'); cqDialog(); }, at: '#cqBtn' },
  { id: 'emit', e: '🍂', name: 'Hạt từ hình (lá, bụi)', desc: 'Một hình PNG hoặc mảnh đang chọn sinh ra nhiều hạt trên 1 layer: lá rơi, bụi ở chân khi đáp; số lượng, cỡ, tốc độ, xoay, gió, độ rõ, lớp gần/xa, chưởng cuốn lá; lưu mẫu dùng lại.', kw: 'hat la roi bui leaf dust particle png manh gio chuong cuon mau', run: () => { setTool('puppet'); emDialog(); } },
  { id: 'blades', e: '🗡', name: 'Kiếm và va chạm', desc: 'Đặt mốc chuôi + mũi, tìm chỗ hai lưỡi chạm nhau (đỡ, trúng, hụt, khác lớp sâu), tia lửa + tiếng kim loại ở chỗ chạm thật, báo kiếm xuyên đầu / thân. Đặt tiếng gió cho cú hụt và tiếng đế giày cho mỗi lần đặt chân.', kw: 'tieng hut gio dat chan buoc chan de giay su kien footstep kiem gay va cham do trung hut tia lua tieng kim loai chuoi mui xuyen dau than sword blade contact clash spark hilt tip', run: () => menuRun('blades') },
  { id: 'beatpair', e: '🥢', name: 'Ghép hai vai theo nhịp', desc: 'Hai hàng song song với nhãn tấn công, đỡ, né, hụt, phản công. Chọn một cặp để tua thẳng tới, đổi phản ứng của người kia mà giữ nguyên người đánh, kéo cả cặp thì tiếng và tia lửa đi cùng. Tự chọn phản ứng: bật ngược, rụt đầu, giữ yên… dù hai hình chưa chạm.', kw: 'ghep hai vai theo nhip cap moc phan ung do ne hut phan cong tan cong doi phan ung keo cap tieng tia lua beat pair reaction tu chon phan ung bat nguoc loang choang giat minh rut dau giu yen huong vang hoi the rung bui la roi tat tieng thep', run: () => { setTool('puppet'); gnDialog(); } },
  { id: 'wtrail', e: '⚔', name: 'Vệt gậy / kiếm', desc: 'Chọn 2 đầu vũ khí để có vệt sáng khi vung: màu, độ dài, độ rõ, tắt. Không kéo vệt qua cảnh khác hay lúc đổi tay.', kw: 'vet gay kiem vu khi quet chem sang trail swing weapon sword staff', run: () => { setTool('puppet'); wtDialog(); } },
  { id: 'secmo', e: '🎐', name: 'Chuyển động phụ (tóc, râu, tà áo, dây, hồ lô)', desc: 'Mảnh riêng lắc theo khi nhân vật chạy rồi dừng: độ trễ, quán tính, giới hạn xoay từng mảnh; tắt là trả đúng dáng gốc.', kw: 'chuyen dong phu lac theo toc rau ta ao day ho lo tre quan tinh gioi han follow through secondary hair cloth', run: () => { setTool('puppet'); folDialog(); } },
  { id: 'rolelines', e: '🎭', name: 'Thoại theo vai (nhép đúng miệng người nói)', desc: 'Gán mỗi đoạn giọng cho 1 nhân vật: chỉ miệng người nói động, câu chồng nhau thì 2 miệng riêng, hết câu về ngậm.', kw: 'thoai theo vai nhep mieng nguoi noi giong nhan vat long tieng role dialogue lip sync', run: () => rlDialog(), at: '#rlBtn' },
  { id: 'sndkit', e: '🔊', name: 'Kho tiếng (bộ tiếng đánh nhau)', desc: 'Âm nền, gió, áo, vũ khí, tụ khí, phóng, đỡ, trúng, vỡ, tiếp đất: nhập tệp, nghe thử, chỉnh âm lượng, hướng, thời điểm, tắt từng nhóm, lưu bộ. Tiếng, rung, tia lửa đi theo điểm chạm.', kw: 'kho tieng bo tieng am thanh danh nhau va cham do trung vo gio am nen tiep dat sound kit foley', run: () => kxDialog(), at: '#kxBtn' },
  { id: 'fight', e: '🥋', name: 'Biên đạo chiến đấu (2 nhân vật đánh nhau)', desc: 'Chuỗi lượt đánh cho 2 nhân vật: đấm, đá, chém, đâm, phi cước → đỡ, né, trúng đòn, té ngửa. Tự quay mặt vào nhau, đòn tới đúng lúc, rung + tiếng lúc trúng.', kw: 'bien dao chien dau danh nhau vo thuat doi khang do ne phan don fight choreography combat duel', run: () => { setTool('puppet'); fcDialog(); }, at: '#fcBtn' },
  { id: 'dialog', e: '🎭', name: 'Diễn theo lời thoại (nhép miệng tiếng Việt, biểu cảm theo câu)', desc: 'Từ 💬 Phụ đề theo giọng: miệng há theo vần tiếng Việt (a, o, i, m/b/p ngậm), mặt tự vui / buồn / tức / ngạc nhiên theo từng câu.', kw: 'thoai dien xuat nhep mieng tieng viet lip sync van am bieu cam theo cau cam xuc vui buon tuc ngac nhien loi thoai', run: () => dlDialog(), at: '#dlBtn' },
  { id: 'srt', e: '📄', name: 'Xuất phụ đề SRT', desc: 'File .srt từ 💬 Phụ đề theo giọng (hoặc chữ trên phim) để tải lên YouTube / TikTok.', kw: 'xuat phu de srt subtitle caption youtube file chu', run: () => dlSrtExport() },
  { id: 'prop', e: '🗡', name: 'Đạo cụ + bối cảnh (kiếm, quạt, chén trà… cầm trong tay)', desc: 'Kho → Hình → 🗡 Đạo cụ: thả lên nhân vật là cầm trong tay; Thuộc tính của layer → 🤲 Cầm bằng / ⬇ Thả rơi.', kw: 'dao cu prop kiem dao gay quat chen tra binh ruou den long cuon giay ban ghe da tre bang go cam tay tha roi boi canh', run: () => prOpenLib() },
  { id: 'assets', e: '📦', name: 'Tài nguyên dự án (layer, nền, âm thanh, dọn thứ không dùng, sao lưu)', desc: 'Xem dự án đang chứa gì, mỗi thứ dùng ở bao nhiêu frame; dọn nền / layer không dùng (hoàn tác được); sao lưu ngay.', kw: 'tai nguyen asset quan ly du an don dep khong dung nen layer am thanh sao luu backup kiem tra truoc khi xuat', run: () => asDialog() },
  { id: 'vohoc', e: '📜', name: 'Hồ sơ võ học (môn phái, võ đã học, hồi truyện, vũ khí, địa hình)', desc: 'Ghi riêng từng thông tin cho nhân vật và cảnh. Tiểu Bạch phát kình ở Hồi I thì báo trước khi xuất.', kw: 'ho so vo hoc mon phai chieu thuc hoi truyen vu khi dia hinh tieu bach phat kinh noi luc canh bao', run: () => vhDialog(ppSelChar()) },
  { id: 'struct', e: '🗂', name: 'Cấu trúc phim (Phim → Tập → Hồi → Cảnh → Shot)', desc: 'Chia phim dài thành hồi, cảnh, shot; đặt tên phim + số tập; tự chia shot ở chỗ camera cắt; chạm để tới đó.', kw: 'cau truc phim hoi canh shot tap series episode act outline mucluc chia phim dai', run: () => stDialog() },
  { id: 'projsize', e: '📐', name: 'Dự án mới với cỡ khác (4:5, 1:1, 21:9, tự gõ)', desc: '📁 Dự án → 📐 Cỡ khác…: chọn tỉ lệ mẫu hoặc gõ rộng × cao.', kw: 'co khung kich thuoc ti le du an moi vuong 1:1 4:5 21:9 instagram custom size resolution', run: () => pszDialog() },
  { id: 'cam', e: '🎥', name: 'Camera', desc: 'Zoom, lia máy, cận cảnh.', kw: 'camera zoom lia can canh may quay', ...fdFX('cam') },
  { id: 'camroll', e: '↻', name: 'Nghiêng / xoay camera (góc máy nghiêng)', desc: 'Bảng → Thuộc tính → Frame → 🎥 Nghiêng: kéo số độ, có ◆ key như zoom; giữa 2 key camera xoay dần. Tự phóng to một chút để không lộ góc trống.', kw: 'nghieng xoay camera goc may nghieng dutch angle roll tilt quay khung hinh', run: () => sdOpen('props'), at: '#lyrPanel' },
  { id: 'align', need: 1, e: '📐', name: 'Căn thẳng / chia đều layer', desc: 'Đưa layer sát mép hoặc vào giữa khung, chia đều nhiều layer. Thuộc tính → Layer → 📐 Căn.', kw: 'can thang chia deu align distribute giua mep layer', run: () => sdOpen('props'), at: '#lyrPanel' },
  { id: 'lfolder', need: 1, e: '📁', name: 'Thư mục layer + chỉ mình tôi', desc: 'Gom layer vào thư mục, ẩn/hiện cả nhóm; 🔦 chỉ hiện 1 layer hay 1 thư mục trên khung sửa.', kw: 'thu muc layer folder nhom solo chi minh toi an hien ca nhom', run: () => sdOpen('layer'), at: '#lyrFd' },
  { id: 'blend', need: 1, e: '🔀', name: 'Kiểu hoà trộn layer', desc: 'Layer nhân với nền, sáng lên, phủ… như Blend mode. Thuộc tính → Layer → 🔀 Hoà trộn.', kw: 'hoa tron blend mode nhan multiply screen overlay layer', run: () => sdOpen('props'), at: '#lyrPanel' },
  { id: 'stage', need: 1, e: '🏟', name: 'Sân khấu: nhân vật đứng trên sàn', desc: 'Đặt đường chân trời + đường chuẩn trên sàn. Nhân vật xa thì nhỏ lại, bàn chân dính sàn khi camera lia.', kw: 'san khau 2.5d chan troi san phoi canh dung tren san perspective stage', run: () => stgDialog(), at: '#stgPrev' },
  { id: 'zdepth', need: 1, e: '👀', name: 'Độ sâu layer (gần / xa)', desc: 'Camera lia/zoom thì layer gần chạy nhanh, layer xa chạy chậm. Kéo layer theo độ sâu.', kw: 'do sau gan xa parallax z depth camera lop', run: () => zdDialog(), at: '#zdPrev' },
  { id: 'music', e: '🎵', name: 'Nhạc nền', desc: 'Thêm nhạc cho phim.', kw: 'nhac am thanh music bai hat', ...fdFX('audio', '#fxMusicPick') },
  { id: 'voice', e: '🎤', name: 'Lồng tiếng / giọng nói', desc: 'Thêm câu thoại, nhân vật nhép miệng theo.', kw: 'long tieng giong noi thoai nhep mieng voice', ...fdFX('audio', '#fxVoicePick') },
  { id: 'rec', e: '🎙', name: 'Thu giọng bằng micro', desc: 'Nói vào micro trong lúc phim phát, thành 1 câu thoại.', kw: 'thu am ghi am micro long tieng record', run: () => recDialog(), at: '#fxVoiceRec' },
  { id: 'pip', e: '📺', name: 'Hình trong hình (video ở góc)', desc: 'Đặt 1 video nằm trên hình vẽ: kéo, phóng, xoay, cắt, đổi tốc độ.', kw: 'video phan ung goc picture in picture pip layer video tren hinh', run: () => atlShow(true), at: '#atlAddPip' },
  { id: 'preflight', e: '✅', name: 'Kiểm tra trước khi xuất', desc: 'Tìm chữ bị nút Shorts che, phim quá dài, âm thanh lệch, frame đầu trống… trước khi xuất.', kw: 'kiem tra loi truoc khi xuat vung an toan chu bi che shorts dai qua im lang', run: () => exportVideoAsk(), at: '#pfBox' },
  { id: 'phone', e: '📱', name: 'Xem như trên điện thoại', desc: 'Phát cả phim trong khung điện thoại có nút Shorts giả đè lên.', kw: 'xem thu dien thoai phone shorts tiktok preview nut gia toan man hinh', run: () => pfPhone() },
  { id: 'loop', e: '🔁', name: 'Vòng lặp hoàn hảo', desc: 'Cuối phim nối mượt vào đầu phim (Shorts tự phát lại): xem chỗ nối, chép dáng + camera đầu vào cuối, dừng đúng nhịp nhạc.', kw: 'vong lap hoan hao noi vong loop seamless dau cuoi khop tu phat lai nhip nhac', run: () => lpDialog() },
  { id: 'brand', e: '🏷', name: 'Kênh của tôi (bộ nhận diện)', desc: 'Tên kênh, 3 màu, kiểu chữ tiêu đề, logo, 1 Mở đầu + 1 Kết thúc dùng lại cho mọi video; tự thêm khi tạo dự án mới.', kw: 'kenh cua toi bo nhan dien thuong hieu brand intro outro mo dau ket thuc logo mau chu tieu de', run: () => brDialog() },
  { id: 'sfxsug', e: '🔊', name: 'Gợi ý tiếng động', desc: 'App xem phim và gợi ý tiếng bước chân, sút/nảy bóng, chuyển cảnh, chữ bật ra, camera rung; chạm để nghe, nhận tất cả.', kw: 'goi y tieng dong tu them am thanh buoc chan bong chuyen canh sfx foley', run: () => sgRun(), at: '#atlSuggest' },
  { id: 'ufont', e: '⭐', name: 'Font chữ của riêng mình', desc: 'Thêm file font (.ttf, .otf, .woff2) cho chữ trên phim, có đủ dấu tiếng Việt; font lưu trên máy, đi kèm file ZIP.', kw: 'font phong chu kieu chu them font ttf otf woff rieng', ...fdFX('text', '#ufAdd') },
  { id: 'xscenes', e: '🎬', name: 'Xuất từng cảnh (làm tiếp khi bị ngắt)', desc: 'Xuất mỗi cảnh thành 1 file MP4; bị ngắt thì mở lại để xuất tiếp từ cảnh còn thiếu. Chọn 24/25/30/60 khung/giây và Gốc/2K/4K trong hộp Xuất video.', kw: 'xuat hang loat tung canh batch resume lam tiep fps 60 4k 2k do phan giai', run: () => vqScenes() },
  { id: 'director', e: '🎬', name: 'Đạo diễn: cỡ cảnh + bố cục tự động', desc: 'App đặt camera cho cả cảnh: mở màn (toàn → cận), hé lộ, đẩy vào mặt, đối đáp 2 người, bố cục một phần ba.', kw: 'dao dien director co canh bo cuc mot phan ba rule of thirds doi dap shot reverse camera tu dong', run: () => drDialog(), at: '#drBtn' },
  { id: 'gagsnd', e: '🤡', name: 'Âm thanh hài', desc: 'Ba dum tss, kèn buồn wah wah, còi bóp, chạy vèo, rón rén, chiêng, dế kêu, rơi vút, đĩa xước, khán giả cười.', kw: 'am thanh hai tieng hai ba dum tss rimshot ken buon coi bop de keu khan gia cuoi sfx comedy', run: () => gsDialog() },
  { id: 'gagface', e: '😜', name: 'Biểu cảm hài trên đầu nhân vật', desc: 'Dấu hiệu kiểu truyện tranh đi theo đầu: sốc, tức (gân giận), ngượng (má hồng), mê (tim), khóc, choáng, nảy ý… kèm tiếng.', kw: 'bieu cam hai gan gian mo hoi ma hong tim khoc choang y tuong truyen tranh manga reaction', run: () => gfDialog(), at: '#gfBtn' },
  { id: 'gagdf', e: '🤪', name: 'Biến dạng hài (co giãn hoạt hình)', desc: 'Nhân vật bẹp dí, vươn dài, đầu phình, teo nhỏ, run bần bật, chảy xệ rồi trở lại; có giới hạn để không vỡ hình.', kw: 'bien dang hai squash stretch bep di dau phinh teo nho run chay xe co gian', run: () => dfDialog(), at: '#dfBtn' },
  { id: 'tlapse', e: '⏩', name: 'Video quá trình vẽ (time-lapse)', desc: 'Bật ghi lại quá trình vẽ, app chụp ảnh nhỏ sau mỗi vài nét; xuất video 15 / 30 / 60 giây kiểu "xem tôi vẽ".', kw: 'time lapse timelapse qua trinh ve xem toi ve speed paint ghi lai', run: () => tlDialog() },
  { id: 'desktop', e: '🖱', name: 'Dùng chuột và bàn phím (máy tính)', desc: 'Chuột phải = menu lệnh cho frame, layer, nét, đoạn âm thanh. Kéo file thả vào cửa sổ. Space + kéo = dời khung nhìn, con lăn = phóng to.', kw: 'may tinh chuot phai menu ngu canh keo tha file space keo doi khung con lan laptop', run: () => scDialog() },
  { id: 'studio', e: '🎬', name: 'Studio · Loạt phim', desc: 'Quản lý phần, tập, cảnh, bảng thoại và xuất từng cảnh.', kw: 'series san xuat tien do tap phim kich ban dien xuat hai', run: () => studioDialog() },
  { id: 'script', e: '🤖', name: 'Từ kịch bản ra bảng phân cảnh', desc: 'Dán kịch bản, chia thành cảnh (bằng tay hoặc AI), sửa từng thẻ rồi tạo frame: mỗi cảnh có tên, số giây, chữ và ghi chú.', kw: 'kich ban phan canh storyboard script ai chia canh loi thoai', run: () => ksDialog('new') },
  { id: 'infog', e: '📊', name: 'Đồ hoạ thông tin (tỉ số, đồng hồ, đếm ngược…)', desc: 'Bảng tỉ số, đồng hồ trận đấu, đếm ngược, thanh tiến độ, bộ đếm số, nhãn Top N. Chạm vào để sửa, đổi tỉ số từ 1 frame.', kw: 'do hoa thong tin bang ti so dong ho dem nguoc thanh tien do bo dem so top n scoreboard', ...fdFX('text', '#igRow') },
  { id: 'mystyle', e: '💾', name: 'Kiểu của tôi (chữ, camera, hiệu ứng)', desc: 'Lưu thiết lập chữ, camera, hiệu ứng hoặc chuyển cảnh đang dùng thành 1 ô; lần sau chạm là áp lại, dùng chung mọi dự án.', kw: 'kieu cua toi luu kieu preset mau chu camera hieu ung chuyen canh dung lai', ...fdFX('text', '.msRow[data-msg=text]') },
  { id: 'rplall', e: '🔁', name: 'Thay hàng loạt (màu, chữ, font)', desc: 'Đổi 1 màu thành màu khác trên mọi frame (nét, màu, nền, nét vector), tìm và thay chữ, đổi font hoặc cỡ chữ cho cả phim. 1 bước hoàn tác.', kw: 'thay hang loat tim thay doi mau chu font co chu replace all find', run: () => rpDialog() },
  { id: 'slo', e: '🐢', name: 'Quay chậm / tua nhanh 1 đoạn', desc: 'Chọn nhiều frame rồi đổi tốc độ thật trong video: 0,25× · 0,5× · 2× · 4× hoặc chậm ở giữa; nhân vật ghép có thêm frame giữa cho mượt.', kw: 'quay cham tua nhanh toc do slow motion slowmo cham dan speed ramp', run: () => sloDialog(), at: '#sloBtn' },
  { id: 'voicefx', e: '🎤', name: 'Đổi giọng', desc: 'Biến giọng thu thành trẻ con, ông già, sóc chuột, robot hay vang trong hang: 1 người lồng tiếng nhiều nhân vật.', kw: 'doi giong bien giong long tieng tre con ong gia soc chuot robot vang pitch', run: () => vcDialog(), at: '#atlVoiceFx' },
  { id: 'voiceclean', e: '🎙', name: 'Làm sạch giọng nói', desc: 'Cân âm lượng, bớt tiếng ồn nền và cắt khoảng lặng đầu/cuối của đoạn giọng đã thu.', kw: 'lam sach giong on nen tieng on am luong khoang lang cat im lang noise', run: () => vclDialog(), at: '#atlVoiceClean' },
  { id: 'voicen1', e: '🎧', name: 'Giọng N1', desc: 'Giọng đọc phim nhanh hơn 1 chút, tông cao hơn nửa cung, trong và đều để nghe lâu đỡ mệt.', kw: 'giong n1 giong doc phim ke chuyen long tieng ngoc huyen vbee nhanh tong cao trong narration', run: () => vnDialog(), at: '#atlVoiceN1' },
  { id: 'paper', e: '📷', name: 'Chụp hình vẽ trên giấy', desc: 'Chụp tờ giấy bằng camera: kéo 4 góc để nắn thẳng, làm trắng giấy, rồi tách nét + màu hoặc cắt nhân vật.', kw: 'chup anh giay ve tay camera nan thang phoi canh scan quet lam trang giay', run: () => paperPick() },
  { id: 'beatcuts', e: '🥁', name: 'Xếp cảnh theo nhịp nhạc', desc: 'Kéo dài/rút ngắn từng cảnh một chút để mỗi chỗ chuyển cảnh rơi đúng nhịp nhạc.', kw: 'cat canh theo nhip nhac beat chuyen canh dung nhip xep canh', run: () => bcDialog(), at: '#beatCuts' },
  { id: 'range', e: '✂', name: 'Xuất một đoạn', desc: 'Chỉ xuất 1 cảnh, các frame đã chọn, vùng lặp hoặc từ mốc tới mốc (MP4, GIF, PNG).', kw: 'xuat mot doan canh nay frame da chon vung lap tu moc toi moc cat doan export range', run: () => exportVideoAsk(), at: '#xsRow' },
  { id: 'svgout', e: '🔷', name: 'Xuất SVG', desc: 'Nét ở lớp Nét giữ là vector (phóng to không vỡ), mở được trong Illustrator, Figma, Inkscape.', kw: 'xuat svg vector illustrator figma inkscape net', run: () => { S.xfOpt = { ...S.xfOpt, fmt: 'svg' }; exportVideoAsk(); }, at: '#xfRow' },
  { id: 'lottie', e: '🎞', name: 'Xuất Lottie', desc: 'Xuất nét vector thành file .json Lottie chạy được trên web và app.', kw: 'xuat lottie json bodymovin after effects web app vector hoat hinh', run: () => { S.xfOpt = { ...S.xfOpt, fmt: 'lottie' }; exportVideoAsk(); }, at: '#xfRow' },
  { id: 'webma', e: '🫥', name: 'Video trong suốt', desc: 'Xuất video WebM không có nền để đặt lên trên video khác trong CapCut, Premiere.', kw: 'video trong suot alpha webm khong nen phong xanh capcut overlay', run: () => { S.xfOpt = { ...S.xfOpt, fmt: 'webma' }; exportVideoAsk(); }, at: '#xfRow' },
  { id: 'sprite', e: '🧩', name: 'Xuất sprite sheet', desc: 'Mọi frame xếp thành 1 ảnh lưới nền trong suốt + file JSON, dùng cho game.', kw: 'sprite sheet game anh luoi nen trong suot json texturepacker', run: () => exportVideoAsk(), at: '#xfRow' },
  { id: 'ratio', e: '📐', name: 'Xuất nhiều tỉ lệ', desc: 'Cùng 1 dự án xuất ra 9:16, 4:5, 1:1, 16:9 cùng lúc (cắt bớt hoặc nền mờ 2 bên).', kw: 'ti le xuat 16:9 1:1 4:5 vuong ngang youtube instagram hang doi nhieu video aspect ratio', run: () => exportVideoAsk(), at: '#xrRow' },
  { id: 'duck', e: '🔉', name: 'Tự hạ nhạc khi có lời', desc: 'Nhạc nền tự nhỏ lại ở chỗ có giọng nói.', kw: 'ha nhac duck am luong giong noi nho lai', run: () => atlShow(true), at: '#atlDuck' },
  { id: 'fade', e: '〰', name: 'To dần / nhỏ dần', desc: 'Nhạc, giọng to dần lúc vào, nhỏ dần lúc ra.', kw: 'fade to dan nho dan am luong theo thoi gian', run: () => atlShow(true), at: '#atlFade' },
  { id: 'atl', e: '🎚', name: 'Dòng âm thanh', desc: 'Kéo, cắt, nối nhạc và giọng theo thời gian.', kw: 'dong am thanh timeline cat noi nhac', ...fdClick('#atlBtn') },
  { id: 'gag', e: '⚽', name: 'Bóng & combo', desc: 'Đường bay của bóng, combo hài 1 chạm.', kw: 'bong da combo sut gag', ...fdFX('gag') },
  { id: 'trans', e: '🎞', name: 'Chuyển cảnh', desc: 'Mờ dần, lau, đẩy… giữa 2 frame.', kw: 'chuyen canh transition mo dan', ...fdFX('trans') },
  { id: 'look', e: '🌈', name: 'Hiệu ứng', desc: 'Nền chạy, đường tốc độ, màu phim, mưa tuyết…', kw: 'hieu ung fx mau phim mua tuyet toc do', ...fdFX('look') },
  { id: 'layers', e: '🗂', name: 'Layer', desc: 'Danh sách layer: ẩn, khoá, đổi trước sau.', kw: 'layer lop an khoa', run: () => sdOpen('layer'), at: '#lyrPanel' },
  { id: 'lg', e: '🗂', name: 'Dòng layer', desc: 'Keyframe từng layer theo frame, như Animate.', kw: 'dong layer timeline keyframe', ...fdClick('#lgBtn') },
  { id: 'add', e: '➕', name: 'Thêm frame', desc: 'Thêm 1 frame trống sau frame này.', kw: 'them frame moi trong', ...fdClick('#addBtn') },
  { id: 'dup', e: '⧉', name: 'Nhân bản frame', desc: 'Chép frame này ra ngay sau.', kw: 'nhan ban chep frame copy', ...fdClick('#dupBtn') },
  { id: 'msel', e: '☑', name: 'Chọn nhiều frame', desc: 'Xoá, nhân bản, đổi thời lượng nhiều frame.', kw: 'chon nhieu frame xoa nhieu', ...fdClick('#mselBtn') },
  { id: 'pq', e: '⚡', name: 'Chất lượng xem thử', desc: 'Phát nhanh hơn trên máy yếu (½, ¼); video xuất ra vẫn đủ nét. Vạch xanh = frame đã dựng sẵn.', kw: 'chat luong xem thu nhanh giat lag cham preview quality do phan giai', run: () => pqDialog(), at: '#pqBtn' },
  { id: 'me', e: '🖐', name: 'Cá nhân hoá', desc: 'Thuận tay trái (công cụ sang phải), đường cong lực bút, giao diện sáng / tối / theo máy.', kw: 'ca nhan hoa thuan tay trai left hand luc but pressure curve giao dien sang toi light dark theme', run: () => pzDialog() },
  { id: 'hlist', e: '🕘', name: 'Lịch sử thao tác', desc: 'Giữ nút ↶ để xem các bước đã làm, chạm 1 dòng để quay về đúng lúc đó.', kw: 'lich su thao tac history undo hoan tac nhieu buoc quay lai', run: () => hlOpen($('#undoBtn')), at: '#undoBtn' },
  { id: 'xnotes', e: '📝', name: 'Ghi chú frame', desc: 'Ghi chú cho từng frame (không hiện trong video), xem hết ghi chú và chạm để nhảy tới.', kw: 'ghi chu frame note nhac viec danh dau', run: () => xnList() },
  { id: 'aid', e: '📏', name: 'Trợ giúp vẽ', desc: 'Trục đối xứng dời / xoay được, lưới, thước nét hút vào, phối cảnh 1 điểm tụ. Chỉ hiện khi vẽ.', kw: 'tro giup ve doi xung mirror symmetry truc luoi grid thuoc guide ruler phoi canh perspective diem tu vanishing', run: () => { if (S.tool !== 'brush' && S.tool !== 'eraser') setTool('brush'); aidPop(); } },
  { id: 'xsheet', e: '📋', name: 'Bảng thời gian', desc: 'Giữ hình theo 1 / 2 / 3 khung, sửa số khung và ghi chú của từng frame trong 1 bảng.', kw: 'bang thoi gian exposure sheet x-sheet theo 2 on twos giu hinh khung nhip ghi chu', run: () => xpSheet() },
  { id: 'play', e: '▶', name: 'Phát thử', desc: 'Xem phim chạy.', kw: 'phat xem thu play chay', ...fdClick('#playBtn') }
];
let fdMenuCache = null;
function fdFromMenu() {
  if (fdMenuCache) return fdMenuCache;
  fdMenuCache = MENU_GROUPS.flatMap(([g, items]) => items.filter(x => x[0] !== 'find').map(([m, , name, key]) => ({ id: 'm:' + m, e: '☰', name, desc: `Menu → ${g}${key ? ' · phím ' + key : ''}`, kw: g, run: () => menuRun(m) })));
  return fdMenuCache;
}
function fdAll() { const seen = new Set(FEATURES.map(f => libNorm(f.name))); return [...FEATURES, ...fdFromMenu().filter(f => !seen.has(libNorm(f.name)))]; }
function fdSearch(q) {
  const ws = libNorm(q).split(/\s+/).filter(Boolean), all = fdAll();
  if (!ws.length) return all;
  const out = [];
  for (const f of all) {
    const nm = libNorm(f.name), hay = nm + ' ' + libNorm(f.kw) + ' ' + libNorm(f.desc);
    if (!ws.every(w => hay.includes(w))) continue;
    let sc = 0;   // trùng cả từ trong tên đứng trước trùng đầu từ: gõ “chu” ra Chữ trước Hiệu chuẩn
    for (const w of ws) sc += (' ' + nm + ' ').includes(' ' + w + ' ') ? 4 : nm.includes(w) ? (nm.startsWith(w) || nm.includes(' ' + w) ? 3 : 2) : 1;
    out.push([sc, f]);
  }
  return out.sort((a, b) => b[0] - a[0]).map(x => x[1]);
}
// `at` = selector, function, or a list of them tried in order (the first one that is visible on screen)
function fdEl(at) {
  if (Array.isArray(at)) { for (const a of at) { const el = fdEl(a); if (el) return el; } return null; }
  const el = typeof at === 'function' ? at() : at ? document.querySelector(at) : null; return el && el.getClientRects().length ? el : null;
}
function fdFlash(at) {
  const el = fdEl(at); if (!el) return;
  try { el.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (e) { /* trình duyệt cũ */ }
  el.classList.remove('fdFlash'); void el.offsetWidth; el.classList.add('fdFlash');
  setTimeout(() => el.classList.remove('fdFlash'), 1700);
}
function fdOpen(f) {
  if (playing && f.id !== 'play') stopPlay();
  f.run();
  if (f.need && !lsnChars()) toast('Cần có nhân vật trước: 🖼 Nhập ảnh → Nhân vật ghép, hoặc ⚽ Cầu thủ mẫu', 3500);
  if (f.at) setTimeout(() => fdFlash(f.at), 120);
}
function findDialog(q0 = '') {
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  let list = [], sel = 0;
  const done = lsnDone();
  const html = `<input type="search" id="fdQ" class="fdQ" placeholder="Gõ việc muốn làm: đi bộ, tách nền, chữ, nhạc…" autocomplete="off" value="${esc(q0)}">` +
    `<div class="fdLess" id="fdLess"><span class="lbl">🎓 Bài học:</span>${LESSONS.map(L => `<button class="chip small${done.includes(L.id) ? ' on' : ''}" data-lsn="${L.id}">${L.e} ${esc(L.name)}${done.includes(L.id) ? ' ✓' : ''}</button>`).join('')}</div>` +
    `<div class="fdList" id="fdList"></div>`;
  return modal({ title: '🔎 Tìm tính năng', html, buttons: [{ label: 'Đóng', value: null }], onOpen: (ov, close) => {
    ov.querySelector('.dlg').classList.add('fdDlg');
    const inp = ov.querySelector('#fdQ'), box = ov.querySelector('#fdList');
    const draw = () => {
      list = fdSearch(inp.value).slice(0, 40); sel = Math.min(sel, Math.max(0, list.length - 1));
      box.innerHTML = list.length ? list.map((f, i) => `<button class="fdRow${i === sel ? ' on' : ''}" data-i="${i}"><span class="fdE">${esc(f.e)}</span><span class="fdT"><b>${esc(f.name)}</b><span>${esc(f.desc)}</span></span></button>`).join('')
        : `<p class="lbl">Không thấy "${esc(inp.value)}". Thử từ khác, vd. "nhân vật", "video", "màu".</p>`;
    };
    const go = i => { const f = list[i]; if (!f) return; close(null); fdOpen(f); };
    inp.addEventListener('input', () => { sel = 0; draw(); });
    inp.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); go(sel); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault(); sel = Math.max(0, Math.min(list.length - 1, sel + (e.key === 'ArrowDown' ? 1 : -1))); draw();
        const r = box.querySelector('.fdRow.on'); if (r) r.scrollIntoView({ block: 'nearest' });
      }
    });
    box.addEventListener('click', e => { const b = e.target.closest('.fdRow'); if (b) go(+b.dataset.i); });
    ov.querySelectorAll('[data-lsn]').forEach(b => b.addEventListener('click', () => { close(null); lsnStart(b.dataset.lsn); }));
    draw(); setTimeout(() => { inp.focus(); const n = inp.value.length; inp.setSelectionRange(n, n); }, 30);
  } });
}

/* --- 🎓 Bài học --- */
// first visible element of a list of selectors (a tool may sit hidden inside its group button)
function lsnPick(...sels) { for (const s of sels) { const el = fdEl(s); if (el) return el; } return null; }
const lsnToolAt = t => () => lsnPick(`.tool[data-tool="${t}"]`, `[data-grp] .tool[data-tool="${t}"]`, `.tool[data-grp]`);
const lsnUndo = () => undoStack.length;
const lsnChars = () => (S.pp ? S.pp.parts.filter(p => !p.parent).length : 0);
const lsnMusic = () => !!(S.audio && (S.audio.music || (S.audio.musics && S.audio.musics.length)));
const LESSONS = [
  { id: 'draw', e: '✏️', name: 'Vẽ frame đầu tiên', steps: [
    { at: lsnToolAt('brush'), text: 'Chọn ✏️ Bút ở thanh bên trái.', done: () => S.tool === 'brush' },
    { at: '#view', text: 'Vẽ một hình bất kỳ lên khung vẽ.', done: st => lsnUndo() > st.u },
    { at: '#addBtn', text: 'Bấm "+ Frame trống" để thêm frame thứ 2.', done: st => S.frames.length > st.n },
    { at: '#view', text: 'Vẽ hình hơi khác một chút (hình mờ của frame trước giúp bạn đồ theo).', done: st => lsnUndo() > st.u },
    { at: '#playBtn', text: 'Bấm ▶ Phát để xem hình chuyển động.', done: () => playing }] },
  { id: 'char', e: '🧍', name: 'Tạo nhân vật từ ảnh', steps: [
    { at: '#importBtn', text: 'Bấm 🖼 Nhập ảnh, chọn ảnh có 1 người đứng thẳng, chọn tab "Nhân vật ghép" rồi làm theo hướng dẫn tới khi cắt xong.', done: st => lsnChars() > st.c },
    { at: lsnToolAt('puppet'), text: 'Chọn công cụ Ghép.', done: () => S.tool === 'puppet' },
    { at: '#view', text: 'Kéo tay hoặc chân của nhân vật để tạo dáng.', done: st => lsnUndo() > st.u }] },
  { id: 'walk', e: '🚶', name: 'Cho nhân vật đi', steps: [
    { at: '#importBtn', text: 'Cần 1 nhân vật trước: Nhập ảnh → Nhân vật ghép (hoặc ⚽ Cầu thủ mẫu ở bảng Ghép).', done: () => lsnChars() > 0 },
    { at: lsnToolAt('puppet'), text: 'Chọn công cụ Ghép.', done: () => S.tool === 'puppet' },
    { at: '[data-tabs="pp"] .tabb[data-t="frames"]', text: 'Mở tab 🎞 Tạo frame.', done: () => TABS.pp === 'frames' },
    { at: '[data-walk="1"]', text: 'Bấm nút đi sang phải: app tự tạo các frame bước đi.', done: st => S.frames.length > st.n },
    { at: '#playBtn', text: 'Bấm ▶ Phát để xem nhân vật đi.', done: () => playing }] },
  { id: 'textmusic', e: '🔤', name: 'Thêm chữ và nhạc', steps: [
    { at: lsnToolAt('fx'), text: 'Chọn công cụ Chữ & FX.', done: () => S.tool === 'fx' },
    { at: '[data-tabs="fx"] .tabb[data-t="text"]', text: 'Mở tab 🔤 Chữ.', done: () => TABS.fx === 'text' },
    { at: '#fxAddTxt', text: 'Bấm ＋ Thêm chữ rồi gõ chữ của bạn.', done: st => (curFrame().texts || []).length > st.t },
    { at: '[data-tabs="fx"] .tabb[data-t="audio"]', text: 'Mở tab 🎵 Âm thanh.', done: () => TABS.fx === 'audio' },
    { at: '#fxMusicPick', text: 'Bấm "Chọn file" và chọn 1 bài nhạc trong máy.', done: () => lsnMusic() }] },
  { id: 'export', e: '🎬', name: 'Xuất video', steps: [
    { at: '#menuBtn', text: 'Mở Menu ở góc trên bên phải.', done: () => !!fdEl('.ov [data-m="video"]') },
    { at: '.ov [data-m="video"]', text: 'Chọn "Video MP4" trong nhóm Xuất.', done: () => !!document.querySelector('.ov #logoBody') },
    { at: '.ov .btns .btn.primary', text: 'Chọn logo nếu muốn, rồi bấm nút xuất. Video MP4 sẽ được lưu vào máy.', done: () => false, last: true }] }
];
let LSN = null;
function lsnDone() { try { return JSON.parse(localStorage.getItem('fs-lessons') || '[]'); } catch (e) { return []; } }
function lsnMark(id) { const d = lsnDone(); if (!d.includes(id)) d.push(id); try { localStorage.setItem('fs-lessons', JSON.stringify(d)); } catch (e) { /* không có localStorage */ } }
function lsnState() { return { u: lsnUndo(), n: S.frames.length, c: lsnChars(), t: (curFrame().texts || []).length }; }
function lsnStart(id) {
  lsnStop(true);
  const L = LESSONS.find(x => x.id === id); if (!L) return;
  const hole = document.createElement('div'); hole.id = 'lsnHole';
  const card = document.createElement('div'); card.id = 'lsnCard';
  card.innerHTML = '<div class="lsnHd"></div><div class="lsnTx"></div><div class="lsnBtns"><button class="chip small" id="lsnSkip">Bỏ qua bài</button><button class="chip small on" id="lsnNext">Bước sau ▸</button></div>';
  document.body.append(hole, card);
  LSN = { L, i: -1, hole, card, st: null, timer: setInterval(lsnTick, 250) };
  card.querySelector('#lsnSkip').addEventListener('click', () => lsnStop());
  card.querySelector('#lsnNext').addEventListener('click', () => lsnStep(LSN.i + 1));
  lsnStep(0);
}
function lsnStep(i) {
  if (!LSN) return;
  const { L } = LSN;
  if (i >= L.steps.length) { lsnMark(L.id); lsnStop(true); toast(`🎓 Xong bài "${L.name}"!`, 2500); return; }
  LSN.i = i; LSN.st = lsnState();
  // a step that is already done (e.g. the tool is already chosen) is skipped
  const s = L.steps[i];
  if (!s.last && s.done(LSN.st) && i < L.steps.length - 1) { lsnStep(i + 1); return; }
  LSN.card.querySelector('.lsnHd').textContent = `${L.e} ${L.name} · bước ${i + 1}/${L.steps.length}`;
  LSN.card.querySelector('.lsnTx').textContent = s.text;
  LSN.card.querySelector('#lsnNext').textContent = s.last ? '✓ Xong' : 'Bước sau ▸';
  lsnTick();
}
function lsnTick() {
  if (!LSN) return;
  const s = LSN.L.steps[LSN.i]; if (!s) return;
  if (s.done(LSN.st)) { lsnStep(LSN.i + 1); return; }
  const el = fdEl(s.at), h = LSN.hole;
  if (!el) { h.classList.add('nohole'); h.removeAttribute('style'); }
  else {
    const r = el.getBoundingClientRect(), p = 6;
    h.classList.remove('nohole');
    h.style.left = (r.left - p) + 'px'; h.style.top = (r.top - p) + 'px'; h.style.width = (r.width + 2 * p) + 'px'; h.style.height = (r.height + 2 * p) + 'px';
    // the card sits on the side away from the target
    const below = r.top + r.height / 2 < innerHeight / 2;
    LSN.card.classList.toggle('below', below);
  }
}
function lsnStop(quiet) {
  if (!LSN) return;
  clearInterval(LSN.timer); LSN.hole.remove(); LSN.card.remove(); LSN = null;
  if (!quiet) toast('Đã bỏ qua bài học. Mở lại ở Menu → Trợ giúp → Bài học.', 2500);
}
function lessonsDialog() { findDialog(''); }

// phím / = tìm (? vẫn là bảng phím tắt)
document.addEventListener('keydown', e => {
  if (e.key !== '/' || typingIn(e) || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('.ov') || RS || DW) return;
  e.preventDefault(); e.stopImmediatePropagation(); findDialog('');
}, true);
