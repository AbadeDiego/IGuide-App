"""Smoke test for a clean install on a disposable Android emulator."""
import re
import subprocess
import time
from xml.etree.ElementTree import fromstring

def adb(*args):
    return subprocess.check_output(['adb', *args],timeout=35).decode(errors='replace')

def find(label, timeout=75, tap=False):
    until=time.monotonic()+timeout
    seen=[]
    while time.monotonic()<until:
        try:
            adb('shell','uiautomator','dump','/sdcard/screen.xml')
            root=fromstring(adb('exec-out','cat','/sdcard/screen.xml'))
        except Exception:
            time.sleep(2)
            continue
        # O launcher do emulador pode bloquear a tela logo após o boot.
        # Não descarte alertas ou falhas do próprio aplicativo.
        if any(n.get('text')=="Pixel Launcher isn't responding" for n in root.iter('node')):
            wait=next((n for n in root.iter('node') if n.get('text')=='Wait'),None)
            if wait is not None:
                x,y,r,b=map(int,re.findall(r'\d+',wait.get('bounds')))
                adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
                time.sleep(3)
                continue
        seen=[]
        for node in root.iter('node'):
            text=' '.join(node.get(k,'') for k in ('text','content-desc')).strip()
            if text:
                seen.append(text[:70])
            if not re.search(label,text,re.I):
                continue
            x,y,r,b=map(int,re.findall(r'\d+',node.get('bounds')))
            if not (r>x and b>y):
                continue
            if tap:
                adb('shell','input','tap',str((x+r)//2),str((y+b)//2))
                time.sleep(1)
            print('OK',label,flush=True)
            return str((x+r)//2),str((y+b)//2)
        time.sleep(2)
    raise AssertionError((label,seen[:25]))

adb('shell','am','start','-W','-n','br.com.iguide.cabrobo/.MainActivity')
find('^Ativar acessibilidade$',tap=True)
find('Padim|horizonte sertanejo',tap=True)
app='br.com.iguide.cabrobo'
pid=adb('shell','pidof',app).strip()
assert pid
find('Narração offline')
find('Minimizar player',tap=True)
find('Expandir player')
# Os cartões de outras histórias também incluem 'Ouvir história' no fim
# do rótulo. Só o botão de reprodução tem exatamente esse nome.
# O relógio do áudio gera eventos contínuos de acessibilidade. Uma segunda
# captura da hierarquia pode bloquear até o fim da faixa. O botão permanece
# ancorado acima da navegação, mesmo quando a legenda muda de tamanho.
x,y=find('^Ouvir história$',tap=True)
# Em AVDs lentos o decoder pode levar mais de quatro segundos para
# iniciar. Aguarde o AudioTrack do app antes de contar o tempo de fala.
deadline=time.monotonic()+15
while time.monotonic()<deadline:
    output=adb('shell','dumpsys','audio')
    if any(('/'+pid+' ') in line and 'state:started' in line for line in output.splitlines()):
        print('AudioTrack ativo',flush=True)
        break
    time.sleep(1)
time.sleep(4)
adb('shell','input','tap',x,y)
find('^Ouvir história$')
find('Expandir player',tap=True)
find(r'0:(?:0[2-9]|[1-5][0-9])')
find('Libras com Lia',tap=True)
find('Fechar Libras|Qualidade do avatar|iGuide · Lia')
find(r'0:0[1-9]|0:[1-5][0-9]',timeout=180)
find('Pausar',tap=True)
find('Retomar')
find('Tela cheia',tap=True)
find('Sair da tela cheia')
adb('shell','input','keyevent','KEYCODE_BACK')
find('Voltar à história')
adb('shell','input','keyevent','KEYCODE_BACK')
find('Libras com Lia')

# O registro é do processo nativo que hospeda a WebView. O PID nativo
# sozinho não detecta uma falha no renderizador isolado do Chromium.
def check_renderer():
    assert adb('shell','pidof',app).strip()==pid
    logs=adb('logcat','-d','--pid='+pid,'-v','brief','*:E')
    assert not re.search(r'Renderer process .*crash detected',logs), logs[-3000:]
    assert "Render process's abnormal termination" not in logs, logs[-3000:]
    print('OK sem falha do renderizador no log do iGuide',flush=True)

time.sleep(3)
check_renderer()
find('Libras com Lia',tap=True)
find('Fechar Libras|Qualidade do avatar|iGuide · Lia')
find(r'0:(?:0[5-9]|[1-5][0-9])',timeout=150)
find('Pausar',tap=True)
find('Retomar',tap=True)
find('Pausar')
find('Voltar à história',tap=True)
find('Libras com Lia')
time.sleep(3)
check_renderer()
find('Voltar aos pontos de Cabrobó',tap=True)
find('^Histórias de Cabrobó$')
# O carrossel e a escala de fonte podem colocar o botão abaixo da dobra.
# Deslize na tela inicial e confira o mesmo comando também na aba Guia.
w,h=map(int,re.findall(r'(\d+)x(\d+)',adb('shell','wm','size'))[-1])
for step in range(5):
    try:
        find('Ativar guia',timeout=6)
        break
    except AssertionError:
        if step==4:
            raise
        adb('shell','input','swipe',str(w//2),str(h*7//10),str(w//2),str(h*4//10),'650')
find('^Guia$',tap=True)
find('Ativar guia')
time.sleep(2)
check_renderer()
print('OK duas sessões offline e navegação sem reiniciar o app')
