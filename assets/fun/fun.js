/* Home page fun: tap-to-fire blaster and the scroll story. No libraries.
   Only transforms, opacity and clip-path change, and only while the story is on screen. */
(function(){
  var still=matchMedia('(prefers-reduced-motion:reduce)');
  var COLORS=['#ff5a5f','#ffb703','#00b4d8','#7a5cff','#16a34a','#ff7eb3','#ffffff'];

  /* ---- Tap the blaster ---- */
  var gun=document.getElementById('blaster'),shots=0;
  function burst(x,y,n){
    for(var i=0;i<n;i++)(function(){
      var b=document.createElement('i');b.className='bit';b.style.background=COLORS[i%COLORS.length];document.body.appendChild(b);
      var a=Math.random()*6.283,r=70+Math.random()*190,dx=Math.cos(a)*r,dy=Math.sin(a)*r-60;
      b.animate([{transform:'translate('+x+'px,'+y+'px)'},
        {transform:'translate('+(x+dx)+'px,'+(y+dy)+'px) rotate(300deg)',opacity:1,offset:.5,easing:'ease-in'},
        {transform:'translate('+(x+dx*1.2)+'px,'+(y+dy+260)+'px) rotate(640deg)',opacity:0}],
        {duration:1300,easing:'cubic-bezier(.1,.8,.3,1)'}).onfinish=function(){b.remove()};
    })();
  }
  if(gun&&gun.animate)gun.addEventListener('click',function(){
    if(still.matches)return;
    var r=gun.getBoundingClientRect(),img=gun.firstElementChild,x=r.right-r.width*.06,y=r.top+r.height*.1;
    img.animate([{transform:'rotate(-9deg)'},{transform:'translateX(-26px) rotate(-15deg)',offset:.25},{transform:'rotate(-9deg)'}],{duration:260,easing:'ease-out'});
    // The muzzle sits near the right edge, so the dart loops up and back across the headline.
    var d=document.createElement('i');d.className='dart shot';document.body.appendChild(d);
    var up=y+90+Math.random()*120,w=innerWidth;
    d.animate([{transform:'translate('+(x-40)+'px,'+y+'px) rotate(-9deg)'},
      {transform:'translate('+(w+130)+'px,'+(y-40)+'px) rotate(-9deg)',offset:.22},
      {transform:'translate('+(w+130)+'px,'+(up-30)+'px) rotate(184deg)',offset:.23},
      {transform:'translate(-180px,'+up+'px) rotate(176deg)'}],{duration:1500}).onfinish=function(){d.remove()};
    if(++shots%3===0)burst(x-r.width*.3,y+40,46);
  });

  /* ---- Scroll story ---- */
  var story=document.getElementById('story');
  if(!story||still.matches||!window.requestAnimationFrame)return;
  story.classList.add('anim');
  var $=function(s){return story.querySelector(s)},$$=function(s){return [].slice.call(story.querySelectorAll(s))};
  var party=$('.s-party'),blast=$('.s-blast'),drop=$('.s-drop');
  // Split the big words so each letter can move.
  $$('h2').forEach(function(h){
    var t=h.textContent;h.setAttribute('aria-label',t);h.textContent='';
    t.split('').forEach(function(c){var s=document.createElement('span');s.setAttribute('aria-hidden','true');s.textContent=c;h.appendChild(s)});
  });
  var bits=[];
  for(var i=0;i<54;i++){var c=document.createElement('i');c.className='confetto';c.style.background=COLORS[i%6===1?6:i%6];
    var a=i*2.4;c._x=Math.cos(a)*(14+i*.75);c._y=Math.sin(a)*(12+i*.8);c._r=i*47%360;party.insertBefore(c,party.firstChild);bits.push(c)}
  var dl=[].slice.call(drop.querySelectorAll('h2 span')),bl=[].slice.call(blast.querySelectorAll('h2 span')),pl=[].slice.call(party.querySelectorAll('h2 span'));
  var gear=[$('.d-crate'),$('.d-bags'),$('.d-barrel')],bgun=$('.b-gun'),darts=$$('.s-blast .dart'),adds=$$('.adds a'),btn=$('.s-party .btn');
  var says=$$('.say');
  function seg(p,a,b){return Math.max(0,Math.min(1,(p-a)/(b-a)))}
  function out(t){return 1-Math.pow(1-t,3)}
  function back(t){var s=1.6;t-=1;return t*t*((s+1)*t+s)+1}
  function bounce(t){if(t<.6)return Math.pow(t/.6,2);if(t<.82){t=(t-.71)/.11;return 1-.09*(1-t*t)}t=(t-.91)/.09;return 1-.025*(1-t*t)}
  function T(e,x,y,r,s){e.style.transform='translate3d('+x.toFixed(2)+'vw,'+y.toFixed(2)+'vh,0) rotate('+(r||0).toFixed(2)+'deg) scale('+(s==null?1:s).toFixed(3)+')'}
  function draw(p){
    var t,i;
    // 1. DROP: letters are there on arrival, gear falls in and bounces.
    dl.forEach(function(l,i){var t=bounce(seg(p,-.02+i*.012,.09+i*.012));T(l,0,-34*(1-t),(1-t)*(i%2?14:-14))});
    gear.forEach(function(g,i){var t=bounce(seg(p,-.02+i*.06,.11+i*.06));T(g,0,-105*(1-t),(1-t)*(i%2?26:-30))});
    t=out(seg(p,.1,.18));says[0].style.opacity=t;T(says[0],0,6*(1-t));
    // 2. BLAST: the coral circle opens, the blaster slides in, darts knock the letters.
    t=seg(p,.31,.42);blast.style.visibility=t>0?'visible':'hidden';blast.style.clipPath='circle('+(t*t*150).toFixed(2)+'% at 58% 62%)';
    t=back(seg(p,.35,.46));var kick=0;
    darts.forEach(function(d,i){var s=seg(p,.46+i*.045,.56+i*.045);d.style.opacity=s>0?1:0;T(d,-22+s*82-i*13,(i-1)*3-s*5,-5+s*10);kick+=s>0&&s<.35?Math.sin(s/.35*Math.PI):0});
    T(bgun,-85*(1-t)-kick*2.2,kick*-1.2,-6-kick*5);
    bl.forEach(function(l,i){var h=out(seg(p,.485+i*.022,.6+i*.022));T(l,h*(i-1)*1.4,h*(i%2?-7:5),h*[-9,13,-15,17,-22][i%5])});
    t=out(seg(p,.44,.51));says[1].style.opacity=t;T(says[1],0,6*(1-t));
    // 3. PARTY: gold circle opens from where the darts hit, confetti and add-ons fly out.
    t=seg(p,.64,.74);party.style.visibility=t>0?'visible':'hidden';party.style.clipPath='circle('+(t*t*150).toFixed(2)+'% at 72% 40%)';
    pl.forEach(function(l,i){var t=back(seg(p,.68+i*.012,.77+i*.012));T(l,0,24*(1-t),(1-t)*(i%2?20:-20),.4+.6*t)});
    t=seg(p,.7,.97);var e=out(t);bits.forEach(function(b){b.style.opacity=t>0?1:0;T(b,b._x*e,b._y*e+t*t*16,b._r+t*420)});
    adds.forEach(function(a,i){var t=back(seg(p,.76+i*.018,.87+i*.018));T(a,(2-i)*9*(1-t),70*(1-t),(1-t)*40)});
    t=out(seg(p,.84,.91));says[2].style.opacity=t;T(says[2],0,5*(1-t));btn.style.opacity=t;btn.style.visibility=t>.02?'visible':'hidden';
  }
  var cur=-1,want=0,run=false;
  function read(){var r=story.getBoundingClientRect();want=Math.max(0,Math.min(1,-r.top/(r.height-innerHeight)));
    // Start the first drop just before the scene is pinned.
    if(r.top>0)want=-Math.min(1,r.top/innerHeight)*.06;return r.top<innerHeight*1.2&&r.bottom>-innerHeight*.2}
  function tick(){
    var on=read();if(cur===-1||!on)cur=want;cur+=(want-cur)*.16;if(Math.abs(want-cur)<.0004)cur=want;draw(cur);
    if(cur!==want&&on)requestAnimationFrame(tick);else run=false}
  function kick(){if(!run){run=true;requestAnimationFrame(tick)}}
  addEventListener('scroll',kick,{passive:true});addEventListener('resize',kick);kick();
})();
