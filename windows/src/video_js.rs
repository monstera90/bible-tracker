// Версия: 1.1 (24.12) — PIN_CHAIN_JS и PIN_PLAYER_JS: закрепление кадра с плеером по цепочке вложенных кадров.
// Версия: 1.0 (24.12) — скрипты поиска, паузы и закрепления видео на сайтах. Перенесены из UserTabs.kt (Android);
// отличие одно: закреплённое видео занимает всё окно (100vw×100vh). Правите там — правьте и здесь.

pub const PIN_VIDEO_PICK: &str = r##"(function(){try{var D=document,W=window;
if(W.__ltUnpin){try{W.__ltUnpin();}catch(e){}}
var vs=D.getElementsByTagName('video'),best=null,ba=-1,i;
for(i=0;i<vs.length;i++){var v=vs[i];
if(v.paused||v.ended||v.readyState<2||!v.videoWidth||!v.videoHeight||v.loop)continue;
if(v.muted&&!(v.duration>60||!isFinite(v.duration)))continue;
var r=v.getBoundingClientRect();if(r.width<160)continue;
var a=r.width*r.height;if(a>ba){ba=a;best=v;}}
if(!best)return [0];
var asp=best.videoHeight/best.videoWidth;
"##;

pub const PIN_FRAME_PICK: &str = r##"(function(CROSS){try{var D=document,W=window;
if(W.__ltUnpin){try{W.__ltUnpin();}catch(e){}}
var fs=D.getElementsByTagName('iframe'),best=null,ba=-1,i;
for(i=0;i<fs.length;i++){var f=fs[i];
var r=f.getBoundingClientRect();if(r.width<160||r.height<90)continue;
try{var cs=W.getComputedStyle(f);if(cs.visibility==='hidden'||cs.display==='none')continue;}catch(e){}
var ok=!!CROSS;
if(!ok){try{var d=f.contentDocument;if(d){var vv=d.querySelectorAll('video'),j;
for(j=0;j<vv.length;j++){var q=vv[j];if(!q.paused&&!q.ended&&q.readyState>=2&&!q.loop){ok=true;break;}}}}catch(e){}}
if(!ok)continue;
var a=r.width*r.height;if(a>ba){ba=a;best=f;}}
if(!best)return [0];
var br=best.getBoundingClientRect();
var asp=br.height/br.width;
"##;

pub const PIN_APPLY: &str = r##"var sy=W.pageYOffset||D.documentElement.scrollTop||0;
var iw=W.innerWidth,ih=W.innerHeight;
var bw=iw,bh=iw*asp;if(bh>ih){bh=ih;bw=ih/asp;}
bw=Math.round(bw);bh=Math.round(bh);
var anc=[],n=best.parentNode;
while(n&&n!==D&&n.nodeType===1){anc.push(n);n=n.parentNode;}
for(i=0;i<anc.length;i++)anc[i].setAttribute('data-ltpin-a','1');
best.setAttribute('data-ltpin-v','1');
var st=D.createElement('style');st.id='__ltpin';
st.textContent='html,body{background:#000!important;}'
+'html[data-ltpin-a],body[data-ltpin-a]{overflow:hidden!important;}'
+'body *{visibility:hidden!important;}'
+'[data-ltpin-a]{transform:none!important;filter:none!important;perspective:none!important;contain:none!important;will-change:auto!important;clip-path:none!important;}'
+'[data-ltpin-v]{visibility:visible!important;display:block!important;position:fixed!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;'
+'width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;'
+'margin:0!important;padding:0!important;border:0!important;transform:none!important;object-fit:contain!important;background:#000!important;opacity:1!important;z-index:2147483647!important;}';
(D.head||D.documentElement).appendChild(st);
W.__ltUnpin=function(){try{for(var k=0;k<anc.length;k++)anc[k].removeAttribute('data-ltpin-a');
best.removeAttribute('data-ltpin-v');}catch(e){}
try{if(st.parentNode)st.parentNode.removeChild(st);}catch(e){}
try{W.scrollTo(0,sy);}catch(e){}W.__ltUnpin=null;};
return [1,iw,ih,bw,bh];}catch(e){return [0];}})"##;

