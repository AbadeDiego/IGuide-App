import React,{forwardRef,useImperativeHandle,useRef} from 'react';
import {Platform} from 'react-native';
import {Paths} from 'expo-file-system';
import {WebView} from 'react-native-webview';

const directory=Platform.OS==='android'?'file:///android_asset/lia/':Paths.bundle.uri.replace(/\/?$/,'/')+'lia/';
const source={uri:directory+'index.html'};
export const LiaFrame=forwardRef(function LiaFrame({receive,fail},ref){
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
    onRenderProcessGone={fail} onContentProcessDidTerminate={fail} onError={fail}
    onMessage={({nativeEvent})=>{
      try{receive(JSON.parse(nativeEvent.data))}catch{fail()}
    }}/>;
});
