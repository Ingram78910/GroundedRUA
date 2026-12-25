/* GroundedRUA results. The paper figures remain available in the lightbox.
   Counts and ordered action thresholds are sufficient to reconstruct the curves. */
(function () {
  'use strict';
  // Quintiles: mean budget (k), Max, Pass@2, Medium, Mobile, incomplete moves.
  var horizons = [
    [5.86335,46,52,12,10,402],
    [11.6315,39,46,14,8,1206],
    [15.3855,46,47,13,11,1016],
    [19.21915,41,44,12,7,1799],
    [26.9919,40,45,12,6,2655]
  ];
  // Solved S20 episodes only. All four configurations have the same 20 tasks.
  var costs = [
    [55,126,139,327,339,361],
    [55,96,114,153,171,230,284,286,304,316],
    [76,77,129,145,168,195,277,326,337,360,393,651],
    [100,120,121,147,175,184,192,219,220,221,228,242,248,273,355]
  ];
  // Solved Max episodes with at least k incomplete moves, k = 0 ... 80.
  var tails = [
    [81,80,80,79,77,76,71,68,63,61,60,57,56,55,54,49,48,48,47,46,43,42,42,41,40,39,36,36,35,31,31,29,28,27,24,22,21,20,20,19,19,18,18,18,17,16,16,15,15,15,13,13,13,13,12,12,10,10,9,8,7,7,7,7,7,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,5],
    [85,74,66,58,52,49,45,39,35,32,27,26,25,24,24,23,20,17,16,15,13,12,11,10,10,9,8,8,8,8,7,7,6,5,5,5,4,2,2,2,2,2,2,2,2,1,1,1,1,1,1,1,1,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],
    [212,198,187,177,167,161,150,139,127,120,114,107,105,101,98,87,82,78,76,73,67,63,61,59,57,55,48,48,47,43,42,40,38,36,32,30,27,23,23,22,22,21,20,20,19,17,17,16,16,16,14,14,14,14,13,13,10,10,9,8,7,7,7,7,7,6,6,6,6,6,6,6,6,6,6,6,6,6,6,6,5]
  ];
  var names = ['RGB w/o continuity', 'Grounded w/o continuity', 'RGB + continuity', 'Full GroundedRUA'];
  var short = [['RGB', '− cont.'], ['Grounded', '− cont.'], ['RGB', '+ cont.'], ['Grounded', '+ cont.']];
  var progress = [0.595, 0.743, 0.738, 0.860]; // Reported S20 table
  var stalls = [2275, 789, 2367, 687], drives = [70, 27, 0, 0];
  var regrasp = [[54, 128], [12, 814], [1, 82]];
  var NS = 'http://www.w3.org/2000/svg';
  function node(parent, tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function svg(parent, tag, attrs, text) {
    var e = document.createElementNS(NS, tag);
    Object.keys(attrs).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text != null) e.textContent = text;
    parent.appendChild(e);
    return e;
  }
  function color(c) { return 'var(--' + c + ')'; }
  function label(s, x, y, txt, align, c) {
    svg(s, 'text', {x:x, y:y, 'text-anchor':align || 'middle', fill:color(c || 'mut')}, txt);
  }
  function line(s, x, y, X, Y, c, dash) {
    return svg(s, 'line', {x1:x, x2:X, y1:y, y2:Y, stroke:color(c), 'stroke-dasharray':dash || 'none'});
  }
  function bar(s,x,base,width,height,accent,i) {
    if (!height) return;
    var b = svg(s,'rect',{x:x-width/2,y:base-height,width:width,height:height,rx:1.4,
      class:'grow',fill:accent?'#ffb1a7':'#bbdffa',stroke:accent?'#db544b':'#498bca','stroke-width':1.5});
    b.style.animationDelay=i*58+'ms';
  }
  function symbol(s,cx,cy,r,c,type) {
    var g=svg(s,'g',{transform:'translate('+cx+' '+cy+')',fill:color(c),stroke:'white','stroke-width':1.6});
    if (type===1 || type===2) {
      svg(g,'rect',{x:-r*.79,y:-r*.79,width:r*1.58,height:r*1.58,fill:'white',stroke:color(c),'stroke-width':2.6,transform:type===1?'rotate(45)':'',rx:.6});
    } else if(type===3) svg(g,'path',{d:'M0 -'+r+' L'+r+' '+r+' H-'+r+'Z'});
    else svg(g,'circle',{r:r});
    return g;
  }
  function curve(s,d,c,dash,i) {
    var g=svg(s,'g',{class:'draw'}), main=c==='rose';
    g.style.animationDelay=i*78+'ms';
    svg(g,'path',{d:d,stroke:color(c),'stroke-width':main?3.8:2.5,fill:'none',
      'stroke-linejoin':'round','stroke-linecap':'round','stroke-dasharray':dash||'none'});
  }
  function pct(n, total) { return (100*n/total).toFixed(1) + '%'; }
  function series(name, c, dash, values) { return {name:name, c:c, dash:dash, v:values}; }
  var horizonLines = ['GroundedRUA Max', 'Max · Pass@2', 'GroundedRUA Medium', 'MobileRUA Medium'].map(function (n,i) {
    return series(n, ['rose','sky','sea','copper'][i], ['', '8 3', '5 4', '1 5'][i],
      horizons.map(function (q) { return q[i+1]*100/(i<2 ? 60 : 20); }));
  });
  var budgetLines = [3,2,1,0].map(function (idx,i) {
    var count = 0;
    var values = Array.from({length:676}, function (_,x) {
      while (count < costs[idx].length && costs[idx][count] <= x) count++;
      return count * 5;
    });
    return series(names[idx], ['rose','sky','slate','sea'][i], ['', '7 4', '9 3 2 3', '1 5'][i], values);
  });
  var toleranceLines = ['Long · Q4–Q5', 'Short · Q1–Q2', 'All solved'].map(function (n,i) {
    return series(n + ' (' + tails[i][0] + ')', ['rose','sky','slate'][i], ['7 5','1 5',''][i],
      tails[i].map(function (v) { return v*100/tails[i][0]; }));
  });

  var panels = {
    horizon: {title:'Completion by task horizon', lines:horizonLines, max:4, start:4,
      ticks:[0,1,2,3,4], describe:function (i) { return 'Q'+(i+1)+' · '+horizons[i][0].toFixed(1)+'k steps on average'; }},
    budget: {title:'Completion by action budget', lines:budgetLines, max:675, start:355,
      ticks:[0,150,355,500,675], describe:function (i) { return 'Up to '+i+' physical actions per episode'; }},
    tolerance: {title:'Incomplete moves in solved episodes', lines:toleranceLines, max:80, start:10,
      ticks:[0,10,20,40,60,80], describe:function (i) { return 'Share with ≥ '+i+' incomplete arm moves'; }},
    performance: {title:'S20 completion', labels:short, max:3, start:3,
      describe:function (i) { return names[i]+' · '+costs[i].length+'/20 solved'; }},
    failures: {title:'Execution failures', labels:short, max:3, start:3,
      describe:function (i) { return names[i]+' · 20 tasks'; }},
    recovery: {title:'Regrasp within 8 actions', labels:[['Reached,','no lift'],['Reached,','lifted'],['Incomplete,','lifted']], max:2, start:0,
      describe:function (i) { return regrasp[i][0]+' of '+regrasp[i][1]+' lift attempts'; }}
  };
  // Explicit animation preview, even in browsers that default to reduced motion.
  var animateCharts = new URLSearchParams(location.search).get('charts') === '1' ||
    !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function panel(parent, key) {
    var spec=panels[key], card=node(parent,'div','plot '+key), current=spec.start;
    var horizon=key==='horizon', budget=key==='budget', tolerance=key==='tolerance';
    var fails=key==='failures', perf=key==='performance', recovery=key==='recovery';
    var headers={horizon:'Task completion by horizon',performance:'S20 completion',failures:'Execution failures',
      recovery:'Regrasp within 8 actions',budget:'S20 completion by action budget',tolerance:'Incomplete arm motions'};
    var heading=node(card,'h4');
    if(!horizon) node(heading,'span','',String.fromCharCode(97+parent.children.length-1));
    heading.appendChild(document.createTextNode(headers[key]));
    var legend=spec.lines || (perf?[series('Success rate','sky'),series('Mean Q','sky','4 3')]:
      fails?[series('Stalled arms','sky'),series('Blocked drives','sky')]:[series('Regrasp rate','sky')]);
    var labels={horizon:['Max · Pass@1','Max · Pass@2','GroundedRUA Med.','MobileRUA Med.'],
      budget:['GroundedRUA','RGB + cont.','Grounded − cont.','RGB − cont.'],tolerance:['Q4–Q5 (81)','Q1–Q2 (85)','All solved (212)'],
      performance:['SR (%)','Mean Q × 100'],failures:['Arm stalls','Blocked drives'],recovery:['Regrasp rate (%)']};
    var lg=node(card,'div','plot-legend');
    legend.forEach(function(item,i) {
      var keyItem=node(lg,'span'), icon=svg(keyItem,'svg',{width:24,height:14,viewBox:'0 0 24 14','aria-hidden':true});
      if (spec.lines || item.dash) {
        line(icon,1,7,23,7,item.c,item.dash).setAttribute('stroke-width',item.c==='rose'?3.6:2.5);
        if (horizon || perf) symbol(icon,12,7,4,item.c,i);
      } else {
        ['#bbdffa','#ffb1a7'].forEach(function(c,j){
          svg(icon,'rect',{x:2+j*10,y:2,width:10,height:10,fill:c,stroke:j?'#da584a':'#478ccd'});
        });
      }
      keyItem.appendChild(document.createTextNode(labels[key][i]));
    });
    var stage=node(card,'div','plot-stage'), tip=node(stage,'div','readout');
    tip.setAttribute('aria-hidden','true');
    var info=node(tip,'div','reading'), legends=node(tip,'div','keys');
    var readouts=legend.map(function(item){
      var row=node(legends,'div','key');
      node(row,'span','',item.name);
      return node(row,'b');
    });
    var extra=horizon ? node(tip,'div','moves') : null;
    var plot=svg(stage,'svg',{'aria-hidden':true});
    var cursor,x,y,left,right,w,prev=0;
    var input=node(stage,'input','plot-control');
    input.type='range';input.min=0;input.max=spec.max;input.value=current;
    input.setAttribute('aria-label',spec.title);
    function select(i) {
      current=i;input.value=i;
      info.textContent=spec.describe(i);
      var values;
      if (spec.lines) {
        cursor.replaceChildren();
        line(cursor,0,y(100),0,y(horizon?30:0),'ink','3 4');
        values=spec.lines.map(function(l,j){
          symbol(cursor,0,y(l.v[i]),5,l.c,horizon?j:0);
          return l.v[i].toFixed(1)+'%';
        });
      } else if(perf) values=[costs[i].length*5+'%',progress[i].toFixed(3)];
      else if(fails) values=[stalls[i].toLocaleString('en-US'),String(drives[i])];
      else values=[pct(regrasp[i][0],regrasp[i][1])];
      cursor.setAttribute('transform','translate('+x(i)+' 0)');
      readouts.forEach(function(r,j){r.textContent=values[j];});
      if(horizon) extra.textContent=(horizons[i][5]/60).toFixed(1)+' incomplete moves per episode';
      input.setAttribute('aria-valuetext',(recovery?spec.labels[i].join(' ')+', ':'')+info.textContent+', '+
        values.map(function(v,j){return legend[j].name+' '+v;}).join(', ')+(horizon?', '+extra.textContent:''));
      tip.style.left=Math.max(0,Math.min(stage.clientWidth-tip.offsetWidth,x(i)/w*stage.clientWidth+(i>spec.max/2?-tip.offsetWidth-14:14)))+'px';
    }
    function draw(){
      var width=Math.round(stage.getBoundingClientRect().width);
      if(!width||width===prev)return;
      prev=width; w=Math.max(298,width);
      var top=26, bottom=spec.lines?(horizon?244:250):246;
      var base=horizon?bottom+93:bottom, height=base+(horizon?81:spec.lines?59:79);
      left=horizon?48:fails?36:46;right=w-(horizon?65:spec.lines?20:8);
      var band=(right-left)/(spec.max+1), low=horizon?30:0;
      x=function(i){return budget||tolerance?left+(right-left)*i/spec.max:left+band*(i+.5);};
      y=function(v){return bottom-(bottom-top)*(v-low)/((recovery?50:100)-low);};
      plot.replaceChildren();
      plot.setAttribute('viewBox','0 0 '+w+' '+height);
      function txt(a,b,t,c,anchor,cls){
        return svg(plot,'text',{x:a,y:b,fill:color(c||'ink'),'text-anchor':anchor||'middle',class:cls||'tick'},t);
      }
      function number(a,b,t,c,anchor){return txt(a,b,t,c,anchor,'number');}
      function vertical(a,b,t){txt(a,b,t,'ink','middle','axis').setAttribute('transform','rotate(-90 '+a+' '+b+')');}
      var ticks=horizon?[30,40,60,80,100]:recovery?[0,10,20,30,40,50]:[0,25,50,75,100];
      if(!spec.lines)svg(plot,'rect',{x:x(recovery?0:3)-band*.48,y:4,width:band*.96,height:bottom+43,rx:7,fill:'#fff0ed'});
      if(!fails){
        ticks.forEach(function(t){
          line(plot,left,y(t),right,y(t),t===low?'axis':'grid',horizon?'3 5':'');
          txt(left-7,y(t)+4,t,'mut','end');
        });
        line(plot,left,top,left,bottom,'axis');
        vertical(15,(top+bottom)/2,horizon?'Success rate (%)':budget?'Tasks solved (%)':tolerance?'Solved with ≥ k (%)':perf?'SR (%)  /  Mean Q × 100':'Regrasp rate (%)');
      }
      txt((left+right)/2,height-8,horizon?'Task horizon (mean step budget)':budget?'Physical actions per episode':tolerance?'Incomplete arm motions (k)':recovery?'Lift outcome':'S20 configuration','ink','middle','axis');
      if (spec.lines) {
        var ref=spec.start, paths=spec.lines.map(function(l){
          var d='';
          l.v.forEach(function(v,i) {
            if(budget && i && v===l.v[i-1] && i!==spec.max)return;
            d+=!i?'M'+x(0)+' '+y(v):budget?'H'+x(i)+'V'+y(v):'L'+x(i)+' '+y(v);
          });
          return d;
        });
        var defs=svg(plot,'defs',{}), grad=svg(defs,'linearGradient',{id:'wash-'+key,x1:'0%',x2:'0%',y1:'0%',y2:'100%'});
        [0,1].forEach(function(i){svg(grad,'stop',{offset:i,'stop-color':color('rose'),'stop-opacity':i?.018:.18});});
        svg(plot,'path',{class:'draw',fill:'url(#wash-'+key+')',d:paths[0]+'V'+bottom+'H'+x(0)+'Z'});
        if(!horizon)line(plot,x(ref),top,x(ref),bottom,'axis','4 4');
        spec.ticks.forEach(function(i){
          txt(x(i),base+21,horizon?'Q'+(i+1):i,i===ref?'ink':'mut','middle',horizon||i===ref?'bold':'tick');
        });
        [3,2,1,0].forEach(function(i){
          var l=spec.lines[i];if(!l)return;
          curve(plot,paths[i],l.c,l.dash,i);
          if(horizon)l.v.forEach(function(v,j){symbol(plot,x(j),y(v),5.4,l.c,i);});
          else symbol(plot,x(ref),y(l.v[ref]),5.2,l.c,0);
        });
        if(horizon){
          var xx=x(4), end=xx+12;
          spec.lines.forEach(function(l,i){number(end,y(l.v[4])+[3,-1,7,4][i],l.v[4].toFixed(1)+'%',l.c,'start');});
          var a=y(60)+11,b=y(30)-10;
          svg(plot,'path',{d:'M'+(xx-5)+' '+(a+6)+'l5 -6 5 6 M'+xx+' '+a+'V'+b+'m-5 -6 5 6 5 -6',stroke:color('ink'),'stroke-width':2.2,fill:'none','stroke-linecap':'round'});
          number(end,(a+b)/2+5,'2×','ink','start');
          line(plot,left,base,right,base,'axis');
          vertical(w-8,base-52,'Incomplete / ep.');
          line(plot,right,base,right,base-65,'axis');
          [0,25,50].forEach(function(t){txt(right+4,base-t*1.3+4,t,'mut','start');});
          horizons.forEach(function(q,i){
            var mean=q[5]/60,h=mean*1.3;
            bar(plot,x(i),base,band*.59,h,i===4,i);
            number(x(i),base-h-7,mean.toFixed(1),i===4?'red':'ink');
            txt(x(i),base+41,q[0].toFixed(1)+'k','mut');
          });
        } else if (budget){
          number(x(ref)+8,y(75)-10,'75%','rose','start');
          number(x(ref)+7,y(45)+19,'45%','sky','start');
          [1,2,3].forEach(function(j){
            var l=spec.lines[j],v=l.v[675];
            symbol(plot,x(675),y(v),4,l.c,0);
            number(right-5,y(v)+(j===1?-9:17),v+'%',l.c,'end');
          });
        } else {
          spec.lines.forEach(function(l,i){
            var v=l.v[10];
            var edge=x([24,53,37][i]);
            var leader=line(plot,x(10)+8,y(v),edge-5,y(v),l.c,'2 3');
            leader.setAttribute('opacity',.72);
            number(edge,y(v)+5,v.toFixed(1)+'%',l.c,'start');
          });
        }
      } else {
        if(fails){
          [top+86,bottom].forEach(function(b,i){
            line(plot,left,b,right,b,'axis');vertical(14,b-44,i?'Blocked drives':'Arm stalls');
          });
        }
        spec.labels.forEach(function(pair,i){
          var cx=x(i), accent=recovery?i===0:i===3;
          pair.forEach(function(t,j){txt(cx,base+21+j*16,t,accent?'red':'ink','middle','category');});
          if(fails){
            [stalls,drives].forEach(function(vals,j){
              var b=j?bottom:top+86,h=vals[i]/(j?70:2400)*79;
              bar(plot,cx,b,band*.58,h,accent,i);
              number(cx,b-h-8,vals[i].toLocaleString('en-US'),accent?'red':'ink');
            });
          } else {
            var v=recovery?100*regrasp[i][0]/regrasp[i][1]:costs[i].length*5;
            bar(plot,cx,bottom,band*.6,bottom-y(v),accent,i);
            var n=number(cx,y(v)+(perf?20:-10),v.toFixed(perf?0:1)+'%',accent?'red':'ink');
            if(perf)n.setAttribute('class','number inside');
          }
        });
        if(perf){
          curve(plot,progress.map(function(v,i){return (i?'L':'M')+x(i)+' '+y(v*100);}).join(''),'sky','6 4',1);
          progress.forEach(function(v,i){
            symbol(plot,x(i),y(v*100),5.4,'sky',1);
            number(x(i),y(v*100)-11,Number((v*100).toFixed(1)),'sky');
          });
        }
      }
      cursor=svg(plot,'g',{class:'probe'});
      if(!spec.lines)svg(cursor,'rect',{x:-band*.46,y:4,width:band*.92,height:bottom+40,rx:6,fill:'none',stroke:color('axis'),'stroke-dasharray':'3 3'});
      select(current);
    }
    function show(i){stage.classList.add('inspect');select(i);}
    function clear(){stage.classList.remove('inspect');}
    function point(e){
      var r=stage.getBoundingClientRect();
      var below=w<490 && e.clientY-r.top<r.height/2;
      tip.style.top=below?'auto':'6%';
      tip.style.bottom=below?'6%':'auto';
      var i=Math.round(((e.clientX-r.left)*w/r.width-x(0))/(x(1)-x(0)));
      show(Math.min(spec.max,Math.max(0,i)));
    }
    input.addEventListener('focus',function(){show(current);});
    input.addEventListener('input',function(){show(Number(input.value));});
    input.addEventListener('blur',clear);
    input.addEventListener('keydown',function(e){if(e.key==='Escape')clear();});
    stage.addEventListener('pointermove',function(e){if(e.pointerType!=='touch'||e.buttons)point(e);});
    // Keep synthetic mouse events after a tap from blurring the slider.
    stage.addEventListener('pointerdown',function(e){
      if(e.button!==0)return;
      e.preventDefault();
      input.focus({preventScroll:true});
      point(e);
    });
    stage.addEventListener('pointerleave',function(e){if(e.pointerType==='mouse')clear();});
    stage.addEventListener('pointercancel',clear);
    document.addEventListener('pointerdown',function(e){if(!stage.contains(e.target))clear();});
    draw();
    if (window.ResizeObserver) new ResizeObserver(draw).observe(stage);
    else window.addEventListener('resize',draw);
    if (window.IntersectionObserver && animateCharts) {
      // Replay only after the plot has fully left the viewport.
      card.classList.add('replay');
      var observer = new IntersectionObserver(function(entries) {
        entries.forEach(function(entry) {
          if (!entry.isIntersecting) {
            card.classList.remove('entered');
          } else if (entry.intersectionRatio >= 0.2) {
            card.classList.add('entered');
          }
        });
      }, {threshold:[0, 0.2], rootMargin:'-56px 0px 0px'});
      observer.observe(stage);
    }
  }
  document.querySelectorAll('figure[data-plots]').forEach(function(fig) {
    var group = document.createElement('div');
    group.className='plots';
    fig.insertBefore(group,fig.firstChild);
    try {
      fig.dataset.plots.split(' ').forEach(function(k){panel(group,k);});
      var original=fig.querySelector('.zoom');
      original.setAttribute('aria-label','View original paper figure');
      original.appendChild(document.createTextNode('Paper figure ↗'));
      fig.classList.add('has-plots');
      // Keep each explanation next to its plot when the grid stacks on mobile.
      var caption=fig.querySelector('figcaption');
      if (caption && caption.children.length===group.children.length) {
        Array.from(caption.children).forEach(function(p,i){group.children[i].appendChild(p);});
        caption.remove();
      }
    } catch(e) { group.remove(); console.error(e); }
  });
})();
