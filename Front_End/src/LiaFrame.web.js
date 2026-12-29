import React,{forwardRef,useEffect,useImperativeHandle,useRef} from 'react';

export const LiaFrame=forwardRef(function LiaFrame({receive,fail},ref){
  const frame=useRef(null);
  useImperativeHandle(ref,()=>({send(data){frame.current?.contentWindow.postMessage(data,location.origin)}}),[]);
  useEffect(()=>{
    function message(event){
      if(event.origin===location.origin && event.source===frame.current?.contentWindow)receive(event.data);
    }
    window.addEventListener('message',message);
    return ()=>window.removeEventListener('message',message);
  },[receive]);
  return <iframe ref={frame} title="Lia · Libras" src="/lia/index.html" allow="autoplay"
    style={{flex:1,width:'100%',border:0}} onLoad={()=>receive({type:'boot'})} onError={fail}/>;
});
