#!/usr/bin/env bash
# Bộ lọc thay đổi code: tìm rác, test bị sửa/skip, key bị lộ, thay đổi quá lớn.
# Cách dùng: bash .claude/skills/code-an-toan/loc.sh [BASE]
#   BASE mặc định = điểm rẽ nhánh với origin/main (không có thì HEAD).
#   Quét: thay đổi so với BASE (đã commit + chưa commit) + file mới chưa add.
# Thoát mã 1 nếu có 🔴.
set -u
cd "$(git rev-parse --show-toplevel)" || exit 2

BASE="${1:-}"
if [ -z "$BASE" ]; then
  BASE=$(git merge-base HEAD origin/main 2>/dev/null || git merge-base HEAD main 2>/dev/null || echo HEAD)
fi
SELF='.claude/skills/code-an-toan/'

DIFF=$(
  git diff --no-color -U0 "$BASE" -- . ":(exclude)$SELF" 2>/dev/null
  git ls-files --others --exclude-standard -- . ":(exclude)$SELF" | while IFS= read -r f; do
    git diff --no-color -U0 --no-index /dev/null "$f" 2>/dev/null
  done
)

if [ -z "$DIFF" ]; then
  echo "🟢 Không có thay đổi nào so với $BASE."
  exit 0
fi

