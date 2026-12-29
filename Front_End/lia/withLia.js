const {withDangerousMod,withXcodeProject}=require('expo/config-plugins');
const {execFileSync}=require('node:child_process');
const {join}=require('node:path');
const {cpSync,rmSync}=require('node:fs');

module.exports=function withLia(config) {
  let prepared=false;
  for(const platform of ['ios','android']){
    config=withDangerousMod(config,[platform,async mod=>{
      const {projectRoot,platformProjectRoot}=mod.modRequest;
      if(!prepared){
        execFileSync(process.execPath,['lia/build.mjs'],{cwd:projectRoot,stdio:'inherit'});
        prepared=true;
      }
      const folder=join(platformProjectRoot,platform==='ios'?'lia':'app/src/main/assets/lia');
      rmSync(folder,{recursive:true,force:true});
      cpSync(join(projectRoot,'public/lia'),folder,{recursive:true});
      return mod;
    }]);
  }
  return withXcodeProject(config,mod=>{
    const project=mod.modResults;
    if(!project.hasFile('lia')){
      const file=project.addResourceFile('lia',{lastKnownFileType:'folder',target:project.getFirstTarget().uuid},project.getFirstProject().firstProject.mainGroup);
      const entry=project.pbxFileReferenceSection()[file.fileRef];
      delete entry.explicitFileType;
      delete entry.fileEncoding;
    }
    return mod;
  });
};
