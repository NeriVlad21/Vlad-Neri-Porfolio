import test from 'node:test';
import assert from 'node:assert/strict';
import {submitInquiryRequest, CONTACT_WORKER_ENDPOINT} from '../public/assets/portfolio-logic.js';
const fields={name:'Contact test',email:'mereziko@gmail.com',message:'Testing contact delivery behavior',type:'Freelance project'};
test('contact targets Vlad and includes reply-to information',async()=>{
  let request;
  const result=await submitInquiryRequest(fields,{fetchImpl:async(url,options)=>{request={url,body:Object.fromEntries(new URLSearchParams(options.body)),headers:options.headers};return {ok:true,json:async()=>({success:'true',message:'Email submitted'})};}});
  assert.equal(request.url,'https://formsubmit.co/ajax/mereziko@gmail.com');
  assert.equal(request.body._replyto,fields.email);
  assert.equal(request.body.name, fields.name);
  assert.equal(request.body.email, fields.email);
  assert.equal(request.body.message, fields.message);
  assert.match(request.headers['Content-Type'], /application\/x-www-form-urlencoded/);
  assert.equal(result.status,'sent');
});
test('missing required fields are blocked before reaching the email service',async()=>{
  for (const key of ['name','email','message']) {
    let called=false;
    const result=await submitInquiryRequest({...fields,[key]:''},{fetchImpl:async()=>{called=true;}});
    assert.equal(result.status,'invalid');
    assert.equal(called,false);
  }
});
test('special characters and line breaks survive email form encoding',async()=>{
  const rich={...fields,name:'Vlad & Team',message:'Line one & question?\nLine two: + = café'};
  await submitInquiryRequest(rich,{fetchImpl:async(url,options)=>{
    const body=new URLSearchParams(options.body);
    assert.equal(body.get('name'),rich.name);
    assert.equal(body.get('message'),rich.message);
    return {ok:true,json:async()=>({success:'true'})};
  }});
});
test('provider rejection, activation and invalid responses never show sent',async()=>{
  for(const data of [{success:'false',message:'Activation required'},{success:false},{},{success:'true',message:'Please activate your form'}]){
    const result=await submitInquiryRequest(fields,{endpoint:CONTACT_WORKER_ENDPOINT,fetchImpl:async()=>({ok:true,json:async()=>data})});
    assert.equal(result.status,'fallback');
    assert.match(result.mailtoUrl,/^mailto:mereziko@gmail.com/);
  }
});
test('network failure preserves an email fallback and honeypot never calls provider',async()=>{
  const failed=await submitInquiryRequest(fields,{fetchImpl:async()=>{throw new Error('offline');}});
  assert.equal(failed.status,'fallback');
  const trapped=await submitInquiryRequest({...fields,website:'spam'},{fetchImpl:async()=>{throw new Error('should not call');}});
  assert.equal(trapped.status,'honeypot');
});
