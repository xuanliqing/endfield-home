import {mkdir,readFile,copyFile,readdir,lstat} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
process.chdir(fileURLToPath(new URL('..',import.meta.url)));
const {version}=JSON.parse(await readFile('manifest.json','utf8'));
const destination='build/extension';
const files=['manifest.json','index.html','style.css','terminal.css','terminal.js','mail.js','motion.js','parallax.js','small.css','tools.css','area.js','map.js','location.js','home.js','model.js','icons.js',
 'organizer.js','wallpaper.css','wallpaper.js','scenery.js','relief.js','assets/official/wuling-qhd.jpg','assets/official/industry-4k.jpg',
 'lib/LICENSES.txt','lib/vector.js','assets/mark.svg','assets/grain.svg','assets/official/SOURCES.txt',
 ...['outpost.jpg','orbit.jpg','wordmark.png','admin.png','festival-f.jpg','festival-m.jpg','frontier.jpg','operators.jpg','industry.jpg','wuling.jpg','perlica.png','chen.png','laevatain.png','yvonne.png'].map(file=>'assets/official/'+file),
 ...[16,32,48,128].map(n=>'assets/mark'+n+'.png'),
 ...[13720,13721].flatMap(x=>[6693,6694].map(y=>'assets/bund/'+x+'-'+y+'.pbf'))];
await mkdir(destination,{recursive:true});
for(const f of files){
 const out=path.join(destination,f);
 await mkdir(path.dirname(out),{recursive:true});
 await copyFile(f==='manifest.json'?f:'site/'+f,out);
}
for(const f of await readdir(destination,{recursive:true})){
 const info=await lstat(path.join(destination,f));
 if(!info.isDirectory()&&!files.includes(f.replaceAll('\\','/')))throw Error('Unexpected build file: '+f);
}
const zip='endfield-home-v'+version+'.zip';
if(process.platform==='win32'){
 const script=`
 $ErrorActionPreference='Stop'
 Add-Type -AssemblyName System.IO.Compression
 Add-Type -AssemblyName System.IO.Compression.FileSystem
 $source=(Resolve-Path -LiteralPath 'build/extension').Path
 $target=Join-Path (Get-Location) $env:ARCHIVE_NAME
 $stage=$target+'.'+[guid]::NewGuid()+'.tmp'
 $writer=[IO.Compression.ZipFile]::Open($stage,[IO.Compression.ZipArchiveMode]::Create)
 try{
   foreach($relative in $env:EXTENSION_FILES.Split('|')){
     $file=Join-Path $source $relative
     [void][IO.Compression.ZipFileExtensions]::CreateEntryFromFile($writer,$file,$relative,[IO.Compression.CompressionLevel]::Optimal)
   }
 }finally{$writer.Dispose()}
 $reader=[IO.Compression.ZipFile]::OpenRead($stage)
 try{
   if(!$reader.GetEntry('manifest.json') -or $reader.Entries.Count -ne [int]$env:EXPECTED_COUNT){throw 'Unexpected package layout'}
 }finally{$reader.Dispose()}
 [IO.File]::Copy($stage,$target,$true)
 [IO.File]::Delete($stage)`;
 execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{windowsHide:true,env:{...process.env,ARCHIVE_NAME:zip,EXPECTED_COUNT:String(files.length),EXTENSION_FILES:files.join('|')}});
}else{
 execFileSync('zip',['-q','-X',path.resolve(zip),...files],{cwd:destination});
}
console.log(destination+' | '+zip+' | '+files.length+' files');
