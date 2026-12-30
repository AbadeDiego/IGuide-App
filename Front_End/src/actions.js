export function normalize(text){
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
}
export function matches(story,query){
  const words=normalize([story.title,story.name,story.category].join(' '));
  return normalize(query).split(' ').every(term=>words.includes(term));
}
export function command(text){
  const value=normalize(text).replace(/^(?:abrir|abra|mostrar|mostre|ir para|ver) (?:o |a |os |as )?/,'');
  for(const [action,pattern] of Object.entries({
    explore:/^(explorar|inicio|historias)$/,map:/^mapa$/,saved:/^(salvos|favoritos|minhas historias)$/,
    guide:/^(guia|meu guia)$/,play:/^(ouvir|retomar|continuar|reproduzir|tocar)( a)?( historia)?$/,
    pause:/^(pausa|pausar|pare|parar)( a)?( historia)?$/,lia:/^(lia|libras|libras com lia)$/,
    forward:/^avanc(ar|a)( (10|dez)( segundos)?)?$/,rewind:/^(voltar|retroceder) (10|dez)( segundos)?$/,
    close:/^(voltar|fechar)$/,save:/^(salvar|favoritar)$/,captions:/^(mostrar |ativar )?legendas$/
  }))if(pattern.test(value))return {action};
  return {action:'search',query:value.replace(/^(buscar|procurar|ouvir|pesquisar) (por |a |o )?/,'')};
}
export function parseIds(raw){
  try{
    const values=JSON.parse(raw);
    if(Array.isArray(values))return [...new Set(values.filter(id=>typeof id==='string'&&/^[a-z0-9-]{1,80}$/.test(id)))];
  }catch{}
  return [];
}
export function resumeTime(value,duration){
  const t=Number(value);
  return Number.isFinite(t)&&t>=2&&t<duration-1?t:0;
}
