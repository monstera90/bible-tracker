package com.app.lifetracker
// Версия: 2.0 (30.11) — серые пустые блоки, которые оставались после блокировки рекламы по DNS, теперь убираются сами. Было: скрывались только узлы со словом «ad/реклама» в id/классе и проверялись один-два раза после загрузки, поэтому «пустышка» с обычным классом, «мёртвый» iframe с чужим адресом и блоки, опустевшие позже, оставались. Стало: (1) мёртвые рекламные iframe распознаются по адресу (ad-/ads-/banner-домены, известные рекламные сети, пути /pagead/ и т. п.) и скрываются вместе с пустой обёрткой; (2) серый пустой блок (без текста, картинок, видео, ссылок и полей, фон — серый, не картинка) скрывается, когда простоял пустым ≥ 3,5 с, — имя класса не нужно; если в нём позже появился текст или крупная картинка, он возвращается; (3) пересканирование на всём пути загрузки и после каждой пачки изменений страницы, а не только в первые секунды; (4) слова «banner/promo/teaser/partner» считаются признаком рекламы только для пустого узла без фоновой картинки; (5) в id/class теперь учитываются aria-label и data-testid. Откат: AdHider.kt 1.0 (UserTabs.kt не менялся по этой части).
// Версия: 1.0 (24.11) — скрытие пустых рекламных блоков на страницах вкладок-сайтов (UserTabs). Сеть не трогает: сами запросы рекламы режет ваш блокировщик,
// а здесь убираются «пустышки», которые от неё остаются (рамка, подпись «Реклама», пустой <ins>, обёртка с отступами). Откат: удалить файл и вызовы AdHider из UserTabs.kt.

/**
 * Скрипт для страницы. Ставится на начало документа (WebViewCompat.addDocumentStartJavaScript) и работает только в главном кадре.
 *
 * Три правила:
 *  1. Известные рекламные места (Google AdSense / Ad Manager, Яндекс РСЯ, AdFox, data-ad-slot) и iframe с адресом рекламной сети скрываются сразу стилем.
 *  2. Узел, у которого в id, классе, aria-label или data-testid есть слово «ad / ads / advert / реклама…», скрывается, только если в нём пусто:
 *     нет текста (кроме подписи «Реклама», «Advertisement», «Закрыть»), заметных картинок, видео и чужих кадров (рекламный iframe внутри такого узла пустотой не мешает).
 *     Если после этого пустым остался родитель без своего id (подпись и отступы вокруг слота), скрывается и он — не выше трёх уровней.
 *     Слабые слова (banner, promo, teaser, partner) работают так же, но только если у узла нет фоновой картинки.
 *  3. Серый пустой блок без всяких рекламных слов: ≥ 100×40 px, без текста, картинок, видео, ссылок, полей и живых iframe, с однотонным серым фоном (без фоновой
 *     картинки и без содержимого в ::before/::after), не внутри ссылки/кнопки. Скрывается, когда простоял пустым дольше STABLE_MS (заглушки загрузки успевают заполниться).
 *     Если в скрытом таким образом блоке позже появился текст или крупная картинка — он возвращается и больше не трогается.
 * Узел с настоящим содержимым не трогается. Слово «banner» само по себе рекламой не считается (под ним бывают плашки cookies и заставки).
 * `window.__ltAdHideOff()` — выключить: всё скрытое возвращается, наблюдатель останавливается.
 * В тексте скрипта нет знака доллара: это сырая строка Kotlin.
 */
