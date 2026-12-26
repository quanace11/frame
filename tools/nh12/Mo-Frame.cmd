@echo off
setlocal
pushd "%~dp0"
set "PYTHONUTF8=1"
if not exist ".venv\Scripts\python.exe" py -3.11 -m venv .venv
if not exist ".venv\Scripts\python.exe" goto fail
if not exist ".venv\ready" (
 .venv\Scripts\python.exe -m pip install vieneu==3.9.2 imageio-ffmpeg
 if errorlevel 1 goto fail
 echo OK>.venv\ready
)
.venv\Scripts\python.exe server.py
if errorlevel 1 goto fail
goto done
:fail
echo Kiem tra Python 3.11 x64, Internet va thong bao loi ben tren.
:done
popd
pause
