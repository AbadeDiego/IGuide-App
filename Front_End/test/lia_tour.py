"""Reproduz as narrações offline no Chromium. Execute após npm run lia."""
from json import dumps, loads
from os import getenv
from pathlib import Path
from sys import argv

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
stories = loads((root / 'src/stories.json').read_text(encoding='utf-8'))
ids = [s['id'] for s in stories if s['latitude'] is not None]
if argv[1:]:
    if not set(argv[1:]).issubset(ids):
        raise SystemExit('Use identificadores de histórias narradas.')
    ids = argv[1:]

# O contador é um indicador do avanço do motor. Ele não avalia o conteúdo
# linguístico do sinal nem o instante exato de cada movimento.
monitor = r"""([id,rate]) => {
  const check = window.check = {samples:0, wrongCaption:0, captionDelay:0, outsideCue:0, lead:0, lag:0, withinSecond:0, waitingSamples:0, worstAt:0};
  liaCommand({type:'open',id,rate,time:0});
  let bounds;
  setInterval(()=>{
    const l=linked(audio);
    if(!l || !l.playing)return;
    if(l.waitingForSign)check.waitingSamples++;
    if(audio.paused && !l.waitingForSign)return;
    const time=audio.currentTime;
    const i=Math.max(0,track.findLastIndex(row=>row[0]<=time));
    if(i!==l.index)check.captionDelay=Math.max(check.captionDelay,time-track[i][0]);
    if(track[l.index][1]!==caption.textContent || caption.hidden)check.wrongCaption++;
    const counter=document.querySelector('iframe')?.contentWindow?.vlibras?.countGloss;
    if(counter?.count>0 && counter.max>0){
      if(!bounds){
        let total=0;
        bounds=track.map(row=>total+=row[2].trim().split(/\s+/).length);
      }
      const j=bounds.findIndex(n=>n>=counter.count*bounds.at(-1)/counter.max);
      if(j>=0){
        const delta=Math.max(0,track[j][0]-time,time-(track[j+1]?.[0]??audio.duration));
        check.lead=Math.max(check.lead,track[j][0]-time);
        check.lag=Math.max(check.lag,time-(track[j+1]?.[0]??audio.duration));
        if(delta<1)check.withinSecond++;
        if(delta>check.outsideCue){check.outsideCue=delta;check.worstAt=time}
      }
    }
    check.samples++;
  },25);
}"""

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=getenv('CHROMIUM'), args=[
        '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader',
        '--autoplay-policy=no-user-gesture-required'])
    for story_id in ids:
        context = browser.new_context(viewport={'width':390, 'height':720}, offline=True)
        page = context.new_page()
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        page.on('request', lambda req: errors.append(req.url[:120]) if req.url.startswith('http') else None)
        page.goto((root / 'public/lia/index.html').as_uri())
        page.evaluate(monitor, [story_id, float(getenv('LIA_RATE', '1'))])
        page.wait_for_function('audio.currentTime>=2', timeout=135000)
        page.wait_for_function('linked(audio)?.ended', timeout=215000, polling=500)
        stats = page.evaluate("""()=>({...check,duration:audio.duration,played:audio.currentTime,
            gloss:document.querySelector('iframe').contentWindow.vlibras.countGloss})""")
        print(story_id, dumps(stats), flush=True)
        assert not errors, errors
        assert stats['samples'] > 0 and stats['wrongCaption'] == 0
        assert stats['gloss']['count'] == stats['gloss']['max'] > 0
        assert abs(stats['played'] - stats['duration']) < .1
        assert stats['captionDelay'] < 1 and stats['outsideCue'] < 1, stats
        assert stats['withinSecond'] == stats['samples'], stats
        context.close()
    browser.close()
