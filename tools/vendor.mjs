import {build} from 'esbuild';
import {writeFile,readFile,readdir} from 'node:fs/promises';
await build({stdin:{contents:"export {VectorTile} from '@mapbox/vector-tile'; export {default as Pbf} from 'pbf';",resolveDir:process.cwd()},bundle:true,format:'esm',outfile:'site/lib/vector.js',platform:'browser',minify:true});
let licenses=[];
for (const name of ['@mapbox/vector-tile','@mapbox/point-geometry','pbf']){
 const d='node_modules/'+name+'/';
 const file=(await readdir(d)).find(n=>/^LICENSE/i.test(n));
 licenses.push(name+'\n'+await readFile(d+file,'utf8'));
}
await writeFile('site/lib/LICENSES.txt',licenses.join('\n\n'));
