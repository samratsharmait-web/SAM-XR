import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const python=path.join(root,'backend','venv',process.platform==='win32'?'Scripts/python.exe':'bin/python');
if(!existsSync(python)){console.error('Create backend/venv and install backend/requirements.txt first.');process.exit(1);}
const api=spawn(python,['-m','uvicorn','app.main:app','--host','127.0.0.1','--port','8000','--no-access-log'],{cwd:path.join(root,'backend'),stdio:'inherit'});
const ui=spawn(process.execPath,[path.join(root,'frontend/node_modules/vite/bin/vite.js'),...process.argv.slice(2)],{cwd:path.join(root,'frontend'),stdio:'inherit'});
let stopped=false;
function stop(code=0){if(stopped)return;stopped=true;api.kill();ui.kill();process.exitCode=code;}
for(const child of [api,ui]){child.on('error',e=>{console.error(e.message);stop(1);});child.on('exit',code=>stop(code||0));}
process.on('SIGTERM',()=>stop());process.on('SIGINT',()=>stop());
