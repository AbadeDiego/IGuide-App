import React,{forwardRef,useImperativeHandle,useRef} from 'react';
import {mediaRoot as directory} from './mediaRoot';
import {WebView} from 'react-native-webview';
const idle={uri:directory+'idle.html'};
const player={uri:directory+'index.html'};
export const LiaFrame=forwardRef(function LiaFrame({active,receive,fail,lost},ref){
  const source=active?player:idle;
  const web=useRef(null);
  useImperativeHandle(ref,()=>({
    send(value){
      web.current?.injectJavaScript('window.liaCommand?.('+JSON.stringify(value)+');true;');
    },
  }),[]);
  return <WebView ref={web} style={{flex:1}} source={source} originWhitelist={['file://*','about:*']}
    onShouldStartLoadWithRequest={({url})=>url===source.uri||url==='about:srcdoc'||url==='about:blank'}
    allowingReadAccessToURL={directory} allowFileAccess={false} allowFileAccessFromFileURLs={false}
    allowUniversalAccessFromFileURLs={false} javaScriptEnabled allowsInlineMediaPlayback
    mediaPlaybackRequiresUserAction={false} javaScriptCanOpenWindowsAutomatically={false}
    mixedContentMode="never" scrollEnabled={false} bounces={false}
    onRenderProcessGone={lost} onContentProcessDidTerminate={lost} onError={fail}
    onMessage={({nativeEvent})=>{
      try{receive(JSON.parse(nativeEvent.data))}catch{fail()}
    }}/>;
});
