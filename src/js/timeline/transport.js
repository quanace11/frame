/* ===== ⏯ Transport: the play buttons of the one timeline (docs/ui-rules.md §5) =====
   ⏮ first · ◀ previous · ▶ Phát · ▶ next · ⏭ last · 🔁 loop · 1× speed, then "frame n/N" and "time now / film length".
   #tpInfo follows the frame on screen, also while playing (render → tpSync). */
var TP = { sig: '' };
function tpClock(s) { const m = Math.floor(s / 60), r = s - m * 60; return `${m}:${r < 10 ? '0' : ''}${r.toFixed(1)}`; }
function tpSync() {
  const n = S.frames.length; if (!n || !TP) return;   // TP: not before this file has loaded
  const i = clamp(playing ? playIdx : S.cur, 0, n - 1), T = frameStartTimes();
  const sig = i + '/' + n + '/' + T[n] + '/' + playing; if (sig === TP.sig) return; TP.sig = sig;
  $('#tpFrame').textContent = `${i + 1}/${n}`;
  $('#totalLbl').textContent = `${tpClock(T[i])} / ${tpClock(T[n])}`;
  $('#tpFirst').disabled = $('#tpPrev').disabled = !playing && i === 0;
  $('#tpLast').disabled = $('#tpNext').disabled = !playing && i === n - 1;
}
async function tpGo(j) {
  if (playing) stopPlay();
  j = clamp(j, 0, S.frames.length - 1); if (j !== S.cur) await selectFrame(j);
  tpSync();
}
$('#tpFirst').addEventListener('click', () => tpGo(0));
$('#tpPrev').addEventListener('click', () => tpGo(S.cur - 1));
$('#tpNext').addEventListener('click', () => tpGo(S.cur + 1));
$('#tpLast').addEventListener('click', () => tpGo(S.frames.length - 1));
