import test from 'node:test';
import assert from 'node:assert/strict';
import {hypothetical,interview,negative,order,robotPrompt} from '../public/assets/robot-guide.js';
import {compactChat,offlineReply} from '../public/assets/local-ai.js';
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

test('CPU model sees the latest question separately from a bounded recap',()=>{
  const turns=[{role:'system',content:'PIXEL'},{role:'user',content:'Imagine an ice cream moon.'}];
  assert.deepEqual(compactChat(turns),turns);
  const follow=compactChat([...turns,{role:'assistant',content:'I would taste it. '.repeat(30)},{role:'user',content:'Which flavor?'}]);
  assert.deepEqual(follow[0],turns[0]);
  assert.equal(follow[1].role,'user');
  assert.match(follow[1].content,/ice cream moon/);
  assert.ok(follow[1].content.length<225);
  assert.ok(follow[1].content.endsWith('Which flavor?'));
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
  const input={prompt:'PIXEL',history:[{role:'assistant',content:'Welcome'},{role:'user',content:'I like planets'},{role:'assistant',content:'Which ones?'}],text:'Saturn',signal:controller.signal,progress:()=>{}};
  assert.equal(await offlineReply(input),'Reply to Saturn');
  assert.ok(destroyed);
  controller.abort();
  await assert.rejects(offlineReply(input),{name:'AbortError'});
});