pub const MEDIA_JS: &str = r##"(function(){try{var D=document,W=window;
function hook(w){try{var d=w.document;if(w.__ltHooked){w.__ltVis=1;return;}w.__ltHooked=1;w.__ltVis=1;
var P=w.Document&&w.Document.prototype;
function real(n){try{var g=Object.getOwnPropertyDescriptor(P,n);return g&&g.get?g.get.call(d):undefined;}catch(e){return undefined;}}
try{Object.defineProperty(d,'hidden',{configurable:true,get:function(){return w.__ltVis===1?false:real('hidden');}});}catch(e){}
try{Object.defineProperty(d,'webkitHidden',{configurable:true,get:function(){return w.__ltVis===1?false:real('webkitHidden');}});}catch(e){}
try{Object.defineProperty(d,'visibilityState',{configurable:true,get:function(){return w.__ltVis===1?'visible':real('visibilityState');}});}catch(e){}
try{Object.defineProperty(d,'webkitVisibilityState',{configurable:true,get:function(){return w.__ltVis===1?'visible':real('webkitVisibilityState');}});}catch(e){}
try{var hf=d.hasFocus;d.hasFocus=function(){return w.__ltVis===1?true:hf.call(d);};}catch(e){}
var ev=['visibilitychange','webkitvisibilitychange','blur'];
for(var i=0;i<ev.length;i++){w.addEventListener(ev[i],function(e){if(w.__ltVis!==1)return;if(e.type==='blur'&&e.target!==w&&e.target!==d)return;e.stopImmediatePropagation();},true);}
}catch(e){}}
function pick(root,out){var els=root.querySelectorAll('video,audio'),i;for(i=0;i<els.length;i++){var v=els[i];
if(v.paused||v.ended||v.readyState<2||v.loop)continue;
var long=(v.duration>60||!isFinite(v.duration));
if(v.muted&&!long)continue;
var s=(v.tagName==='VIDEO'?1000000000:0)+(long?100000000:0)+(v.videoWidth||0)*(v.videoHeight||0);
out.push([s,v]);}}
function deep(root,out,dep){if(dep>3)return;var all=root.querySelectorAll('*'),i,n=all.length>5000?5000:all.length;
for(i=0;i<n;i++){var e=all[i];
if(e.shadowRoot){pick(e.shadowRoot,out);deep(e.shadowRoot,out,dep+1);}
if(e.tagName==='IFRAME'){try{var d=e.contentDocument;if(d){pick(d,out);deep(d,out,dep+1);}}catch(x){}}}}
var c=[];pick(D,c);if(!c.length)deep(D,c,0);
if(!c.length)return [0];
var best=null,sc=-1,i;for(i=0;i<c.length;i++){if(c[i][0]>sc){sc=c[i][0];best=c[i][1];}}
try{var old=W.__ltMediaEl;if(old&&old!==best)old.removeAttribute('data-ltmedia');}catch(e){}
W.__ltMediaEl=best;best.setAttribute('data-ltmedia','1');
hook(W);
try{var ow=best.ownerDocument&&best.ownerDocument.defaultView;if(ow&&ow!==W)hook(ow);}catch(e){}
return [1];}catch(e){return [0];}})()"##;

pub const MEDIA_EL_JS: &str = r##"var W=window,v=(W.__ltMediaEl&&W.__ltMediaEl.isConnected)?W.__ltMediaEl:document.querySelector('[data-ltmedia]');"##;

pub const MEDIA_STATE_JS: &str = r##"(function(){try{var W=window,v=(W.__ltMediaEl&&W.__ltMediaEl.isConnected)?W.__ltMediaEl:document.querySelector('[data-ltmedia]');if(!v)return [0];var t='';try{var m=navigator.mediaSession&&navigator.mediaSession.metadata;if(m&&m.title)t=String(m.title);}catch(e){}if(!t)t=document.title||'';var pe=W.__ltPlayErr||'';W.__ltPlayErr='';return [1,v.paused?1:0,v.ended?1:0,t.slice(0,120),Math.round(v.currentTime||0),v.readyState|0,pe];}catch(e){return [0];}})()"##;

