export function viewport(zoom,x,y,width,height){
  const level=Math.max(1,Math.min(5,zoom));
  const offset=(value,size)=>Math.min(0,Math.max(value,(1-level)*size));
  return {zoom:level,x:offset(x,width),y:offset(y,height)};
}
export function zoomAt(view,zoom,width,height,x=width/2,y=height/2){
  const factor=Math.max(1,Math.min(5,zoom))/view.zoom;
  return viewport(zoom,x-(x-view.x)*factor,y-(y-view.y)*factor,width,height);
}
