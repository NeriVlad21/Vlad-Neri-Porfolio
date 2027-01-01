import test from 'node:test';
import assert from 'node:assert/strict';
import {hypothetical,interview,negative,order,projectAnswer,robotPrompt} from '../public/assets/robot-guide.js';
import {guideConversation} from '../public/assets/crew-conversation.js';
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

test('Recruiters can ask for evidence, compare projects and follow up without AI',()=>{
  const memory={};
  const ask=q=>projectAnswer(q,memory,PROJECTS,'pixel');
  assert.match(ask('is vlad a fit for an android internship?'),/U-Eat/);
  assert.match(ask('what evidence do you have?'),/50 users/);
  assert.match(ask('what should i ask him?'),/How did you separate/);
  assert.match(ask('what about machine learning?'),/FSLAMES/);
  assert.equal(ask('what salary for a mobile role?'),undefined);
  assert.match(ask('compare fslames and pennywise'),/FSLAMES.*\nPennyWise/);
});

test('Local guide continues earlier questions and remembers preferences in this transcript',()=>{
  const history=[];
  function ask(text,page='desk-pixel'){
    const reply=guideConversation({text,history,context:{page}},'unclear');
    history.push({role:'user',content:text},{role:'assistant',content:reply});
    return reply;
  }
  assert.match(ask('Imagine the moon was made of ice cream. What would you do?'),/landing map/);
  assert.match(ask('Which flavor?'),/Mint chocolate/);
  assert.match(ask('Would it melt in sunlight?'),/vapor/);
  assert.match(ask('Tell me about Saturn'),/rings/);
  assert.match(ask('Tell me more'),/particles orbit faster/);
  ask('My favorite color is blue.');
  assert.match(ask('What is my favorite color?'),/blue/);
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
  assert.match((await robotReply({...input,text:'Explain black holes'})).reply,/event horizon/);
  for(const mode of ['device','guide'])assert.equal((await robotReply({...input,mode})).source,'fallback');
  assert.equal(requests.length,2);
  assert.equal(downloads,0);
});

test('Both robots wait out quota and upstream failures and recover on the next question',async t=>{
  let now=1000000,calls=0;
  t.mock.method(Date,'now',()=>now);
  t.mock.method(globalThis,'fetch',async()=>{
    calls++;
    if(calls===1)return new Response('',{status:502});
    if(calls===2)return new Response('',{status:429,headers:{'Retry-After':'90'}});
    return Response.json({reply:'Back online.'});
  });
  const {robotReply:request}=await import('../public/assets/robot-chat.js?quota-test');
  const ask=page=>request({context:{page},mode:'auto',text:'Explain orbits',history:[],turns:[],signal:new AbortController().signal});
  assert.match((await ask('desk-pixel')).reply,/Astronauts/);
  now+=29000;
  assert.equal((await ask('desk-mango')).source,'fallback');
  assert.equal(calls,1);
  now+=1000;
  await ask('desk-pixel');
  now+=89000;
  await ask('desk-mango');
  assert.equal(calls,2);
  now+=1000;
  assert.equal((await ask('desk-pixel')).reply,'Back online.');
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
