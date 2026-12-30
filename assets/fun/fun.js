/* Tap the blaster and it fires one foam dart off the side of the screen. */
(function(){
  var gun=document.getElementById('blaster');
  if(!gun||!gun.animate)return;
  gun.addEventListener('click',function(){
    if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
    var r=gun.getBoundingClientRect(),x=r.right-r.width*.16,y=r.top+r.height*.1;
    gun.firstElementChild.animate([{transform:'rotate(-9deg)'},{transform:'translateX(-14px) rotate(-12deg)',offset:.25},{transform:'rotate(-9deg)'}],{duration:260,easing:'ease-out'});
    var d=document.createElement('i');d.className='dart shot';document.body.appendChild(d);
    d.animate([{transform:'translate('+x+'px,'+y+'px) rotate(-9deg)'},{transform:'translate('+(innerWidth+140)+'px,'+(y-(innerWidth+140-x)*.16)+'px) rotate(-9deg)'}],{duration:380}).onfinish=function(){d.remove()};
  });
})();
