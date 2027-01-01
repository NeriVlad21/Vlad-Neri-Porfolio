import {fetchWorkerTurn} from './mascot.js';
import {guideConversation} from './crew-conversation.js?v=17';

// Both robots share one Worker quota. The Worker currently translates an
// upstream rejection to 502 and returns 429 for its own per-visitor limit.
let resumeAt=0;
async function requestChat(url,options,signal){
  const response=await fetch(url,{
    ...options,signal:AbortSignal.any?AbortSignal.any([signal,options.signal]):options.signal
  });
  if(response.status===429||response.status>=500){
    const seconds=Number(response.headers.get('Retry-After'));
    const wait=seconds>0?seconds:response.status===429?60:30;
    resumeAt=Math.max(resumeAt,Date.now()+wait*1000);
  }
  return response;
}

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
  const online=(mode==='auto'||mode==='online')&&globalThis.navigator?.onLine!==false&&Date.now()>=resumeAt;
  const result=await fetchWorkerTurn(text,turns,{
    ...(online?{}:{apiUrl:''}),context,timeoutMs:8500,
    fetchImpl:(url,options)=>requestChat(url,options,signal)
  });
  signal.throwIfAborted();
  if(result.source==='fallback'){
    if(mode==='online'){
      const reply=await readyBrowserReply(input);
      signal.throwIfAborted();
      if(reply)return {reply,source:'device'};
    }
    const reply=guideConversation(input,result.topic);
    if(reply)return {reply,source:'fallback',pendingOffer:null};
  }
  return result;
}
