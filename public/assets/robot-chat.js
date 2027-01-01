import {fetchWorkerTurn} from './mascot.js';

// Never create a session in the "downloadable" or "downloading" states.
async function readyBrowserReply({prompt,text,history,signal}){
  const api=globalThis.LanguageModel;
  if(!api?.availability)return;
  const options={expectedOutputs:[{type:'text',languages:['en']}]};
  let session;
  try{
    if(await api.availability(options)!=='available')return;
    signal.throwIfAborted();
    const recent=history.slice(-6);
    while(recent.length&&recent[0].role!=='user')recent.shift();
    const deadline=AbortSignal.any([signal,AbortSignal.timeout(10000)]);
    session=await api.create({...options,signal:deadline,initialPrompts:[
      {role:'system',content:prompt},...recent
    ]});
    const reply=await session.prompt(text,{signal:deadline});
    return reply.trim().slice(0,900);
  }catch{
    signal.throwIfAborted();
  }finally{session?.destroy();}
}

export async function robotReply(input){
  const {mode,text,signal,turns,context}=input;
  signal.throwIfAborted();
  if(mode==='auto'||mode==='device'){
    const reply=await readyBrowserReply(input);
    signal.throwIfAborted();
    if(reply)return {reply,source:'device'};
  }
  // Only previous successful online exchanges belong in a cloud request.
  // Never forward the visible transcript or any private on-device conversation.
  const online=(mode==='auto'||mode==='online')&&globalThis.navigator?.onLine!==false;
  const result=await fetchWorkerTurn(text,turns,{
    ...(online?{}:{apiUrl:''}),context,timeoutMs:8500,
    fetchImpl:(url,options)=>fetch(url,{
      ...options,signal:AbortSignal.any?AbortSignal.any([signal,options.signal]):options.signal
    })
  });
  signal.throwIfAborted();
  return result;
}
