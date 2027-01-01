// Both crew members use the public résumé. Personal answers must come from Vlad.
import {VLAD_CONFIRMED} from './mascot.js';

const personal=[
  ['salaryExpectation',/\b(salar\w*|stipend|compensation|pay range|expected pay|hourly rate|allowance|paid internship|pay expectations?|how much (?:does|would|will) (?:vlad|he) (?:charge|earn|accept))\b/,'pay expectations'],
  ['weakness',/\b(weakness\w*|shortcomings?|blind spots?|areas? (?:for|of) improvement|biggest flaw)\b/,'areas for improvement'],
  ['fiveYearGoal',/\b((five|5)[ -]years?|career goals?|long.term plans?)\b/,'future plans'],
  ['whyCS',/\bwhy (?:did (?:vlad|he|you) (?:choose|pick|study) |study )?(cs|computer science|programming)\b/,'reasons for choosing his field'],
  ['failureLesson',/\b((?:biggest |his |a time he )(?:failure|mistake|failed)|lesson learned|setbacks?|failures?)\b/,'past setbacks'],
  ['conflictStory',/\b(disagreement|difficult teammate|conflict with|team conflict|handle conflicts?|resolve conflicts?|handle criticism)\b/,'handling disagreements'],
  ['relocation',/\b(relocat\w*|willing to (?:move|travel)|move abroad)\b/,'relocation plans'],
  ['references',/\b(references|referees?|recommendation letter|who can vouch)\b/,'references']
];

const facts={
  concerns:[
    'The portfolio documents student projects, contract work and part-time experience. It doesn’t establish senior-level experience. For an internship, I’d test his fit with a short task that resembles your team’s work.',
    'A practical check would be to ask how he handled conflicting booking times in the photography system, then have him design a test for simultaneous reservations.'
  ],
  hire:[
    'Vlad has taken software from a real client’s requirements to a working product. He managed and built Jonathan Photography’s booking system, then tested it with seven users.',
    'For a data role, I’d look at his 90% annotation accuracy at Remotasks. For product work, his team’s Filipino Food Recommender was tested by 100 people.',
    'A useful interview question is how he checked for data leakage in FSLAMES. The team kept individual signers separate across training and test sets.'
  ],
  leadership:[
    'He managed the Jonathan Photography project while developing both the front end and back end. On PennyWise he combined project management with UI and front-end work.',
    'On U-Eat he worked across the stack and led documentation. On FSLAMES he contributed to the backend and documentation.',
    'He also worked on the Filipino Food Recommender in a team of three. Ask him how the team divided responsibilities and used tester feedback.'
  ],
  pressure:[
    'Vlad balanced computer science coursework with video editing and data annotation while delivering a contracted booking platform.',
    'The concrete example is Jonathan Photography. He took on both project management and full-stack development. Vlad can walk you through the timeline and trade-offs himself.'
  ],
  strength:[
    'His strongest evidence is the range of systems he has shipped. He worked on offline machine learning for FSLAMES, Android apps in Kotlin and a client booking platform.',
    'He also tests with real people. U-Eat had 50 testers and a 4.5 out of 5 rating. The Filipino Food Recommender had 100 testers.'
  ],
  availability:[
    'His portfolio lists a roughly 500-hour OJT placement starting December 2026, with remote or hybrid work preferred. Please confirm his current start date with Vlad.',
    'He’s based in Rosario, La Union, Philippines (UTC+8), with a dedicated workstation and fiber internet. Say “open contact” to discuss a schedule.'
  ],
  remote:[
    'Vlad is based in Rosario, La Union, Philippines (UTC+8). He has a dedicated workstation and fiber internet for remote work.',
    'The listed preference is remote or hybrid OJT. His exact working hours and availability need confirmation directly from him.'
  ],
  experience:[
    'Vlad has worked on 2D and 3D dataset annotation at Remotasks with 90% accuracy, edited Facebook videos and ads, and built a contracted booking platform.',
    'His client project was Jonathan Photography. He managed the project, built the application and tested the booking workflow with seven users.'
  ],
  achievement:[
    'FSLAMES is his thesis project, an offline Filipino Sign Language app. Its dataset covers 131 sign classes with about 5,000 samples.',
    'Two quantized TensorFlow Lite models run on the device. The team split data by participant so the test set measured performance on unseen signers.'
  ],
  languages:['He speaks English, Filipino and Bisaya. The portfolio lists English at C1/C2.','For programming languages, he has used Python, JavaScript, Kotlin, PHP and SQL.'],
  profile:[
    'Mikael Vladimir Neri is a BS Computer Science student at PHINMA UPang College Urdaneta, expected to graduate in 2027. He has shipped 11 projects across web, Android and machine learning.',
    'His average GWA is 1.77 and his best semester was 1.57. He also earned the Certified Cybersecurity Professional credential from Appkademiya.'
  ]
};