# Mỗi dòng thêm: "file<TAB>dòng<TAB>nội dung"
ADDED=$(printf '%s\n' "$DIFF" | awk '
  /^\+\+\+ / { f = substr($0, 5); sub(/^b\//, "", f); next }
  /^--- / { next }
  /^@@/ { split($3, a, ","); n = substr(a[1], 2) + 0; next }
  /^\+/ { printf "%s\t%d\t%s\n", f, n, substr($0, 2); n++ }
')
FILES=$(git diff --name-only "$BASE" -- . ":(exclude)$SELF"; git ls-files --others --exclude-standard -- . ":(exclude)$SELF")
DELETED=$(git diff --name-only --diff-filter=D "$BASE" -- . ":(exclude)$SELF")

RED=0; YEL=0
TAB=$'\t'
show() { # $1 = icon, $2 = tiêu đề, $3 = regex (ERE), $4 = lọc file (regex, tuỳ chọn)
  local hits
  hits=$(printf '%s\n' "$ADDED" | awk -F'\t' -v fre="${4:-.}" 'NF>=3 && $1 ~ fre' | grep -E -- "$3" || true)
  [ -z "$hits" ] && return
  echo "$1 $2"
  printf '%s\n' "$hits" | head -n 15 | awk -F'\t' '{ t=$3; for(i=4;i<=NF;i++) t=t"\t"$i; gsub(/^[ \t]+/, "", t); printf "     %s:%s  %s\n", $1, $2, substr(t, 1, 110) }'
  local c; c=$(printf '%s\n' "$hits" | wc -l)
  [ "$c" -gt 15 ] && echo "     … và $((c-15)) dòng nữa"
  if [ "$1" = "🔴" ]; then RED=$((RED+1)); else YEL=$((YEL+1)); fi
}

TESTRE='(^|/)(tests?|__tests__|spec)/|[._-](test|spec)\.[a-z]+$|(^|/)test_[^/]*$'

echo "=== Bộ lọc code (so với $(git rev-parse --short "$BASE" 2>/dev/null || echo "$BASE")) ==="

# ---------- 🔴 chặn ----------
show 🔴 "Có vẻ lộ key / token / mật khẩu:" \
  'AIza[0-9A-Za-z_-]{30,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|sk-[A-Za-z0-9_-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY|(api[_-]?key|secret|token|passw(or)?d)["'"'"']?[[:space:]]*[:=][[:space:]]*["'"'"'][A-Za-z0-9_./+=-]{16,}["'"'"']'
show 🔴 "Test bị bỏ qua / chỉ chạy 1 phần:" \
  '\b(it|describe|test)\.(skip|only)\(|\bx(it|describe)\(|pytest\.mark\.(skip|xfail)|unittest\.skip|\.skip\(\)' 
TCH=$(printf '%s\n' "$FILES" | grep -E "$TESTRE" || true)
TOLD=$(printf '%s\n' "$TCH" | while IFS= read -r f; do [ -n "$f" ] && git cat-file -e "$BASE:$f" 2>/dev/null && echo "$f"; done)
if [ -n "$TOLD" ]; then
  echo "🔴 Sửa test ĐÃ CÓ (phải giải thích vì sao, không được sửa test cho xanh):"
  printf '%s\n' "$TOLD" | sed 's/^/     /'
  RED=$((RED+1))
fi
TDEL=$(printf '%s\n' "$DELETED" | grep -E "$TESTRE" || true)
if [ -n "$TDEL" ]; then
  echo "🔴 Xoá file test:"; printf '%s\n' "$TDEL" | sed 's/^/     /'; RED=$((RED+1))
fi
show 🔴 "Có 'debugger' (dừng chương trình):" '(^|[^A-Za-z_.])debugger[[:space:]]*;?[[:space:]]*$' '\.(js|ts|jsx|tsx|mjs|vue|svelte|html)$'

# ---------- 🟡 xem lại ----------
show 🟡 "console.log / console.debug (rác debug?):" 'console\.(log|debug|trace)\(' '\.(js|ts|jsx|tsx|mjs|vue|svelte|html)$'
show 🟡 "TODO / FIXME / HACK mới:" '\b(TODO|FIXME|HACK|XXX)\b'
show 🟡 "Code bị comment lại (xoá hẳn nếu không dùng):" \
  "$TAB"'[[:space:]]*(//|#)[[:space:]]*(const|let|var|if|for|while|return|function|await|import|def|print\(|[A-Za-z_$][A-Za-z0-9_$.]*\(.*\);?[[:space:]]*$)'
show 🟡 "Tắt kiểm tra lint / type:" 'eslint-disable|@ts-ignore|@ts-nocheck|as any\b|# *noqa|# *type: *ignore'
show 🟡 "alert / confirm / prompt (dự án có thể cấm):" '(^|[^A-Za-z_.])(alert|confirm|prompt)\(' '\.(js|ts|jsx|tsx|mjs|html)$'
show 🟡 "Bắt lỗi rồi bỏ qua (catch rỗng):" 'catch[[:space:]]*(\([^)]*\))?[[:space:]]*\{[[:space:]]*\}|except[^:]*:[[:space:]]*pass'

DEP=$(printf '%s\n' "$FILES" | grep -E '(^|/)(package\.json|package-lock\.json|yarn\.lock|pnpm-lock\.yaml|requirements[^/]*\.txt|pyproject\.toml|Pipfile|go\.mod|Cargo\.toml)$' || true)
if [ -n "$DEP" ]; then echo "🟡 Đổi dependency (thêm thư viện đã được đồng ý chưa?):"; printf '%s\n' "$DEP" | sed 's/^/     /'; YEL=$((YEL+1)); fi

BUILT=$(printf '%s\n' "$FILES" | grep -E '^(dist|build|out|node_modules|tests/out)/|^(index\.html|sw\.js)$|\.(log|tmp|bak|orig|rej)$|(^|/)\.DS_Store$' || true)
if [ -n "$BUILT" ]; then echo "🟡 File build / file tạm (thường không commit):"; printf '%s\n' "$BUILT" | head -n 10 | sed 's/^/     /'; YEL=$((YEL+1)); fi

BIG=$(printf '%s\n' "$FILES" | while IFS= read -r f; do [ -f "$f" ] && s=$(wc -c <"$f") && [ "$s" -gt 1000000 ] && echo "$f ($((s/1024)) KB)"; done)
if [ -n "$BIG" ]; then echo "🟡 File lớn > 1 MB:"; printf '%s\n' "$BIG" | sed 's/^/     /'; YEL=$((YEL+1)); fi

NADD=$(printf '%s\n' "$ADDED" | grep -c . || true)
NDEL=$(printf '%s\n' "$DIFF" | grep -E '^-' | grep -vcE '^--- ' || true)
NFILE=$(printf '%s\n' "$FILES" | grep -c . || true)
if [ "$NADD" -gt 400 ] || [ "$NFILE" -gt 8 ]; then
  echo "🟡 Thay đổi lớn: $NFILE file, +$NADD dòng. Có chia nhỏ được không? Có file nào không liên quan?"
  YEL=$((YEL+1))
fi

echo "---"
echo "Tổng: $NFILE file, +$NADD / -$NDEL dòng."
printf '%s\n' "$FILES" | sed '/^$/d; s/^/     /'
if [ "$RED" -gt 0 ]; then
  echo "🔴 $RED mục CHẶN, $YEL mục cần xem. Chưa được báo xong."
  exit 1
elif [ "$YEL" -gt 0 ]; then
  echo "🟡 $YEL mục cần xem lại (sửa, hoặc ghi lý do giữ vào báo cáo)."
else
  echo "🟢 Sạch."
fi
echo "Nhắc: bộ lọc chỉ bắt lỗi hình thức. Vẫn phải chạy lint + test và dò chỗ dùng chung (Bước 1)."
exit 0
