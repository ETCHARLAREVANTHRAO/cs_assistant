// One dedicated worker per run. The guest gets no browser bindings.
import variant from '@jitl/quickjs-singlefile-browser-release-sync'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import initSqlJs from 'sql.js'
import wasmURL from 'sql.js/dist/sql-wasm.wasm?url'
import skulpt from 'skulpt/dist/skulpt.min.js?raw'
import pythonLibrary from 'skulpt/dist/skulpt-stdlib.js?raw'
import { runPython } from './pythonGuest'

async function javascript(source:string){
  const module=await newQuickJSWASMModuleFromVariant(variant)
  const runtime=module.newRuntime()
  runtime.setMemoryLimit(16*1024*1024)
  runtime.setMaxStackSize(256*1024)
  const deadline=Date.now()+1500
  runtime.setInterruptHandler(()=>Date.now()>deadline)
  const vm=runtime.newContext()
  let output=''
  try{
    const print=vm.newFunction('print',arg=>{
      if(output.length<12000)output+=(vm.getString(arg)+'\n').slice(0,12000-output.length)
    })
    vm.setProp(vm.global,'print',print)
    print.dispose()
    const result=vm.evalCode("const console = { log: (...items) => print(items.map(x => typeof x === 'object' ? JSON.stringify(x) : String(x)).join(' ')) };\n"+source)
    if(result.error){
      const message=vm.getString(result.error)
      result.error.dispose()
      throw new Error(message)
    }
    result.value.dispose()
    return output||'Completed. Use console.log to display a value.'
  }finally{
    vm.dispose()
    runtime.dispose()
  }
}

async function sql(source:string){
  const SQL=await initSqlJs({locateFile:()=>wasmURL})
  const db=new SQL.Database()
  let out=''
  try{
    db.run('PRAGMA max_page_count=2048; PRAGMA temp_store=MEMORY;')
    for(const statement of db.iterateStatements(source)){
      const cols=statement.getColumnNames()
      if(cols.length)out+=cols.join('  |  ')+'\n'
      while(statement.step()){
        out+=statement.get().join('  |  ')+'\n'
        if(out.length>12000)return out.slice(0,12000)
      }
    }
    return out||'Statement completed.'
  }finally{db.close()}
}

self.onmessage=async ({data})=>{
  try{
    if (typeof data.source !== 'string' || data.source.length > 20000) throw new Error('Invalid program size.')
    const output=await (data.language==='sql'?sql(data.source):
      data.language==='python'?runPython(data.source, skulpt, pythonLibrary):javascript(data.source))
    self.postMessage({output})
  }catch(e){self.postMessage({error:String(e).slice(0,12000)})}
}
