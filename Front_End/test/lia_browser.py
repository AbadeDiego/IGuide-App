"""Run after npm run export:web with Playwright and Chromium installed."""
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from threading import Thread
from functools import partial
from os import getenv
from playwright.sync_api import sync_playwright, expect

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory='dist'))
Thread(target=server.serve_forever,daemon=True).start()
url='http://127.0.0.1:'+str(server.server_port)
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=getenv('CHROMIUM'),args=[
        '--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader',
        '--autoplay-policy=no-user-gesture-required'])
    page=browser.new_page(viewport={'width':390,'height':844})
    page.set_default_timeout(15000)
    errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    def click(label):
        page.get_by_text(label,exact=True).first.click()
    def player():
        iframe=page.locator('iframe[title="Lia · Libras"]')
        iframe.wait_for()
        frame=iframe.element_handle().content_frame()
        frame.wait_for_function("document.querySelector('#signDock iframe')?.contentWindow.vlibras?.countGloss.count>0",timeout=120000)
        return frame
    click('Agora não')
    click('A igreja e a cidade')
    expect(page.get_by_text('Libras com Lia')).to_have_count(0)
    click('Voltar')
    page.get_by_label('Acessibilidade',exact=True).click()
    click('Ativar acessibilidade')
    click('A igreja e a cidade')
    click('Salvar')
    page.get_by_label('Ouvir história',exact=True).first.click()
    click('Ouvir descrição da imagem')
    expect(page.get_by_label('Ouvir história',exact=True).first).to_be_visible()
    click('Voltar')
    click('Salvos')
    click('A igreja e a cidade')
    click('Libras com Lia')
    frame=player()
    frame.wait_for_function('audio.currentTime>0.2')
    assert .60 < frame.evaluate('audio.playbackRate') <= .82
    assert frame.evaluate('caption.textContent===track[linked(audio).index][1]')
    print('OK: áudio, sinais, descrição, salvos e legendas',flush=True)
    frame.click('#play')
    frame.wait_for_function('audio.paused')
    t=frame.evaluate('audio.currentTime')
    page.wait_for_timeout(450)
    assert t==frame.evaluate('audio.currentTime')
    frame.click('[data-jump="10"]')
    assert frame.evaluate('audio.currentTime')>t+3
    frame.click('#sizeLia')
    for key,value in [('zoomLia',110),('xLia',7),('yLia',-4)]:
        frame.locator('#'+key).evaluate("(el,n)=>{el.value=n;el.dispatchEvent(new Event('input'))}",value)
    assert frame.evaluate("prefs.framing")==[110,7,-4]
    assert frame.evaluate("document.querySelector('#signDock iframe').contentDocument.querySelector('#scene').style.left")== '57%'
    frame.click('#okLia')
    frame.click('#speed')
    assert frame.evaluate('linked(audio).nominalRate')==1.25
    frame.click('#cc')
    expect(frame.locator('#subtitles')).to_be_hidden()
    frame.click('#cc')
    frame.click('#expand')
    frame.click('#captionStyle')
    frame.click('[data-size=large]')
    frame.click('[data-position=top]')
    frame.click('[data-tone=high]')
    frame.click('[data-page=colors]')
    frame.click('[data-ink="#ffda52"]')
    frame.locator('#backFade').evaluate("el=>{el.value=65;el.dispatchEvent(new Event('input'))}")
    frame.click('#done')
    assert frame.evaluate("deck.dataset.captionPosition==='top' && deck.dataset.captionSize==='large' && prefs['iguide.libras.captionStyle'].fade===65")
    frame.click('#play')
    frame.wait_for_function('audio.currentTime>10 && !audio.paused',timeout=30000)
    frame.wait_for_function("deck.classList.contains('quiet')",timeout=18000)
    page.mouse.click(185,360)
    frame.wait_for_function("!deck.classList.contains('quiet')")
    frame.locator('#expand').evaluate('el=>el.click()')
    frame.click('button[aria-label="Fechar Libras"]')
    expect(page.get_by_text('Libras com Lia')).to_be_visible()
    click('Voltar')
    print('OK: pausa, salto, velocidade, CC, estilo, tela cheia, retorno',flush=True)
    click('Explorar')
    click('AABB Cabrobó')
    click('Libras com Lia')
    frame=player()
    assert frame.evaluate("!track && $('#transport').hidden")
    assert frame.evaluate('prefs.framing')==[110,7,-4]
    assert frame.evaluate("prefs['iguide.libras.captionStyle'].ink==='#ffda52'")
    frame.click('button[aria-label="Fechar Libras"]')
    click('Voltar')
    page.get_by_label('Acessibilidade',exact=True).click()
    click('Desativar acessibilidade')
    click('AABB Cabrobó')
    expect(page.get_by_text('Libras com Lia')).to_have_count(0)
    assert not errors,errors
    print('OK: resumo em Libras, persistência e desativação',flush=True)
    import re
    page=browser.new_page(viewport={'width':390,'height':844},color_scheme='dark',
        geolocation={'latitude':-8.52061,'longitude':-39.30717,'accuracy':5},permissions=['geolocation'])
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.goto(url)
    def by(label):
        page.get_by_label(label,exact=True).first.click()
    click('Ativar acessibilidade')
    by('Próxima história')
    expect(page.get_by_label('A igreja e a cidade, 2 de 13')).to_be_attached()
    by('Acessibilidade')
    click('Alto contraste')
    click('Ampliar texto')
    click('Concluir')
    page.reload()
    by('Acessibilidade')
    expect(page.get_by_text('Usar contraste padrão')).to_be_visible()
    expect(page.get_by_text('Usar texto padrão')).to_be_visible()
    click('Concluir')
    page.get_by_label('Buscar lugares e histórias').fill('matriz')
    click('A igreja e a cidade')
    by('Ouvir história')
    by('Minimizar player')
    click('Mapa')
    by('Ampliar mapa')
    expect(page.get_by_text('200%',exact=True)).to_be_visible()
    elapsed=page.get_by_text(re.compile(r'^0:(?:0[4-9]|[1-5]\d) ·'))
    expect(elapsed).to_be_visible(timeout=10000)
    by('Pausar história')
    position=elapsed.inner_text().split(' ·')[0]
    page.get_by_label('Expandir player',exact=False).first.click()
    click('Voltar')
    click('Explorar')
    click('A igreja e a cidade')
    expect(page.get_by_text(position,exact=True)).to_be_visible()
    click('Voltar')
    click('Ativar guia')
    expect(page.get_by_text('História descoberta')).to_be_visible()
    click('Parar guia')
    assert not errors,errors
    print('OK: busca, contraste persistente, mapa, miniplayer, retomada e GPS simulado',flush=True)
    browser.close()
server.shutdown()
