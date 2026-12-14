@echo off
chcp 65001 >nul
echo ====================================================
echo   正在安装依赖并打包 Vibe配音引擎.exe ...
echo ====================================================
python -m pip install --upgrade pip
python -m pip install --upgrade "edge-tts>=7.3.1" certifi pyinstaller
if errorlevel 1 (
    echo [错误] 依赖安装失败，请检查网络连接或 Python 环境！
    pause
    exit /b 1
)

echo.
echo 开始打包单文件 EXE（大约需要 30~60 秒）...
python -m PyInstaller --noconfirm --clean --onefile --name "Vibe配音引擎" --collect-all edge_tts --collect-all certifi vibe_tts_engine.py
if errorlevel 1 (
    echo [错误] 打包失败！
    pause
    exit /b 1
)

echo.
echo ====================================================
echo   打包成功！
echo   请把 dist\Vibe配音引擎.exe 和 Vibe配音工作台.html
echo   一起拷到任何电脑，直接双击 EXE 即可运行！
echo ====================================================
pause