const intents=[
  ['concerns',/\b(why (?:should (?:we|i) )?not hire|why shouldn.t (?:we|i) hire|no experience|lack of experience|hiring risk|overqualified|underqualified)\b/],
  ['hire',/\b(why (?:should (?:we|i) )?(?:hire|choose|pick)|why (?:him|vlad)|hireability|stand[s]? out|good fit|best candidate|sell me on|convince me|bring to (?:our|the) (?:team|table)|qualif(?:ied|ications)|worth hiring|why would (?:we|i) hire|would you hire)\b/],
  ['leadership',/\b(leader\w*|teamwork|team player|collaborat\w*|lead a team|work(?:s|ed)? (?:in a team|with others)|team experience|manag(?:ed?|ing) a team)\b/],
  ['pressure',/\b(deadlines?|under pressure|time management|handle[s]? stress|tight schedule|multitask\w*)\b/],
  ['strength',/\b(strengths?|strongest (?:skill|trait)|best qual\w*|what (?:is|are) (?:he|you|vlad) good at)\b/],
  ['remote',/\b(remote|hybrid|on.site|work from home|wfh|time ?zone|where is (?:he|vlad) (?:from|based|located)|work setup|internet connection)\b/],
  ['availability',/\b(ojt|internships?|available|availability|when can (?:he|vlad|you) start|start date|how many hours|work hours)\b/],
  ['experience',/\b(work (?:experience|history)|professional experience|past (?:jobs?|work)|previous roles?|remotasks|annotation|(?:his|vlad.s) experience|experience (?:does|has) (?:vlad|he))\b/],
  ['achievement',/\b(proudest|achievements?|accomplishments?|best project|strongest project|most impressive project)\b/],
  ['languages',/\b(what languages? (?:can|does|do)|spoken languages?|english proficiency|speak english)\b/],
  ['profile',/\b(who is vlad|tell me about (?:yourself|vlad|him)|introduce (?:him|vlad)|educational background|graduate|graduation|walk me through (?:his|your) (?:cv|résumé|resume))\b/]
];

export const hypothetical=q=>/\b(what if|imagine|suppose|hypothetical\w*|pretend|in a world|would you rather|if (?:i|you|we|the|he|vlad|a|earth|gravity) .*(?:would|could|were|had))\b/.test(q);
export const negative=q=>/\b(no|never|don.t|dont|not|^stop|cancel|avoid|without|shouldn.t|wouldn.t)\b/.test(q);
export const order=q=>/^(?:(?:hey|please|can you|could you|would you|pixel|vld-?01|mango|let.s|i want to|i.d like to)[, ]+)*(?:open|show|launch|play|start|browse|load|view|pull up|bring up|take me to|go to|switch to|fly|take|jump|go|dim|turn|move|dance|wave|scan|dock|patrol|set|send|head|navigate|visit|warp|travel)\b/.test(q);

