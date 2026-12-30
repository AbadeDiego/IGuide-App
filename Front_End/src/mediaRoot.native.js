import {Platform} from 'react-native';
import {Paths} from 'expo-file-system';
export const mediaRoot=Platform.OS==='android'?'file:///android_asset/lia/':Paths.bundle.uri.replace(/\/?$/,'/')+'lia/';
