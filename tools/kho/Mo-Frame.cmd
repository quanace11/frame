@echo off
setlocal
title Frame - kho phim
pushd "%~dp0"
set "PYTHONUTF8=1"
rem Giong NH12 la phan them: chi cai khi co giong.txt (ten giong co san) hoac ref.wav, canh tep nay hay trong C:\FrameKho\giong
set "VOICE="
if not defined FRAME_KHO set "FRAME_KHO=C:\FrameKho"
if exist "ref.wav" set "VOICE=1"
if exist "giong.txt" set "VOICE=1"
if exist "%FRAME_KHO%\giong\giong.txt" set "VOICE=1"
if exist "%FRAME_KHO%\giong\ref.wav" set "VOICE=1"
if not defined VOICE goto plain
if not exist ".venv\Scripts\python.exe" py -3.11 -m venv .venv
if not exist ".venv\Scripts\python.exe" goto novoice
if exist ".venv\ready" goto venv
.venv\Scripts\python.exe -m pip install vieneu==3.9.2 imageio-ffmpeg
if errorlevel 1 goto novoice
echo OK>.venv\ready
:venv
.venv\Scripts\python.exe server.py %*
goto end
:novoice
echo Chua cai duoc giong NH12 (can Python 3.11 x64 va Internet). Frame va kho van mo.
:plain
py -3 -c "import sys;sys.exit(sys.version_info<(3,9))" >nul 2>nul
if not errorlevel 1 (
 py -3 server.py %*
 goto end
)
python -c "import sys;sys.exit(sys.version_info<(3,9))" >nul 2>nul
if not errorlevel 1 (
 python server.py %*
 goto end
)
echo May chua co Python. Cai Python 3.11 x64 tu https://www.python.org/downloads/windows/
echo Nho danh dau "Add python.exe to PATH", cai xong mo lai tep nay.
:end
popd
pause