pub const MEDIA_TOGGLE_JS: &str = r##"(function(){var W=window,v=(W.__ltMediaEl&&W.__ltMediaEl.isConnected)?W.__ltMediaEl:document.querySelector('[data-ltmedia]');if(!v)return [0];if(v.paused){try{v.play();}catch(e){}}else{v.pause();}return [1,v.paused?1:0];})()"##;

pub const MEDIA_PLAY_JS: &str = r##"(function(){var W=window,v=(W.__ltMediaEl&&W.__ltMediaEl.isConnected)?W.__ltMediaEl:document.querySelector('[data-ltmedia]');if(!v)return [0];if(v.paused&&!v.ended){try{var p=v.play();if(p&&p.catch)p.catch(function(e){W.__ltPlayErr=(e&&e.name)||'err';});}catch(e){}}return [1];})()"##;

pub const MEDIA_PAUSE_JS: &str = r##"(function(){var W=window,v=(W.__ltMediaEl&&W.__ltMediaEl.isConnected)?W.__ltMediaEl:document.querySelector('[data-ltmedia]');if(v){try{v.pause();}catch(e){}}W.__ltVis=0;try{var ow=v&&v.ownerDocument&&v.ownerDocument.defaultView;if(ow)ow.__ltVis=0;}catch(e){}return 1;})()"##;

pub const MEDIA_RESTORE_JS: &str = r##"(function(){var W=window,v=(W.__ltMediaEl&&W.__ltMediaEl.isConnected)?W.__ltMediaEl:document.querySelector('[data-ltmedia]');W.__ltVis=0;try{var ow=v&&v.ownerDocument&&v.ownerDocument.defaultView;if(ow)ow.__ltVis=0;}catch(e){}return 1;})()"##;

pub const FRAME_JS: &str = r##"(function(){try{var W=window,D=document;
if(W===W.top||W.__ltFrm)return;W.__ltFrm=1;
function def(o,n,val){try{Object.defineProperty(o,n,{configurable:true,get:function(){return val;}});}catch(e){}}
def(D,'hidden',false);def(D,'webkitHidden',false);def(D,'visibilityState','visible');def(D,'webkitVisibilityState','visible');
try{D.hasFocus=function(){return true;};}catch(e){}
function stop(e){if(e.type==='blur'&&e.target!==W&&e.target!==D)return;e.stopImmediatePropagation();}
var ev=['visibilitychange','webkitvisibilitychange','blur'],i;
for(i=0;i<ev.length;i++){W.addEventListener(ev[i],stop,true);D.addEventListener(ev[i],stop,true);}
function init(){var B=W.ltFrameBridge,lt=0;
function pick(){var els=D.querySelectorAll('video,audio'),best=null,sc=-1,j;
for(j=0;j<els.length;j++){var v=els[j];if(v.loop)continue;
var lg=(v.duration>60||!isFinite(v.duration));if(v.muted&&!lg)continue;
var s=(v.paused?0:1000000000)+(v.tagName==='VIDEO'?100000000:0)+(v.videoWidth||0)*(v.videoHeight||0);
if(s>sc){sc=s;best=v;}}return best;}
function report(e){try{var now=Date.now();if(e&&e.type==='timeupdate'&&now-lt<1000)return;lt=now;var v=pick();
B.postMessage(v?('m|'+(v.paused?1:0)+'|'+(v.ended?1:0)+'|'+Math.round(v.currentTime||0)+'|'+(v.readyState|0)):'n');}catch(x){}}
var me=['play','playing','pause','ended','timeupdate','loadedmetadata','seeked','emptied'],k;
for(k=0;k<me.length;k++){D.addEventListener(me[k],report,true);}
setInterval(report,2000);
B.onmessage=function(e){try{var v=pick();if(!v)return;var c=String(e.data);
if(c==='pause'||(c==='toggle'&&!v.paused)){v.pause();}
else if(c==='play'||c==='toggle'){var p=v.play();if(p&&p.catch)p.catch(function(x){try{B.postMessage('e|'+((x&&x.name)||'err'));}catch(y){}});}
report();}catch(x){}};
report();}
if(W.ltFrameBridge){init();}else{var n=0,tm=setInterval(function(){if(W.ltFrameBridge||++n>30){clearInterval(tm);if(W.ltFrameBridge)init();}},100);}
}catch(e){}})()"##;

