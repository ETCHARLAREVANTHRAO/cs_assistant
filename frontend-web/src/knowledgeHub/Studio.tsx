import { useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import { base, Icon, Pending, useHub } from './shared'
import type { Saved } from './Activities'

function Editor({slug,sample}:{slug:string;sample:string}){
  const [sources,setSources]=useState({javascript:sample,sql:'CREATE TABLE scores (name TEXT, score INTEGER);\nINSERT INTO scores VALUES (\'Ada\', 84), (\'Lin\', 91);\nSELECT * FROM scores ORDER BY score DESC;'})
  const [language,setLanguage]=useState<keyof typeof sources>('javascript')
  const [output,setOutput]=useState('')
  const [status,setStatus]=useState('')
  const [running,setRunning]=useState(false)
  const worker=useRef<Worker|null>(null)
  const timeout=useRef<number|undefined>(undefined)
  const files=useHub<Saved[]>('/coding/files?slug='+slug)
  const source=sources[language]
  function cleanup(){
    worker.current?.terminate()
    worker.current=null
    clearTimeout(timeout.current)
  }
  useEffect(()=>cleanup,[])
  function stop(message:string){
    cleanup()
    setRunning(false);setOutput(message)
  }
  function run(){
    cleanup();setOutput('Running…');setRunning(true)
    try{
      const w=new Worker(new URL('./runner.worker.ts',import.meta.url),{type:'module'})
      worker.current=w
      w.onmessage=({data})=>{
        stop(data.error||data.output)
        if(!data.error)api.post(base+'/me/learning-events',{slug,event:'code',event_id:crypto.randomUUID()})
          .then(()=>window.dispatchEvent(new Event('hub-progress'))).catch(()=>setStatus('Could not record this run.'))
      }
      w.onerror=()=>stop('Runtime unavailable. Check the connection and try again.')
      timeout.current=window.setTimeout(()=>stop('Stopped after five seconds.'),5000)
      w.postMessage({language,source})
    }catch{stop('Runtime unavailable in this browser.')}
  }
  async function save(){
    try{
      await api.post(base+'/coding/files',{slug,title:slug+(language==='sql'?'.sql':'.js'),body:source,tags:[language]})
      files.retry();setStatus('Snapshot saved to My Learning.')
    }catch{setStatus('Could not save this file.')}
  }
  return <section className="kha kh-stack">
    <div className="kh-card kh-stack">
      <div className="kh-between"><h3 className="kh-title">Coding Studio</h3>
        <select className="kh-input" aria-label="Language" disabled={running} value={language} onChange={e=>{setLanguage(e.target.value==='sql'?'sql':'javascript');setOutput('')}}>
          <option value="javascript">JavaScript</option><option value="sql">SQL · SQLite</option>
        </select></div>
      <p className="kh-desc">Each run starts fresh in your browser. Save a snapshot to keep your code across devices.</p>
      <textarea className="kha-editor" aria-label="Code editor" value={source} spellCheck={false} autoCapitalize="off" rows={Math.min(22,Math.max(11,source.split('\n').length+1))} maxLength={20000} onChange={e=>setSources({...sources,[language]:e.target.value})}/>
      <div className="kha-row"><button className="kh-btn" disabled={!source.trim()} onClick={running?()=>stop('Stopped.'):run}><Icon name={running?'stop':'play_arrow'}/>{running?'Stop':'Run code'}</button>
        <button className="kh-btn secondary" disabled={!source.trim()} onClick={save}>Save snapshot</button>
        {language==='javascript'&&<button className="kh-link" onClick={()=>setSources({...sources,javascript:sample})}>Restore example</button>}</div>
      <div className="kh-mono">Console output</div><pre className="kha-output" role="status">{output||'Run the program to see its output.'}</pre>
      {status&&<p role="status">{status}</p>}
    </div>
    {files.data?.map(f=><div className="kh-card kh-between" key={f.id}><strong>{f.title}</strong>
      <button className="kh-link" disabled={running} onClick={()=>{
        const lang=f.tags.includes('sql')?'sql':'javascript'
        setLanguage(lang);setSources({...sources,[lang]:f.body});setOutput('')
      }}>Load snapshot</button></div>)}
  </section>
}

export default function Studio({slug}:{slug:string}){
  const samples=useHub<{source:string;language:string}[]>('/concepts/'+slug+'/code')
  if(!samples.data)return <Pending {...samples}/>
  return <Editor slug={slug} sample={samples.data.find(s=>s.language.toLowerCase()==='javascript')?.source??"console.log('Hello')"} />
}