internal object AdHider {
    const val JS = """(function(){try{
var W=window,D=document;
if(W.top!==W||W.__ltAdHide)return;
W.__ltAdHide=1;
var STYLE_ID='__ltadh',ATTR='data-ltadh',OKA='data-ltadok',STABLE_MS=3500;
var done=[],soft=[],off=false,timer=0,ctimer=0,obs=null,pending=[],full=true;
var CSS='ins.adsbygoogle,.adsbygoogle,[id^="google_ads_"],[id^="div-gpt-ad"],[id^="yandex_rtb_"],[id^="adfox_"],[data-ad-slot],[data-ad-client],[data-ad-unit],[data-adunit],[data-adfox-id],'
+'iframe[src*="doubleclick.net"],iframe[src*="googlesyndication.com"],iframe[id^="google_ads_iframe"],iframe[src*="/adfox"],'
+'iframe[src*="an.yandex.ru"],iframe[src*="yandexadexchange"],iframe[src*="/ads/"],iframe[src*="/pagead/"],iframe[src*="//ads."],iframe[src*="//ad."],iframe[src*="//adv."],'
+'iframe[src*="adriver"],iframe[src*="criteo"],iframe[src*="taboola"],iframe[src*="outbrain"],iframe[src*="adnxs"],iframe[src*="mgid.com"],iframe[src*="adskeeper"]{display:none!important;}'
+'['+ATTR+']{display:none!important;}';
function addStyle(){
 var p=D.head||D.documentElement;
 if(!p||D.getElementById(STYLE_ID))return !!D.getElementById(STYLE_ID);
 var s=D.createElement('style');s.id=STYLE_ID;s.textContent=CSS;p.appendChild(s);return true;
}
if(!addStyle()){
 var m0=new MutationObserver(function(){if(addStyle())m0.disconnect();});
 m0.observe(D,{childList:true,subtree:true});
}
var WORDS={ad:1,ads:1,adv:1,advert:1,adverts:1,advertisement:1,advertising:1,advertorial:1,adsense:1,adslot:1,adunit:1,adbox:1,adwrap:1,adwrapper:1,adcontainer:1,adplace:1,adholder:1,adzone:1,
 sponsored:1,sponsor:1,reklama:1,reklam:1,rekl:1,adfox:1,rtb:1,promoblock:1,rsya:1,
 'реклама':1,'рекламный':1,'рекламы':1,'рекламное':1};
var WEAK={banner:1,banners:1,promo:1,promos:1,teaser:1,partner:1,partners:1,sponsorship:1};
var SKIP={HTML:1,BODY:1,HEAD:1,MAIN:1,ARTICLE:1,HEADER:1,FOOTER:1,NAV:1,FORM:1,SCRIPT:1,STYLE:1,LINK:1,META:1,NOSCRIPT:1,TEMPLATE:1,A:1,P:1,LI:1,TR:1,TD:1,TH:1,TABLE:1,H1:1,H2:1,H3:1,UL:1,OL:1};
var BAD_HOST=/(doubleclick|googlesyndication|googleadservices|adservice\.google|adfox|an\.yandex|yandexadexchange|mc\.yandex|yabs\.yandex|criteo|taboola|outbrain|adriver|begun|bidswitch|adnxs|rubiconproject|pubmatic|smartadserver|amazon-adsystem|mail\.ru\/ads|top-fwz1\.mail|rambler\.ru\/ad|adform|adsrvr|moatads|teads\.tv|mgid\.com|marketgid|adskeeper|rtbhouse|openx\.net|admixer|buzzoola|directadvert|adnow|admitad|adsterra|exoclick|popads|propellerads|trafficjunky|relap\.io|otm-r\.com|betweendigital|segmento\.ru|adx\.|adserver)/i;
var AD_LABELS={ad:1,ads:1,adv:1,adx:1,adsrv:1,adserver:1,adservice:1,adsystem:1,advert:1,adverts:1,advertising:1,banner:1,banners:1,rtb:1,dsp:1,ssp:1,adfox:1,adriver:1};
var VIDEO_OK=/(youtube\.com|youtube-nocookie\.com|youtu\.be|vimeo\.com|rutube\.ru|vk\.com|vkvideo\.ru|ok\.ru|dailymotion\.com|twitch\.tv|player\.)/i;
var LABEL=/(реклама|рекламный блок|рекламное объявление|ads? by [a-z ]+|advertisements?|advertising|sponsored( content)?|спонсорский|закрыть|скрыть|close|пропустить|skip|[×✕✖]+)/gi;
function tokens(s){
 if(!s||!s.trim())return [];
 return s.replace(/([a-zа-я])([A-ZА-Я])/g,function(m,a,b){return a+' '+b;}).toLowerCase().split(/[^a-z0-9а-я]+/);
}
function attrStr(el){
 var c=typeof el.className==='string'?el.className:(el.getAttribute&&el.getAttribute('class'))||'';
 return (el.id||'')+' '+c+' '+((el.getAttribute&&el.getAttribute('aria-label'))||'')+' '+((el.getAttribute&&el.getAttribute('data-testid'))||'');
}
// 2 — сильное слово (реклама), 1 — слабое (banner, promo…), 0 — нет
function wordKind(el){
 var t=tokens(attrStr(el)),i,k=0;
 for(i=0;i<t.length;i++){
  if(!t[i])continue;
  if(WORDS[t[i]]===1)return 2;
  if(WEAK[t[i]]===1)k=1;
 }
 return k;
}
function hasWord(el){return wordKind(el)===2;}
function box(el){return el.getBoundingClientRect();}
function strip(t){return t.replace(LABEL,'').replace(/[\s\u00a0.,:;!?|\-–—·•()\[\]\/\\]+/g,'');}
function realText(el){
 var t='';
 try{t=(el.innerText!=null?el.innerText:el.textContent)||'';}catch(e){}
 return strip(t);
}
// текст без скриптов и стилей — годится и для скрытого узла (у него innerText = textContent вместе с кодом рекламы)
function plainText(el){
 var w,n,t='',p;
 try{w=D.createTreeWalker(el,4,null,false);}catch(e){return '';}
 while((n=w.nextNode())){
  p=n.parentNode&&n.parentNode.tagName;
  if(p==='SCRIPT'||p==='STYLE'||p==='NOSCRIPT'||p==='TEMPLATE')continue;
  t+=n.nodeValue;
  if(t.length>300)break;
 }
 return strip(t);
}
function frameHost(src){try{return new URL(src,W.location.href).hostname;}catch(e){return '';}}
// iframe с адресом рекламной сети (по адресу, не по размеру)
function adFrame(f){
 var src=f.getAttribute('src')||'',h,ls,i,l;
 if(!src||src==='about:blank')return false;
 if(BAD_HOST.test(src))return true;
 h=frameHost(src);
 if(h){
  ls=h.toLowerCase().split('.');
  for(i=0;i<ls.length-1;i++){l=ls[i].replace(/[0-9-]+/g,'');if(AD_LABELS[l]===1)return true;}
 }
 return /\/(pagead|gampad|adserver|adframe|adview|banners?|adsbygoogle)[\/?]/i.test(src);
}
// внутри узла с рекламным словом любой чужой iframe, кроме видеоплееров, — рекламный кадр
function inAdFrameOk(f){
 var src=f.getAttribute('src')||'';
 return VIDEO_OK.test(src);
}
function hasContent(el){
 if(realText(el).length>0)return true;
 var q=el.querySelectorAll('img,video,canvas,picture,audio,input,textarea,select,object,embed,svg,iframe'),i,n,r,tag;
 for(i=0;i<q.length;i++){
  n=q[i];tag=n.tagName;
  r=box(n);
  if(tag==='IFRAME'){
   if(adFrame(n)||!inAdFrameOk(n))continue;
   if(r.width<2||r.height<2)continue;
   return true;
  }
  if(tag==='IMG'){if(r.width>=20&&r.height>=20)return true;continue;}
  if(tag==='SVG'||tag==='svg'){if(r.width>=40&&r.height>=40)return true;continue;}
  if(tag==='INPUT'&&n.type==='hidden')continue;
  if(r.width>=2&&r.height>=2)return true;
 }
 return false;
}
function hide(el){
 el.setAttribute(ATTR,'1');done.push(el);
}
function bgImage(el){
 try{return W.getComputedStyle(el).backgroundImage!=='none';}catch(e){return false;}
}
function climb(el){
 var p=el.parentElement,lvl=0,pr;
 while(p&&lvl<3&&SKIP[p.tagName]!==1&&!p.hasAttribute(ATTR)){
  if(p.id&&!hasWord(p))break;
  pr=box(p);
  if(pr.height>400)break;
  if(p.children.length>4)break;
  if(hasContent(p))break;
  hide(p);
  p=p.parentElement;lvl++;
 }
}
function tryHide(el){
 if(el.nodeType!==1||SKIP[el.tagName]===1||el.hasAttribute(ATTR)||el.hasAttribute(OKA))return;
 if(el.tagName==='IFRAME'&&adFrame(el)){hide(el);climb(el);return;}
 var k=wordKind(el);
 if(!k)return;
 var r=box(el),vh=W.innerHeight||800,vw=W.innerWidth||400;
 if(r.height>vh*0.8&&r.width>vw*0.6)return;
 if(hasContent(el))return;
 if(k===1&&bgImage(el))return;
 hide(el);
 climb(el);
}
function sweepNodes(list){
 var i,j,n,all;
 for(i=0;i<list.length;i++){
  n=list[i];
  if(!n||n.nodeType!==1)continue;
  tryHide(n);
  if(n.querySelectorAll){all=n.querySelectorAll('iframe,[id],[class],[aria-label],[data-testid]');for(j=0;j<all.length;j++)tryHide(all[j]);}
 }
}
// ---- серые пустые блоки без рекламных слов ----
function parseRgb(s){
 var m=/rgba?\(\s*([0-9.]+)[ ,]+([0-9.]+)[ ,]+([0-9.]+)(?:[ ,/]+([0-9.]+%?))?\s*\)/.exec(s||'');
 if(!m)return null;
 var a=m[4]==null?1:(m[4].indexOf('%')>0?parseFloat(m[4])/100:parseFloat(m[4]));
 return {r:+m[1],g:+m[2],b:+m[3],a:a};
}
function isGray(c){
 if(!c||c.a<0.5)return false;
 var mx=Math.max(c.r,c.g,c.b),mn=Math.min(c.r,c.g,c.b);
 return mx-mn<=22&&mx<=250&&mn>=30;
}
function pseudoHas(n,w){
 try{
  var c=W.getComputedStyle(n,w).content;
  return !!c&&c!=='none'&&c!=='normal'&&c!=='""'&&c!=="''";
 }catch(e){return false;}
}
function grayEmpty(n){
 var cs,bg,q,i,f,all,k,ccs,cb;
 if(n.children.length>5)return false;
 try{if(n.closest&&n.closest('a,button,label,[role="button"],[onclick],[contenteditable],nav,header,form'))return false;}catch(e){}
 if(n.querySelector('img,picture,video,canvas,svg,object,embed,audio,input,textarea,select,button,a,[role="img"],[role="progressbar"],[role="separator"],[contenteditable]'))return false;
 q=n.querySelectorAll('iframe');
 for(i=0;i<q.length;i++){f=q[i];if(!adFrame(f)){var fr=box(f);if(fr.width>=2&&fr.height>=2)return false;}}
 if(realText(n).length>0)return false;
 cs=W.getComputedStyle(n);
 if(cs.display==='none'||cs.visibility==='hidden'||parseFloat(cs.opacity)===0)return false;
 if(cs.position==='fixed'||cs.position==='sticky')return false;
 if(cs.backgroundImage!=='none')return false;
 bg=parseRgb(cs.backgroundColor);
 if(!isGray(bg))return false;
 if(pseudoHas(n,'::before')||pseudoHas(n,'::after'))return false;
 all=n.querySelectorAll('*');
 for(k=0;k<all.length&&k<30;k++){
  ccs=W.getComputedStyle(all[k]);
  if(ccs.display==='none')continue;
  if(ccs.backgroundImage!=='none')return false;
  cb=parseRgb(ccs.backgroundColor);
  if(cb&&cb.a>=0.5&&(Math.abs(cb.r-bg.r)>25||Math.abs(cb.g-bg.g)>25||Math.abs(cb.b-bg.b)>25))return false;
 }
 return true;
}
function softHide(n){
 hide(n);soft.push(n);
 // обёртка, в которой кроме этого блока ничего нет (рамка, подпись «Реклама»), уходит вместе с ним
 var p=n.parentElement,lvl=0,pr;
 while(p&&lvl<3&&SKIP[p.tagName]!==1&&!p.hasAttribute(ATTR)&&!p.id){
  pr=box(p);
  if(pr.height>400||p.children.length>1)break;
  if(realText(p).length>0)break;
  hide(p);soft.push(p);
  p=p.parentElement;lvl++;
 }
}
function recheckSoft(){
 var i,n,keep=[],back,q,j,m;
 for(i=0;i<soft.length;i++){
  n=soft[i];
  if(!n||!n.isConnected||!n.hasAttribute(ATTR))continue;
  back=plainText(n).length>=3;
  if(!back){
   q=n.querySelectorAll('img,video');
   for(j=0;j<q.length;j++){
    m=q[j];
    if(m.tagName==='VIDEO'||(m.naturalWidth>=40&&m.naturalHeight>=40)){back=true;break;}
   }
  }
  if(back){n.removeAttribute(ATTR);n.setAttribute(OKA,'1');}
  else keep.push(n);
 }
 soft=keep;
}
function sweepGray(){
 if(off||!D.body)return;
 recheckSoft();
 var now=Date.now(),all=D.querySelectorAll('div,section,aside,span,ins,figure,center'),i,n,r,cnt=0,wake=0,left;
 for(i=0;i<all.length&&cnt<5000;i++){
  n=all[i];
  if(n.hasAttribute(ATTR)||n.hasAttribute(OKA))continue;
  r=box(n);
  if(r.width<100||r.height<40||r.height>700){n.__ltt=0;continue;}
  cnt++;
  if(!grayEmpty(n)){n.__ltt=0;continue;}
  if(!n.__ltt){n.__ltt=now;if(!wake||wake>STABLE_MS)wake=STABLE_MS;continue;}
  left=STABLE_MS-(now-n.__ltt);
  if(left>0){if(!wake||left<wake)wake=left;continue;}
  softHide(n);
 }
 // блок замечен пустым, но ещё не простоял нужного: проверим его ровно тогда
 if(wake)laterGray(wake+150);
}
function run(){
 timer=0;if(off)return;
 var list=full?[D.body||D.documentElement]:pending;
 pending=[];full=false;
 if(list[0])sweepNodes(list);
}
function runGray(){ctimer=0;try{sweepGray();}catch(e){}}
function later(ms){if(!timer&&!off)timer=setTimeout(run,ms);}
function laterGray(ms){if(!ctimer&&!off)ctimer=setTimeout(runGray,ms);}
function start(){
 if(off)return;
 try{
  obs=new MutationObserver(function(ms){
   for(var i=0;i<ms.length;i++){
    var a=ms[i].addedNodes;
    for(var j=0;j<a.length;j++)if(a[j].nodeType===1)pending.push(a[j]);
    if(ms[i].type==='attributes'&&ms[i].target.nodeType===1)pending.push(ms[i].target);
   }
   if(pending.length>400)full=true;
   later(600);
   laterGray(STABLE_MS+500);
  });
  obs.observe(D.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:['class','id','src']});
 }catch(e){}
 later(300);
 laterGray(1200);
 W.addEventListener('load',function(){
  full=true;later(500);
  setTimeout(function(){full=true;later(0);laterGray(0);},2500);
  setTimeout(function(){full=true;later(0);laterGray(0);},6000);
  setTimeout(function(){full=true;later(0);laterGray(0);},12000);
  setTimeout(function(){full=true;later(0);laterGray(0);},25000);
  laterGray(1000);
 });
}
if(D.readyState==='loading')D.addEventListener('DOMContentLoaded',start);else start();
W.__ltAdHideOff=function(){
 off=true;
 try{if(obs)obs.disconnect();}catch(e){}
 if(timer){clearTimeout(timer);timer=0;}
 if(ctimer){clearTimeout(ctimer);ctimer=0;}
 for(var i=0;i<done.length;i++){try{done[i].removeAttribute(ATTR);}catch(e){}}
 done=[];soft=[];
 try{var s=D.getElementById(STYLE_ID);if(s&&s.parentNode)s.parentNode.removeChild(s);}catch(e){}
 try{delete W.__ltAdHide;delete W.__ltAdHideOff;}catch(e){W.__ltAdHide=0;}
};
}catch(e){}})();"""
}
