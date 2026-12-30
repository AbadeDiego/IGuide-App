import {mediaRoot} from './mediaRoot';
import {descriptions} from './descriptions';
const media = {
  'matriz': { photo: require('../assets/matriz.jpg'), audio: {uri:mediaRoot+'matriz.mp3'} },
  'ponte': { photo: require('../assets/ponte.jpg'), audio: {uri:mediaRoot+'ponte.mp3'} },
  'morro': { photo: require('../assets/morro.jpg'), audio: {uri:mediaRoot+'morro.mp3'} },
  'padre-cicero': { photo: require('../assets/padre-cicero.jpg'), audio: {uri:mediaRoot+'padre-cicero.mp3'} },
  'ilha-assuncao': { photo: require('../assets/ilha-assuncao.jpg'), audio: {uri:mediaRoot+'ilha-assuncao.mp3'} },
  'captacao-eixo-norte': { photo: require('../assets/captacao-eixo-norte.jpg'), audio: {uri:mediaRoot+'captacao-eixo-norte.mp3'} },
  'arquipelago': { photo: require('../assets/arquipelago.jpg'), audio: {uri:mediaRoot+'arquipelago.mp3'} },
  'morro-sao-jose': { photo: require('../assets/morro-sao-jose.jpg'), audio: {uri:mediaRoot+'morro-sao-jose.mp3'} },
  'espaco-gaviao': { photo: require('../assets/espaco-gaviao.jpg'), audio: {uri:mediaRoot+'espaco-gaviao.mp3'} },
  'maria-helloa': { photo: require('../assets/maria-helloa.jpg'), audio: {uri:mediaRoot+'maria-helloa.mp3'} },
  'ilha-do-sol': { photo: require('../assets/ilha-do-sol.jpg'), audio: {uri:mediaRoot+'ilha-do-sol.mp3'} },
  'nova-geracao': { photo: require('../assets/nova-geracao.jpg'), audio: {uri:mediaRoot+'nova-geracao.mp3'} },
  'balneario-dg': { photo: require('../assets/balneario-dg.jpg'), audio: {uri:mediaRoot+'balneario-dg.mp3'} }
};

export function withMedia(stories) {
  return stories.map(story => ({ ...story, ...media[story.id], photoDescription: descriptions[story.id] || story.photoDescription }));
}
