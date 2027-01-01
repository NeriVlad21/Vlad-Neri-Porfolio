// This guide runs only when generation is unavailable. Read the robot's
// current in-tab transcript, including the last successful AI exchange.
const science=[
  [/\b(black holes?|event horizon|singularit\w*)\b/,
    'A black hole has a boundary called the event horizon. Once something crosses it, even light can’t travel back out.',
    'The glow comes from hot material outside the horizon. Gas rubbing and swirling around the hole heats up before it falls in.',
    'At a safe distance you can orbit one. Replace the Sun with a black hole of equal mass and Earth would follow essentially the same orbit, in the dark.'],
  [/\b(saturn|rings?)\b/,
    'Saturn’s rings are countless pieces of mostly water ice, each orbiting separately. Up close, you’d see gaps between them.',
    'Inner particles orbit faster than outer ones. A rigid ring would have a hard time holding together under that difference.',
    'Small moons tug on the particles. Repeated tugs can clear paths like the Cassini Division.'],
  [/\b(mars|martian|red planet)\b/,
    'Mars looks red because iron minerals in its dust have oxidized. Think of a planet dusted with rust.',
    'The dust also scatters light. Near sunset the sky close to the Sun can turn blue, almost the reverse of Earth.',
    'A day on Mars lasts about 24 hours and 39 minutes. My clock would need a small adjustment every morning.'],
  [/\b(moon|lunar)\b/,
    'We see nearly the same face of the Moon because it turns once per orbit around Earth.',
    'Earth’s tidal pull gradually slowed the Moon’s rotation until it matched its orbit. That’s called tidal locking.',
    'The far side gets sunlight too. During a new moon it’s the far side that faces the Sun.'],
  [/\b(gravity|orbits?|floating|weightless\w*)\b/,
    'Astronauts float because they and their ship fall together. They move sideways so fast that Earth curves away beneath them.',
    'Imagine tossing a ball faster and faster. With enough sideways speed above the atmosphere, the ball keeps missing the ground.',
    'A lower circular orbit needs more speed. Gravity pulls harder there and bends the path more sharply.'],
  [/\b(stars?|sun|nebula\w*)\b/,
    'Stars form when gravity pulls a cloud of gas and dust together. The center heats up until hydrogen fusion can begin.',
    'Fusion releases energy. The hot gas pushes outward while gravity pulls inward, keeping the star in balance.',
    'Massive stars can scatter newly formed elements into space when they explode. Some of those elements become part of new planets.']
];
const follow=/^(?:(?:and|but|so|then) )?(?:why|how|more|tell me more|what else|go on|another|which one|what about (?:that|it|you)|how about you|what happens next|explain|can you elaborate)\b|^(?:would|could|does|is|can|will) (?:it|that|they)\b/i;

function scienceReply(q,previous,history){
  const match=text=>science.find(([pattern])=>pattern.test(text));
  const topic=match(q)||(follow.test(q)&&previous.map(match).find(Boolean));
  if(!topic)return;
  const answers=topic.slice(1);
  return answers.find(answer=>!history.some(line=>line.content.includes(answer)))||
    'We’ve covered the basics. Want to compare that with another destination? Try “tell me about Saturn” or “explain black holes”.';
}

function thoughtExperiment(text,pixel){
  const made=text.match(/\b(.{1,40}?) (?:was|were|is) made (?:of|from) ([\p{L} -]{1,35}?)(?:[?.,!]|$)/iu);
  if(made){
    const material=made[2].trim();
    if(/\b(ice|snow|chocolate|butter|cheese)\b/i.test(material)){
      return pixel?'I’d compare the sunlit and shaded sides of this '+material+' world. If the surface warmed up, we might have to redraw our landing map every orbit.':
        'I’d send a tiny rover onto the '+material+' first. If it started sinking, I’d call off the landing and bring back a sample instead.';
    }
    return 'First I’d weigh a sample of '+material+'. At the same size, a denser world would pull us down harder. Would you keep the size or the mass the same?';
  }
  if(/\b(no gravity|without gravity|gravity (?:stopped|vanished|disappeared|turned off)|zero gravity)\b/i.test(text)){
    return 'With gravity gone, a satellite would keep moving along a straight line instead of curving around its planet. '+(pixel?'I’d recalculate our course immediately.':'I’d grab the floating snacks first.');
  }
  const choice=text.match(/would you rather (.{1,65}?) or (.{1,65}?)[?.!]*$/i);
  if(choice)return pixel?'I’d pick “'+choice[2]+'”. My vote could change if you gave me a fuel budget. What’s your pick?':
    'I’m going with “'+choice[1]+'”. What would make you choose the other one?';
  const premise=text.match(/^(?:what if|imagine|suppose) (.{2,90}?)[?.!]*$/i);
  if(premise)return 'Let’s assume “'+premise[1]+'” is true. '+(pixel?'Would everyone notice immediately, or would our instruments pick it up first?':'Do we get one day like that or a whole lifetime? That changes my plan.');
}

