#!/usr/bin/env python3
"""Drive the SUREPAY demo on an emulator via adb + uiautomator dumps.

Usage: python3 demo-drive.py            # runs the scripted flow
Steps format: ("text", action) where action = tap|back, text = regex matched
against node text/content-desc; waits until the text appears before acting.
"""
import re
import subprocess
import sys
import time

ADB = 'adb'

def sh(cmd, timeout=60):
    return subprocess.run([ADB, 'shell'] + cmd, capture_output=True, text=True, timeout=timeout)

def dump():
    for _ in range(3):
        r = sh(['uiautomator', 'dump', '/sdcard/ui.xml'], timeout=30)
        if 'dumped' in (r.stdout + r.stderr).lower():
            xml = subprocess.run([ADB, 'exec-out', 'cat', '/sdcard/ui.xml'], capture_output=True, text=True).stdout
            if xml.strip():
                return xml
        time.sleep(2)
    raise RuntimeError('uiautomator dump failed')

NODE_RE = re.compile(r'<node[^>]*?text="([^"]*)"[^>]*?content-desc="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"')

def find_nodes(xml):
    for m in NODE_RE.finditer(xml):
        text, desc, x1, y1, x2, y2 = m.group(1), m.group(2), *map(int, m.group(3, 4, 5, 6))
        yield (text, desc, (x1 + x2) // 2, (y1 + y2) // 2)

def deeplink(path, cold=False):
    if cold:
        sh(['am', 'force-stop', 'com.anonymous.surepay'])
        time.sleep(2)
    sh(['am', 'start', '-a', 'android.intent.action.VIEW', '-d', f'surepay://{path}'], timeout=60)
    time.sleep(5)

def tap_text(pattern, timeout=60):
    rx = re.compile(pattern, re.I)
    deadline = time.time() + timeout
    while time.time() < deadline:
        xml = dump()
        for text, desc, cx, cy in find_nodes(xml):
            if rx.search(text) or rx.search(desc):
                print(f'TAP "{text or desc}" @ {cx},{cy}', flush=True)
                sh(['input', 'tap', str(cx), str(cy)])
                time.sleep(2.5)
                return (text or desc, cx, cy)
        time.sleep(2)
    raise RuntimeError(f'text not found: {pattern}')

def wait_text(pattern, timeout=60):
    rx = re.compile(pattern, re.I)
    deadline = time.time() + timeout
    while time.time() < deadline:
        xml = dump()
        for text, desc, *_ in find_nodes(xml):
            if rx.search(text) or rx.search(desc):
                print(f'WAIT ok: "{text or desc}"', flush=True)
                return
        time.sleep(2)
    raise RuntimeError(f'wait failed: {pattern}')

def screenshot(name):
    sh(['screencap', '-p', f'/sdcard/{name}'])
    subprocess.run([ADB, 'pull', f'/sdcard/{name}', name], capture_output=True)

FLOW = [
    ('wait', r'SUREPAY', 60),                   # login screen visible
    ('tap', r'mode demo', None),                # enter demo mode
    ('wait', r'Buat Kontrak Escrow', None),
    ('tap', r'Buat Kontrak Escrow', None),
    ('deeplink-fallback', r'Judul', 'create'),
    ('screenshot', None, 'aftercreate'),
    ('rawdump', None, 'aftercreate.xml'),
    ('tap', r'Judul', None),                    # focus title field
    ('text', r'Desain logo kafe', None),
    ('tap', r'Alamat wallet', None),
    ('text', None, 'PROVIDER_ADDRESS'),         # placeholder replaced at runtime
    ('tap', r'Nominal', None),
    ('text', r'1', None),
    ('tap', r'Cek pasar', None),                # CoinGecko risk check
    ('wait', r'Risiko|risiko', 30),
    ('tap', r'Lanjut', None),
    ('wait', r'Deposit ke Escrow', None),
    ('tap', r'Deposit ke Escrow', None),
    ('wait', r'QR penyerahan', 120),            # waiting for devnet confirm
    ('screenshot', 'qr', None),
    ('tap', r'Pindai QR penyerahan', None),
    ('wait', r'Lepas dana', None),
    ('tap', r'Lepas dana', None),
    ('wait', r'Dana dilepas', 120),
    ('screenshot', 'released', None),
]

def main():
    provider = sys.argv[1] if len(sys.argv) > 1 else ''
    time.sleep(2)
    # launch the app robustly (retry until its UI shows up)
    sh(['input', 'keyevent', 'KEYCODE_HOME'])
    for attempt in range(3):
        sh(['am', 'force-stop', 'com.anonymous.surepay'])
        time.sleep(2)
        r = sh(['am', 'start', '-W', '-n', 'com.anonymous.surepay/.MainActivity'], timeout=120)
        print('am start:', (r.stdout + r.stderr).strip()[:200], flush=True)
        try:
            wait_text(r'SUREPAY|mode demo|Buat Kontrak|Login|email', timeout=180)
            break
        except Exception as e:
            print(f'WARN launch attempt {attempt}: {e}', flush=True)
            sh(['screencap', '-p', '/sdcard/launch-fail.png'])
    for step, pattern, arg in FLOW:
        try:
            if step == 'tap':
                try:
                    tap_text(pattern, timeout=15)
                except Exception:
                    raise
            elif step == 'deeplink-fallback':
                # if pattern not on screen, deep-link to arg
                try:
                    wait_text(pattern, timeout=10)
                except Exception:
                    deeplink(arg, cold=True)
                    wait_text(pattern, timeout=40)
            elif step == 'wait':
                wait_text(pattern, arg or 60)
            elif step == 'text':
                value = provider if arg == 'PROVIDER_ADDRESS' else pattern
                sh(['input', 'text', value.replace(' ', '%s')])
                time.sleep(1)
            elif step == 'rawdump':
                xml = dump()
                open(arg, 'w').write(xml)
            elif step == 'screenshot':
                screenshot(f'{arg}.png')
        except Exception as e:
            print(f'WARN step {step} {pattern}: {e}', flush=True)
            screenshot('fail.png')
            if step in ('wait',):
                continue
    screenshot('final.png')
    print('DEMO DRIVE DONE', flush=True)

if __name__ == '__main__':
    main()
