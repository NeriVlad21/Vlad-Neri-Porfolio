import test from 'node:test';
import assert from 'node:assert/strict';
import {hypothetical,interview,negative,order,robotPrompt} from '../public/assets/robot-guide.js';
import {robotReply} from '../public/assets/robot-chat.js';
import {interpret} from '../public/assets/crew.js';
import {PROJECTS} from '../public/assets/portfolio-logic.js';

test('Crew interview follow-ups are scoped to the robot and grounded in actual work',()=>{
  const a={},b={};
  assert.match(interview('why should we hire vlad?',a,'mango'),/Jonathan Photography/);
  assert.match(interview('how about teamwork?',b,'pixel'),/PennyWise/);
  assert.match(interview('can you give me an example?',a,'mango'),/90%/);
  assert.match(interview('tell me more',b,'pixel'),/U-Eat/);
  assert.match(interview('is he available for an internship?',a,'mango'),/500-hour/);
  assert.match(interview('what salary does he expect?',a,'mango'),/open contact/);
  assert.match(interview('what is his biggest weakness?',a,'mango'),/open contact/);
  assert.equal(interview('what else?',a,'mango'),undefined);
  assert.match(interview('what languages does he code in?',b,'pixel'),/Python/);
});

test('Hypotheticals, interview questions and instructions are distinct',()=>{
  assert.equal(order('please open projects'),true);
  assert.equal(order('can you play memory?'),true);
  assert.equal(order('when can he start work?'),false);
  assert.equal(negative("don't open games"),true);
  assert.equal(hypothetical('what if we could fly to saturn on a mango?'),true);
  assert.match(robotPrompt('pixel',PROJECTS,null,'Saturn','Nova','hi'),/PIXEL.*\n.*Saturn/);
  assert.match(robotPrompt('mango',PROJECTS,null,'Mars','','hi'),/You are VLD-01/);
  assert.equal(interpret('could you recommend a movie?',{},{projects:PROJECTS,apps:[]}),undefined);
});

test('Auto skips downloadable models, keeps private turns local and handles service outages',async t=>{
  let downloads=0;
  const requests=[];
  const prev=globalThis.LanguageModel;
  t.after(()=>{if(prev)globalThis.LanguageModel=prev;else delete globalThis.LanguageModel;});
  globalThis.LanguageModel={availability:async()=>'downloadable',create:()=>{downloads++;}};
  t.mock.method(globalThis,'fetch',async(url,options)=>{
    requests.push({url,body:JSON.parse(options.body)});
    return requests.length===1?Response.json({reply:'Try Saturn.'}):new Response('',{status:429});
  });
  const input={mode:'auto',text:'Which planet next?',signal:new AbortController().signal,
    history:[{role:'user',content:'private'}],turns:[{role:'user',content:'I like rings'}],
    context:{page:'desk-pixel',lastTopic:'Earth'}};
  assert.equal((await robotReply(input)).reply,'Try Saturn.');
  assert.equal(requests[0].url,'https://vlad-r2d2-chat.mereziko.workers.dev');
  assert.deepEqual(requests[0].body.history,input.turns);
  assert.equal(requests[0].body.context.page,'desk-pixel');
  assert.equal((await robotReply(input)).source,'fallback');
  for(const mode of ['device','guide'])assert.equal((await robotReply({...input,mode})).source,'fallback');
  assert.equal(requests.length,2);
  assert.equal(downloads,0);
});

test('Available browser AI runs automatically with recent history, no network or shared session',async t=>{
  const prev=globalThis.LanguageModel;
  t.after(()=>{if(prev)globalThis.LanguageModel=prev;else delete globalThis.LanguageModel;});
  let destroyed=false;
  globalThis.LanguageModel={
    availability:async()=>'available',
    create:async({initialPrompts})=>{
      assert.deepEqual(initialPrompts.map(m=>m.content),['PIXEL','I like planets','Which ones?']);
      return {prompt:async text=>'Reply to '+text,destroy(){destroyed=true;}};
    }
  };
  const controller=new AbortController();
  const input={mode:'auto',turns:[],prompt:'PIXEL',history:[{role:'assistant',content:'Welcome'},{role:'user',content:'I like planets'},{role:'assistant',content:'Which ones?'}],text:'Saturn',signal:controller.signal,progress:()=>{}};
  assert.deepEqual(await robotReply(input),{reply:'Reply to Saturn',source:'device'});
  assert.ok(destroyed);
  controller.abort();
  await assert.rejects(robotReply(input),{name:'AbortError'});
});
