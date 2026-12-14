import asyncio
import json
import os
import socket
import sys
import traceback
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse
import webbrowser

try:
    import certifi
    os.environ.setdefault("SSL_CERT_FILE", certifi.where())
    os.environ.setdefault("REQUESTS_CA_BUNDLE", certifi.where())
except Exception:
    pass

if sys.platform == "win32" and hasattr(asyncio, "WindowsSelectorEventLoopPolicy"):
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())

import edge_tts

HOST = "127.0.0.1"
PORT = 8765

FALLBACK_VOICES = [
    {"ShortName": "zh-CN-YunxiNeural", "Gender": "Male", "FriendlyName": "云希 (热门解说男声)"},
    {"ShortName": "zh-CN-YunjianNeural", "Gender": "Male", "FriendlyName": "云健 (激情体育/知识男声)"},
    {"ShortName": "zh-CN-XiaoxiaoNeural", "Gender": "Female", "FriendlyName": "晓晓 (自然温暖女声)"},
    {"ShortName": "zh-CN-XiaoyiNeural", "Gender": "Female", "FriendlyName": "晓伊 (干脆利落女声)"},
    {"ShortName": "zh-CN-YunyangNeural", "Gender": "Male", "FriendlyName": "云扬 (专业新闻男声)"},
    {"ShortName": "zh-CN-YunxiaNeural", "Gender": "Male", "FriendlyName": "云夏 (少年活泼男声)"},
    {"ShortName": "zh-CN-liaoning-XiaobeiNeural", "Gender": "Female", "FriendlyName": "晓北 (东北爽朗女声)"},
    {"ShortName": "zh-CN-shaanxi-XiaoniNeural", "Gender": "Female", "FriendlyName": "晓妮 (陕西方言女声)"},
]

PREFERRED_ORDER = [
    "zh-CN-YunxiNeural",
    "zh-CN-YunjianNeural",
    "zh-CN-XiaoxiaoNeural",
    "zh-CN-XiaoyiNeural",
    "zh-CN-YunyangNeural",
    "zh-CN-YunxiaNeural",
]

CN_LABELS = {
    "zh-CN-YunxiNeural": "云希 · 抖音热门解说男声",
    "zh-CN-YunjianNeural": "云健 · 激昂干脆男声",
    "zh-CN-XiaoxiaoNeural": "晓晓 · 温暖自然女声",
    "zh-CN-XiaoyiNeural": "晓伊 · 灵动干脆女声",
    "zh-CN-YunyangNeural": "云扬 · 沉稳专业男声",
    "zh-CN-YunxiaNeural": "云夏 · 少年吐槽男声",
    "zh-CN-liaoning-XiaobeiNeural": "晓北 · 东北趣味女声",
    "zh-CN-shaanxi-XiaoniNeural": "晓妮 · 陕西方言女声",
    "zh-HK-HiuGaaiNeural": "晓佳 · 粤语女声",
    "zh-HK-WanLungNeural": "云龙 · 粤语男声",
    "zh-TW-HsiaoChenNeural": "晓臻 · 台湾女声",
    "zh-TW-YunJheNeural": "云哲 · 台湾男声",
}


async def synth_bytes(text: str, voice: str, rate: str, pitch: str) -> bytes:
    comm = edge_tts.Communicate(text=text, voice=voice, rate=rate, pitch=pitch)
    out = bytearray()
    async for chunk in comm.stream():
        if chunk.get("type") == "audio":
            out.extend(chunk["data"])
    return bytes(out)


async def fetch_zh_voices():
    try:
        voices = await edge_tts.list_voices()
        zh = [v for v in voices if v.get("Locale", "").startswith("zh-")]
        items = []
        for v in zh:
            sn = v.get("ShortName", "")
            items.append({
                "ShortName": sn,
                "Gender": v.get("Gender", ""),
                "Locale": v.get("Locale", ""),
                "FriendlyName": CN_LABELS.get(sn, f"{sn} ({v.get('Gender', '')})"),
            })
        items.sort(key=lambda x: (
            PREFERRED_ORDER.index(x["ShortName"]) if x["ShortName"] in PREFERRED_ORDER else 999,
            x["ShortName"]
        ))
        return items if items else FALLBACK_VOICES
    except Exception:
        return FALLBACK_VOICES


class TTSHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass

    def _cors_headers(self):
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")

    def _send_json(self, code: int, data: dict):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self._cors_headers()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors_headers()
        self.end_headers()

    def do_GET(self):
        path = urlparse(self.path).path
        if path == "/health":
            self._send_json(200, {
                "ok": True,
                "engine": "edge-tts",
                "version": getattr(edge_tts, "__version__", "unknown"),
            })
        elif path == "/voices":
            voices = asyncio.run(fetch_zh_voices())
            self._send_json(200, {"voices": voices})
        else:
            self._send_json(404, {"error": "Not Found"})

    def do_POST(self):
        path = urlparse(self.path).path
        if path != "/tts":
            self._send_json(404, {"error": "Not Found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length)
            payload = json.loads(raw.decode("utf-8"))
            text = str(payload.get("text", "")).strip()
            voice = str(payload.get("voice", "zh-CN-YunxiNeural"))
            rate = str(payload.get("rate", "+25%"))
            pitch = str(payload.get("pitch", "+0Hz"))

            if not text:
                self._send_json(400, {"error": "文本不能为空"})
                return

            audio_data = asyncio.run(synth_bytes(text, voice, rate, pitch))
            if not audio_data:
                self._send_json(500, {"error": "未收到音频数据，请检查文本或网络"})
                return

            self.send_response(200)
            self._cors_headers()
            self.send_header("Content-Type", "audio/mpeg")
            self.send_header("Content-Length", str(len(audio_data)))
            self.end_headers()
            self.wfile.write(audio_data)
        except Exception as e:
            msg = str(e)
            if "403" in msg:
                msg = f"{msg}（提示：请检查电脑系统时间是否与北京时间一致，并确保 edge-tts >= 7.3.1）"
            self._send_json(500, {"error": msg})


def is_port_in_use(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        return s.connect_ex((host, port)) == 0


def main():
    print("=" * 56)
    print("  Vibe 配音引擎 (edge-tts 本地高速服务)")
    print(f"  版本: edge-tts {getattr(edge_tts, '__version__', 'unknown')}")
    print("=" * 56)

    if is_port_in_use(HOST, PORT):
        print(f"\n[提示] 端口 {PORT} 已被占用，可能配音引擎已经在运行了！")
        input("按回车键退出...")
        return

    base_dir = os.path.dirname(sys.executable if getattr(sys, "frozen", False) else os.path.abspath(__file__))
    ui_path = os.path.join(base_dir, "Vibe配音工作台.html")
    if os.path.exists(ui_path):
        print(f"已检测到工作台页面，正在为你打开浏览器...")
        webbrowser.open(f"file:///{ui_path.replace(os.sep, '/')}")
    else:
        print("请用浏览器打开 Vibe配音工作台.html 开始配音。")

    print(f"\n服务监听中: http://{HOST}:{PORT}")
    print("使用期间请不要关闭本黑色窗口，不用时直接点右上角 X 关闭即可。\n")

    try:
        server = ThreadingHTTPServer((HOST, PORT), TTSHandler)
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n服务已停止。")
    except Exception:
        traceback.print_exc()
        input("\n运行异常，按回车键退出...")


if __name__ == "__main__":
    main()