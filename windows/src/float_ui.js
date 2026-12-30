// Версия: 1.2 (30.12) — пока кнопки видны, нажатие в любом месте окна мимо них ставит на паузу / продолжает. Откат: float_ui.js 1.1.
// Версия: 1.1 (30.12) — зум ролика (щипок тачпада, Ctrl+колесо) запоминается для сайта; увеличенный ролик двигается двумя пальцами.
// Кнопки плавающего окна видео (аналог FloatingVideo.kt): рисуются в самой странице поверх закреплённого ролика.
// Зум свой (растягивается только закреплённый ролик или кадр плеера): масштаб страницы после перезапуска из скрипта не вернуть.
(function(){
try{
  var D=document,W=window;
  if(D.getElementById('__ltfloat'))return 1;
  var NS='http://www.w3.org/2000/svg';
  function send(s){try{W.ipc.postMessage('ltv:'+s);}catch(e){}}
  function css(el,s){el.style.cssText=s+';visibility:visible!important;box-sizing:border-box;margin:0;padding:0';}
  var root=D.createElement('div');root.id='__ltfloat';
  css(root,'position:fixed;left:0;top:0;right:0;bottom:0;z-index:2147483647;user-select:none');
  var box=D.createElement('div');
  css(box,'position:absolute;left:0;top:0;right:0;bottom:0;background:rgba(0,0,0,.35)');
  root.appendChild(box);
  function shape(svg,tag,at){var e=D.createElementNS(NS,tag),k;for(k in at)e.setAttribute(k,at[k]);e.style.visibility='visible';svg.appendChild(e);return e;}
  function button(pos,size,circle){
    var s=D.createElementNS(NS,'svg');s.setAttribute('viewBox','0 0 10 10');
    css(s,'position:absolute;width:'+size+'px;height:'+size+'px;cursor:pointer;'+pos);
    if(circle)shape(s,'circle',{cx:5,cy:5,r:5,fill:'rgba(0,0,0,.55)'});
    box.appendChild(s);return s;
  }
  function line(s,d){shape(s,'path',{d:d,stroke:'#fff','stroke-width':1.1,'stroke-linecap':'round',fill:'none'});}
  var close=button('left:6px;top:6px',30,true);line(close,'M2.8 2.8L7.2 7.2M7.2 2.8L2.8 7.2');
  var expand=button('right:6px;top:6px',30,true);line(expand,'M2.7 7.3L7.3 2.7M5.3 2.7H7.3V4.7M4.7 7.3H2.7V5.3');
  var play=button('left:50%;top:50%;transform:translate(-50%,-50%)',40,true);
  var pause=shape(play,'path',{d:'M2.7 2.4H4.3V7.6H2.7ZM5.7 2.4H7.3V7.6H5.7Z',fill:'#fff'});
  var tri=shape(play,'path',{d:'M3.4 2.4L7.8 5L3.4 7.6Z',fill:'#fff'});
  tri.style.display='none';
  var grip=button('right:0;bottom:0;cursor:nwse-resize',34,false);line(grip,'M8 4L4 8M8 1L1 8');
  W.__ltFloatPaused=function(p){pause.style.display=p?'none':'';tri.style.display=p?'':'none';};
  var timer=null,shown=true;
  function show(on){shown=on;box.style.display=on?'':'none';clearTimeout(timer);if(on)timer=setTimeout(function(){show(false);},3000);}
  function stop(e){e.preventDefault();e.stopPropagation();}
  function on(el,cmd){
    el.addEventListener('pointerdown',function(e){e.stopPropagation();});
    el.addEventListener('click',function(e){stop(e);send(cmd);show(true);});
  }
  on(close,'close');on(expand,'expand');on(play,'toggle');
  var down=null,rz=null;
  grip.addEventListener('pointerdown',function(e){stop(e);rz={x:e.screenX,w:W.innerWidth};clearTimeout(timer);grip.setPointerCapture(e.pointerId);send('rzstart');});
  grip.addEventListener('pointermove',function(e){if(rz)send('size:'+((rz.w+e.screenX-rz.x)/rz.w).toFixed(3));});
  function rzDone(){if(rz){rz=null;send('rzend');show(true);}}
  grip.addEventListener('pointerup',function(e){stop(e);rzDone();});
  // захват указателя могут отобрать без pointerup: размер всё равно должен сохраниться
  grip.addEventListener('pointercancel',rzDone);
  grip.addEventListener('lostpointercapture',rzDone);
  grip.addEventListener('click',stop);
  root.addEventListener('pointerdown',function(e){if(e.button===0)down={x:e.screenX,y:e.screenY};});
  root.addEventListener('pointermove',function(e){
    if(down&&(e.buttons&1)&&Math.abs(e.screenX-down.x)+Math.abs(e.screenY-down.y)>8){down=null;send('drag');}
  });
  root.addEventListener('pointerup',function(e){stop(e);if(down){down=null;if(shown)send('toggle');show(true);}});
  root.addEventListener('click',stop);
  root.addEventListener('dblclick',stop);
  root.addEventListener('contextmenu',stop);
  D.documentElement.appendChild(root);
  // зум: [масштаб, сдвиг x, сдвиг y], сдвиг — в долях окна; начальное значение — сохранённое для сайта
  var z=(W.__ltZoom||[1,0,0]).slice(),zel=null,zold=null,zsave=null;
  function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
  function unzoom(){
    if(!zel)return;
    for(var k in zold)zel.style.setProperty(k,zold[k][0],zold[k][1]);
    zel=null;
  }
  // плеер во вложенном кадре закрепляется с задержкой, поэтому ролик ищется заново
  function zoom(){
    var el=D.querySelector('[data-ltpin-v]');
    if(el!==zel){
      unzoom();
      if(!el)return;
      zel=el;zold={};
      ['transform','transform-origin'].forEach(function(k){zold[k]=[el.style.getPropertyValue(k),el.style.getPropertyPriority(k)];});
    }
    if(!el)return;
    el.style.setProperty('transform-origin','0 0','important');
    el.style.setProperty('transform','translate('+z[1]*100+'vw,'+z[2]*100+'vh) scale('+z[0]+')','important');
  }
  root.addEventListener('wheel',function(e){
    stop(e);
    var w=W.innerWidth,h=W.innerHeight,k=vv&&vv.scale||1;
    if(e.ctrlKey){
      var s=clamp(z[0]*Math.exp(-clamp(e.deltaY,-25,25)*0.01),1,5),r=s/z[0];
      var cx=(e.clientX-(vv?vv.offsetLeft:0))*k/w,cy=(e.clientY-(vv?vv.offsetTop:0))*k/h;
      z=[s,cx-(cx-z[1])*r,cy-(cy-z[2])*r];
    }else{z[1]-=e.deltaX/w;z[2]-=e.deltaY/h;}
    z[1]=clamp(z[1],1-z[0],0);z[2]=clamp(z[2],1-z[0],0);
    zoom();
    clearTimeout(zsave);
    zsave=setTimeout(save,400);
  },{passive:false});
  function save(){zsave=null;send('z:'+z[0].toFixed(2)+','+z[1].toFixed(3)+','+z[2].toFixed(3));}
  var ztimer=setInterval(zoom,500);
  zoom();
  // position:fixed при щипке привязан к неувеличенной странице: переносим слой в видимую область и гасим её масштаб
  var vv=W.visualViewport;
  function fit(){
    if(!vv)return;
    var k=vv.scale||1,s=root.style;
    s.right=s.bottom='auto';
    s.left=vv.offsetLeft+'px';s.top=vv.offsetTop+'px';
    s.width=vv.width*k+'px';s.height=vv.height*k+'px';
    s.transformOrigin='0 0';s.transform='scale('+1/k+')';
  }
  if(vv){vv.addEventListener('resize',fit);vv.addEventListener('scroll',fit);}
  fit();
  show(true);
  var unpin=W.__ltUnpin;
  W.__ltUnpin=function(){clearTimeout(timer);clearInterval(ztimer);if(zsave){clearTimeout(zsave);save();}unzoom();if(vv){vv.removeEventListener('resize',fit);vv.removeEventListener('scroll',fit);}try{root.parentNode.removeChild(root);}catch(e){}W.__ltFloatPaused=null;if(unpin)unpin();};
  return 1;
}catch(e){return 0;}
})()