pub const UNPIN_JS: &str = r##"(function(){if(window.__ltUnpin){window.__ltUnpin();}if(window.__ltUnpinPlayer){window.__ltUnpinPlayer();}return 1;})()"##;

/// Закрепить именно тот кадр страницы, в котором играет ролик (см. [PIN_CHAIN_JS]); [0] — не вышло.
pub const PIN_PLAYER_JS: &str = r##"(function(){return window.__ltPinPlayer?window.__ltPinPlayer():[0];})()"##;

/// Только Windows, во все кадры: плеер часто вложен кадр в кадр. Кадр с роликом сообщает о себе вверх по цепочке, и каждый
/// уровень растягивает ровно тот iframe, из которого пришло сообщение. Сам ролик не трогается — кнопки плеера остаются.
pub const PIN_CHAIN_JS: &str = r##"(function(){try{var W=window,D=document;
if(W.__ltChain)return;W.__ltChain=1;
var TOP=W===W.top,un=null,want=null;
function frameOf(w){var a=D.getElementsByTagName('iframe'),i;for(i=0;i<a.length;i++){if(a[i].contentWindow===w)return a[i];}return null;}
function undo(){if(un){var f=un;un=null;f();}}
function pin(el){undo();
var sy=W.pageYOffset||0,anc=[],n=el.parentNode,i;
while(n&&n!==D){if(n.nodeType===1){anc.push(n);n=n.parentNode;}else{n=n.host;}}
for(i=0;i<anc.length;i++)anc[i].setAttribute('data-ltpin-a','1');
el.setAttribute('data-ltpin-v','1');
var st=D.createElement('style');
st.textContent='html,body{background:#000!important;}'
+'html[data-ltpin-a],body[data-ltpin-a]{overflow:hidden!important;}'
+'body *{visibility:hidden!important;}'
+'[data-ltpin-a]{transform:none!important;filter:none!important;perspective:none!important;contain:none!important;will-change:auto!important;clip-path:none!important;}'
+'[data-ltpin-v]{visibility:visible!important;display:block!important;position:fixed!important;left:0!important;top:0!important;right:auto!important;bottom:auto!important;'
+'width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;min-width:0!important;min-height:0!important;'
+'margin:0!important;padding:0!important;border:0!important;transform:none!important;opacity:1!important;z-index:2147483646!important;}';
(D.head||D.documentElement).appendChild(st);
un=function(){for(var k=0;k<anc.length;k++)anc[k].removeAttribute('data-ltpin-a');el.removeAttribute('data-ltpin-v');
if(st.parentNode)st.parentNode.removeChild(st);try{W.scrollTo(0,sy);}catch(e){}};}
W.addEventListener('message',function(e){var d=e.data;if(!d)return;
if(!TOP&&e.source===W.top&&(d.__ltc==='pin'||d.__ltc==='unpin')){W.parent.postMessage({__ltpin:d.__ltc==='pin'?1:0},'*');return;}
if(d.__ltpin!==1&&d.__ltpin!==0)return;
var el=frameOf(e.source);if(!el||(TOP&&e.source!==want))return;
if(d.__ltpin)pin(el);else undo();
if(!TOP)W.parent.postMessage({__ltpin:d.__ltpin},'*');});
if(!TOP)return;
var player=null;
W.__ltPinPlayer=function(){try{var f=W.__ltFrame;if(!f||!f.w)return [0];
var s=f.w,i;for(i=0;i<8&&s.parent!==W&&s.parent!==s;i++)s=s.parent;
var el=frameOf(s);if(!el)return [0];
var r=el.getBoundingClientRect(),asp=(r.width>=160&&r.height>=90)?r.height/r.width:0.5625;
want=s;player=f.w;player.postMessage({__ltc:'pin'},'*');
return [1,W.innerWidth,W.innerHeight,1000,Math.round(1000*asp)];}catch(e){return [0];}};
W.__ltUnpinPlayer=function(){if(player){try{player.postMessage({__ltc:'unpin'},'*');}catch(e){}player=null;}undo();};
}catch(e){}})()"##;
