// On-device generation only. Network traffic is limited to static model/runtime
// assets. One engine serves both robots, with explicit history per request.
const url='https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf';
const bytes=491400032;
let engine,releaseTimer;
let queue=Promise.resolve();
export class SetupError extends Error {}
export const downloadNote='Open questions use on-device AI. First use may download 491 MB once. Choose “Guide only” to skip.';

function clean(text){
  return text.replace(/<\|[^>]*\|>/g,'').trim().slice(0,720);
}
async function nativeReply(messages,signal,progress){
  const api=globalThis.LanguageModel;
  if(!api?.availability)return;
  let session;
  try{
    const options={expectedOutputs:[{type:'text',languages:['en']}]};
    if(await api.availability(options)!=='available')return;
    signal.throwIfAborted();
    progress('Thinking on device…');
    session=await api.create({...options,signal,initialPrompts:messages.slice(0,-1)});
    return clean(await session.prompt(messages.at(-1).content,{signal}));
  }catch{
    signal.throwIfAborted();
  }finally{session?.destroy();}
}

async function load(signal,progress){
  if(engine)return engine;
  if(!navigator.storage?.getDirectory||!globalThis.Worker)throw new SetupError('This browser lacks local model storage.');
  const {Wllama}=await import('./vendor/wllama/esm/index.min.js');
  const wasm=new URL('./vendor/wllama/esm/single-thread/wllama.wasm',import.meta.url);
  const llm=new Wllama({'single-thread/wllama.wasm':wasm.href},{suppressNativeLog:true});
  try{
    signal.throwIfAborted();
    const cached=(await llm.modelManager.getModels()).find(m=>m.url===url&&m.size===bytes);
    let model=cached;
    if(!cached){
      if(!navigator.onLine)throw new SetupError('Connect once to install offline AI.');
      if(navigator.connection?.saveData||navigator.connection?.type==='cellular'){
        throw new SetupError('Use Wi-Fi with Data Saver off for the first AI download.');
      }
      const estimate=await navigator.storage.estimate?.();
      if(estimate&&estimate.quota-estimate.usage<bytes*1.1)throw new SetupError('Not enough storage for offline AI.');
      progress('Downloading offline AI · 491 MB');
      signal.throwIfAborted();
      let percent=0;
      model=await llm.modelManager.downloadModel(url,{signal,progressCallback:({loaded})=>{
        const next=Math.floor(100*loaded/bytes);
        if(next!==percent){percent=next;progress('Offline AI · '+percent+'% of 491 MB');}
      }}).catch(()=>{
        signal.throwIfAborted();
        throw new SetupError('AI download interrupted. Ask again to retry on a stable connection.');
      });
    }
    if(model.size!==bytes)throw new SetupError('Incomplete AI download. Ask again to retry.');
    progress('Starting offline AI…');
    signal.throwIfAborted();
    await llm.loadModel(await model.open(),{n_threads:1,n_ctx:2048,n_batch:128});
    engine=llm;
    return llm;
  }catch(error){
    await llm.exit().catch(()=>{});
    throw error;
  }
}

// The small CPU model tends to repeat the last assistant message. Give it a
// short transcript and make the new question explicit. Native models receive
// the original turns.
export function compactChat(messages){
  if(messages.length<=2)return messages;
  const context=messages.slice(1,-1).slice(-4).map(({role,content})=>{
    const summary=content.length>112?content.slice(0,109)+'…':content;
    return (role==='user'?'Visitor: ':'Robot: ')+summary;
  }).join('\n');
  return [messages[0],{role:'user',content:context+'\nAnswer this new question: '+messages.at(-1).content}];
}

export function offlineReply({prompt,text,history,signal,progress,partial}){
  const recent=history.slice(-6).map(({role,content})=>({role,content:clean(content).slice(0,220)}));
  while(recent.length&&recent[0].role!=='user')recent.shift();
  const messages=[{role:'system',content:prompt},...recent,{role:'user',content:clean(text)}];
  const run=async()=>{
    signal.throwIfAborted();
    const answer=await nativeReply(messages,signal,progress);
    if(answer)return answer;
    clearTimeout(releaseTimer);
    const llm=await load(signal,progress);
    try{
      signal.throwIfAborted();
      progress('Thinking on device…');
      let last=0;
      const reply=await llm.createChatCompletion(compactChat(messages),{
        nPredict:96,abortSignal:signal,useCache:true,
        sampling:{temp:.55,top_p:.88,penalty_repeat:1.12},
        onNewToken:(_,piece,line)=>{
          if(performance.now()-last>90&&!signal.aborted){partial(clean(line));last=performance.now();}
        }
      });
      const result=clean(reply);
      if(!result)signal.throwIfAborted();
      if(!result)throw Error('No response.');
      return result;
    }finally{
      // Free working memory after inactivity. The browser keeps the model on disk.
      releaseTimer=setTimeout(()=>{engine=null;llm.exit().catch(()=>{});},180000);
    }
  };
  const next=queue.then(run);
  queue=next.catch(()=>{});
  return next;
}
