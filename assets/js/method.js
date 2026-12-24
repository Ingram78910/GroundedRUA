/* Figure 2. BEHAVIOR-1K instance 301, T85. Event IDs match the paper's
   fig2_materials/data/301-T85-E*.json. Projection coordinates use the
   LongRUA_Fig2_kit/projections.json sites, scaled from 2880x2160 to 1000x750.
   Lines denote projected offsets, not recorded end-effector trajectories. */
(function () {
  'use strict';
  const root = document.getElementById('method-loop');
  if (!root) return;
  const get = selector => root.querySelector(selector);
  const panel = get('#loop-interactive'), paper = get('#loop-paper');
  const flow = get('.loop-flow'), scene = get('.loop-scene'), detail = get('.loop-explain');
  const [original, interactive] = root.querySelectorAll('.loop-head button');
  const [play, prev, next] = root.querySelectorAll('.loop-controls button');
  const counter = get('.loop-count'), progress = get('.loop-time div');
  const optIn = new URLSearchParams(location.search).get('method') === '1';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches && !optIn;
  const icon = d => '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+d+'"/></svg>';
  const blue = '#186bc5', green = '#00796e', orange = '#b44810';
  function pin(x,y,color) {
    return '<circle cx="'+x+'" cy="'+y+'" r="12" fill="'+color+'" stroke="white" stroke-width="5"/>';
  }
  function target(x,y) {
    return '<g transform="translate('+x+' '+y+')" stroke="white" stroke-width="4" fill="none"><circle r="17" fill="#1259a884"/><path d="M-26 0h14m24 0h14M0 -26v14m0 24v14"/></g>';
  }
  function label(x,y,width,message,color) {
    return '<g class="callout"><rect x="'+x+'" y="'+y+'" width="'+width+'" height="62" rx="13" fill="'+color+'"/><text x="'+(x+width/2)+'" y="'+(y+42)+'" text-anchor="middle" fill="white">'+message+'</text></g>';
  }
  function path(d) {
    return '<path d="'+d+'" fill="none" stroke="#0a213c99" stroke-width="8"/><path class="pointer" pathLength="1" d="'+d+'"/>';
  }
  function note(x,y,bx,by,w,message,color) {
    const end=bx>x ? bx : bx+w;
    return path('M'+x+' '+y+' L'+end+' '+(by+31))+pin(x,y,color)+label(bx,by,w,message,color);
  }
  function errors(title,left,right) {
    // Common 0–12 cm scale. The dashed rule marks the logged 3 cm tolerance.
    function bar(arm,v) {
      return '<div class="loop-row"><span>'+arm+' arm</span><i aria-hidden="true" style="--value:'+v/120*100+'%;--bar:var('+(v>30?'--orange':'--teal')+')"></i><b>'+
        (v>=10 ? (v/10).toFixed(1)+' cm' : v.toFixed(1)+' mm')+'</b></div>';
    }
    return '<b>'+title+'</b>'+bar('Left',left)+bar('Right',right)+'<small>Dashed line · 3 cm position tolerance</small>';
  }
  function pair(a,b) {
    return '<div class="loop-case"><span>'+a+'</span><b>'+b+'</b></div>';
  }
  const directory='assets/img/method/';
  const steps = [
    {name:'Plan', phase:'Frozen VLM · Local observations', file:'before',
      symbol:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
      title:'Bring both plates to the sink',
      body:'The robot holds a plate in each hand. The model uses the camera views and joint state to choose a target pose for each arm.',
      marks:note(387,460,40,321,226,'Right hand',blue)+note(604,420,742,335,205,'Left hand',blue),
      evidence:'<div class="loop-views">'+[['head','Head'],['left_wrist','Left wrist'],['right_wrist','Right wrist']].map(([file,caption])=>
        '<div><img loading="lazy" width="160" height="105" src="'+directory+file+'.png" alt="">'+caption+'</div>').join('')+'</div>'},
    {name:'Preview', phase:'Predictive IK · On demand', file:'before',
      symbol:'M12 2v5m0 10v5M2 12h5m10 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
      title:'Both target poses are reachable',
      body:'A dry run checks both target poses without moving the arms. The solver finds a solution for each pose, but the path can still be blocked.',
      marks:path('M387 460L380 381M604 420L635 329')+pin(387,460,blue)+pin(604,420,blue)+
        path('M380 381L260 268M635 329L742 234')+target(380,381)+target(635,329)+label(34,206,269,'Right target',blue)+label(690,172,270,'Left target',blue),
      evidence:errors('Predicted position error',9.5,2.4)},
    {name:'Execute', phase:'Controller · Progress continuity', file:'stalled',
      symbol:'M3 21h14M6 21v-3l3-7m3 7 1-6M6 17h7v4M9 7l6-3 3 4-5 3M18 7l3 3m-5 0 2 3m-4-1 3 4 4-2M12 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
      title:'The right arm stops short',
      body:'The controller keeps both grippers closed. The left hand reaches its target. The right hand stalls 11.4 cm short.',
      marks:note(320,394,30,242,244,'11.4 cm short',orange)+target(380,381)+note(631,333,752,403,216,'Reached',green),
      evidence:errors('Measured position error',11.85,114.08)},
    {name:'Diagnose', phase:'Retrospective IK · Automatic', file:'close',
      symbol:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6M6 10h2l2-4 2 7 1-3h2',
      title:'Why did the arm stop?',
      body:'The same solver rechecks the target from the saved starting state. The pose is reachable. A joint limit or contact may have blocked the motion.',
      marks:path('M472 396L638 323M472 396L325 510M638 323L748 210')+pin(472,396,orange)+target(638,323)+
        label(123,509,282,'Actual pose',orange)+label(642,148,221,'Target',blue)+label(458,244,196,'11.4 cm',orange),
      evidence:pair('Reachability check','Passed')+pair('Possible cause','Joint limit or contact')},
    {name:'Recover', phase:'Frozen VLM · Revised targets', file:'retry',
      symbol:'M20 11a8 8 0 1 0-2 6M20 4v7h-7M8 12l3 3 5-6',
      title:'Revise the move, keep both plates',
      body:'The first revised right-hand pose fails the reach check. A second passes. Both arms reach their new targets while holding the plates.',
      marks:note(347,456,40,326,222,'Reached',green)+note(713,459,742,295,218,'Reached',green),
      evidence:errors('Position error after recovery',22.82,27.8)}
  ];
  const arrows='<svg class="loop-arrow" aria-hidden="true" viewBox="0 0 32 14"><path pathLength="1" d="M4 7H27"/><path d="M22 2l5 5-5 5"/></svg>';
  const buttons = steps.map((step,i)=>{
    const button=document.createElement('button');
    button.type='button';
    button.innerHTML=icon(step.symbol)+step.name+(i<steps.length-1?arrows:'');
    button.addEventListener('click',()=>seek(i));
    flow.appendChild(button);
    return button;
  });
  let current=0, elapsed=0, last=null, raf=0, visible=false, playing=!reduced, ended=false;
  const duration=6100;
  function draw() {
    const step=steps[current];
    root.dataset.step=current;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===current)));
    scene.innerHTML='<img loading="lazy" width="1000" height="750" src="'+directory+step.file+'.webp" alt="'+step.title+'"><svg viewBox="0 0 1000 750" aria-hidden="true">'+step.marks+'</svg>';
    detail.innerHTML='<div class="loop-phase">'+step.phase+'</div><h4>'+step.title+'</h4><p>'+step.body+'</p><div class="loop-evidence">'+step.evidence+'</div>';
    counter.textContent=(current+1)+' / '+steps.length;
    meter();
  }
  function meter() {progress.style.transform='scaleX('+((current+elapsed/duration)/steps.length)+')';}
  function tick(now) {
    elapsed += last===null?0:now-last;
    last=now;
    if(elapsed>=duration) {
      if(current===steps.length-1) {elapsed=duration; ended=true; playing=false; meter(); sync(); return;}
      elapsed=0; current++; draw();
    }
    meter();
    raf=requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(raf); last=null;
    play.innerHTML=icon(playing?'M4 3h6v18H4zm10 0h6v18h-6z':'M5 2v20l16-10Z')+(playing?'Pause':ended?'Replay':'Play');
    if(playing && visible && !panel.hidden && !document.hidden) raf=requestAnimationFrame(tick);
  }
  function seek(i) {
    current=(i+steps.length)%steps.length;
    elapsed=0; ended=false; playing=false; draw(); sync();
  }
  function view(showPaper) {
    panel.hidden=showPaper;
    paper.hidden=!showPaper;
    interactive.setAttribute('aria-pressed',String(!showPaper));
    original.setAttribute('aria-pressed',String(showPaper));
    sync();
  }
  interactive.onclick=()=>view(false);
  original.onclick=()=>view(true);
  play.onclick=()=>{
    if(ended) seek(0);
    playing=!playing; sync();
  };
  prev.onclick=()=>seek(current-1);
  next.onclick=()=>seek(current+1);
  panel.addEventListener('keydown',e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    seek(e.key==='Home'?0:e.key==='End'?steps.length-1:current+(e.key==='ArrowRight'?1:-1));
    if(flow.contains(e.target))buttons[current].focus({preventScroll:true});
  });
  document.addEventListener('visibilitychange',sync);
  if('IntersectionObserver' in window) {
    new IntersectionObserver(entries=>{
      visible=entries[entries.length-1].intersectionRatio>=0.35;
      if(visible && !reduced) root.classList.add('loop-motion');
      sync();
    },{threshold:[0,0.35]}).observe(panel);
  } else {visible=true;playing=false;}
  draw();
  view(true);
  get('.loop-head').hidden=false;
})();