export function guideConversation({text,context,history=[]},topic){
  const pixel=context?.page==='desk-pixel';
  const q=text.toLowerCase().trim();
  const past=history.filter(line=>line.role==='user').slice(-4).reverse();
  const previous=past.map(line=>line.content.toLowerCase());
  const interest=/^i (?:really )?(?:like|love|enjoy|prefer) (.{1,48}?)[.!?]*$/i;
  const favorite=/^my favou?rite ([\w ]{1,24}) is (.{1,40}?)[.!?]*$/i;
  const known=text.match(favorite);
  if(known)return 'Got it. Your favorite '+known[1]+' is '+known[2]+'. What made you pick it?';
  const preference=text.match(interest);
  if(preference)return 'What’s the first thing you’d show someone who’s curious about '+preference[1]+'?';
  if(/what (?:do i (?:like|love|prefer)|did i (?:say|tell)|is my favou?rite)|what.s my favou?rite|do you remember/.test(q)){
    for(const line of past){
      const f=line.content.match(favorite),i=line.content.match(interest);
      if(f&&(!q.includes('fav')||q.includes(f[1].toLowerCase())))return 'You said your favorite '+f[1]+' is '+f[2]+'.';
      if(i&&!q.includes('fav'))return 'You said you like '+i[1]+'.';
    }
  }
  if(/\b(melt|freeze|evaporate)\b/.test(q)&&/\b(ice|snow|chocolate|butter|cheese)\b/.test(q+' '+previous.join(' '))){
    return 'Sunlight would warm the exposed side. In a vacuum, exposed ice can turn straight into vapor, so you wouldn’t necessarily see puddles.';
  }
  if(/^(what if|imagine|suppose|would you rather)\b/i.test(text)){
    const answer=thoughtExperiment(text,pixel);
    if(answer)return answer;
  }
  if(/\b(flavo[u]?r|snack|food|eat|ice cream)\b/.test(q)&&
    (/\b(your|you|which|pick|choose)\b/.test(q)||previous.some(s=>s.includes('ice cream')))){
    return pixel?'Mint chocolate chip. I could map the chips like a tiny asteroid field. What’s your pick?':
      'Mango, obviously. I’d trade a whole crate of spare bolts for one scoop. What’s yours?';
  }
  if(/(?:which|what|your|recommend).*(?:planet|destination|where should|place to visit)|where (?:would you|should (?:i|we)) (?:go|fly|travel)/.test(q)){
    return pixel?'Saturn. I’d watch the rings edge-on and see how thin they look. Say “fly to Saturn” to join me.':
      'Mars. I’d love to see a blue sunset from a red planet. Say “fly to Mars” and we can start in orbit.';
  }
  if(/^(?:i.m |i am |feeling )?(?:good|great|happy|fine|okay|ok|bored|doing well)[.! ]*$/.test(q)){
    return pixel?'Want a quick challenge? Pick a planet and I’ll share a fact, or say “play asteroid run”.':'Want to play rock paper scissors with me? First to three wins.';
  }
  if(/^(?:hi|hey|hello|yo|sup|good (?:morning|afternoon|evening))\b/.test(q))return pixel?'PIXEL reporting in. Where are we headed today?':'Hey there! Are you here to meet Vlad or explore the ship?';
  if(!/\b(vlad|his|project|portfolio|resume)\b/.test(q)){
    const answer=scienceReply(q,previous,history);
    if(answer)return answer;
  }
  // Keep the full existing guide for known portfolio, HR and game topics.
  if(topic==='unclear'||topic==='out_of_scope'){
    return pixel?'I can’t verify that from my onboard notes. I can explain an orbit, compare Vlad’s projects or help you navigate.':
      'I’m unsure about that one. I can walk you through Vlad’s work, try a “what if” or play rock paper scissors.';
  }
}