// Use the published projects for role-specific interview questions. Keep the
// same project objects as the desk so "open it" and "the second one" work.
const roles=[
  [/\b(android|mobile|kotlin)\b/,'Android',['u-eat','pennywise'],'How did you separate customer and stall-owner workflows?'],
  [/\b(ai|machine learning|ml|data science|data analyst|data engineering)\b/,'AI and data',['fslames','panlasang-pinoy'],'How did you prevent the same signer from appearing in both training and evaluation data?'],
  [/\b(front[ -]?end|react|ui|ux)\b/,'interface development',['pennywise','jonathan-photography'],'How did you make future savings projections understandable?'],
  [/\b(full[ -]?stack|back[ -]?end|web|php)\b/,'web development',['jonathan-photography','life-flow'],'How would you handle two customers trying to book the same slot?']
];
export function projectAnswer(q,memory,projects,key){
  if(order(q)||negative(q)||hypothetical(q)||personal.some(([,pattern])=>pattern.test(q)))return;
  const named=projects.filter(p=>q.includes(p.id)||q.includes(p.title.toLowerCase())||q.includes(p.id.replaceAll('-',' ')));
  if(named.length>=2&&/\b(compare|difference|between|vs|versus|better|stronger)\b/.test(q)){
    memory.list=named;memory.cursor=0;
    delete memory.hr;
    return named.slice(0,2).map(p=>p.title+' — '+p.role+'. '+p.highlights[0]).join('\n');
  }
  const role=roles.find(([pattern])=>pattern.test(q));
  if(role&&(/\b(hire|hiring|fit|candidate|qualified|position|recruiting|role|intern|internship|suitable)\b/.test(q)||
     (memory.hr&&/^(?:and |how about |what about |for )/.test(q)))){
    const [,field,ids,question]=role;
    const list=ids.map(id=>projects.find(p=>p.id===id)).filter(Boolean);
    if(!list.length)return;
    memory.list=list;memory.cursor=0;memory.hr={id:'role',question};
    const p=list[0];
    return (key==='pixel'?'For '+field+', check ':'For '+field+', I’d start with ')+p.title+'. Vlad’s role was '+p.role+'. '+p.highlights[0];
  }
  if(memory.hr?.id==='role'&&!named.length){
    if(/interview question|ask (?:him|vlad)|what (?:would|should|could) .*ask/.test(q))return 'I’d ask him “'+memory.hr.question+'”';
    if(/proof|evidence|example|results?|how many (users?|testers?)|tested|metrics?|tell me more|^why[?!. ]*$/.test(q)){
      const p=memory.list[memory.cursor];
      return p.title+' — '+p.highlights.slice(1).join(' ');
    }
  }
}

export function interview(q,memory,key){
  if((order(q)&&!/^show me (the )?proof\b/.test(q))||hypothetical(q)&&!/\b(vlad|he|his)\b/.test(q)){delete memory.hr;return;}
  const personalQuestion=personal.find(([,pattern])=>pattern.test(q));
  if(personalQuestion){
    const [field,,topic]=personalQuestion;
    delete memory.hr;
    return VLAD_CONFIRMED[field]||'Vlad hasn’t published an answer about '+topic+'. I can share his experience, but he should answer this one himself. Say “open contact” to ask him.';
  }
  const follow=/^(?:and |can you |could you )?(?:more|another(?: one| example)?|tell me more|why|how so|what else|give me (?:an |another )?example|any (?:examples?|proof)|examples?|proof|go on|elaborate|details|show me (?:the )?proof)[.!? ]*$/.test(q);
  const matched=intents.filter(([,pattern])=>pattern.test(q)).map(([id])=>id);
  if(!matched.length&&follow&&facts[memory.hr?.id])matched.push(memory.hr.id);
  if(matched.includes('languages')&&/\b(programming|coding|code|program|develop)\b/.test(q)){
    delete memory.hr;
    return facts.languages[1];
  }
  if(!matched.length){delete memory.hr;return;}
  const id=matched[0],pool=facts[id];
  const index=memory.hr?.id===id?memory.hr.index+1:0;
  memory.hr={id,index};
  if(id==='hire'&&/\b(ai|data|ml|machine learning)\b/.test(q)){
    return 'For an AI or data role, I’d look at his 90% annotation accuracy at Remotasks and his work on FSLAMES. '+facts.achievement[1];
  }
  if(index>=pool.length&&matched.length===1)return 'That’s all I can verify on this topic. Say “open contact” for Vlad’s own account, or ask me about a specific project.';
  const intro=index===0&&id==='hire'?(key==='pixel'?'I’d check the results first. ':'I’d start with the people who used his work. '):'';
  return intro+pool[index%pool.length]+(matched[1]?' '+facts[matched[1]][0]:'');
}

export function robotPrompt(key,projects,topic,route,visitor,text){
  const role=key==='pixel'
    ?'You are PIXEL, a witty science drone.'
    :'You are VLD-01, a friendly robot who loves examples and games.';
  const project=projects.find(p=>text.toLowerCase().includes(p.title.toLowerCase()))||topic;
  const evidence=project?.id?[project.title,project.role,project.summary,project.stack.join(', ')].join(' | '):'';
  const portfolio=/\b(vlad|his|he|him|recruiter|portfolio|applicant|interview|resume|candidate)\b/i.test(text);
  return [role,'Location: '+route+'. Answer directly in two short sentences. Play along with imaginary scenarios.',
    ...(portfolio?['Only use these facts about Vlad. If unknown, suggest “open contact”.',facts.profile[0],facts.experience[0],evidence]:[]),
    visitor?'The visitor goes by '+JSON.stringify(visitor)+'.':''].filter(Boolean).join('\n');
}
