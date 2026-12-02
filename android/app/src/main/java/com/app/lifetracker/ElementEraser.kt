package com.app.lifetracker
// Версия: 1.1 (02.12) — правила действуют на ВСЕХ страницах сайта вкладки: путь страницы больше не проверяется и не запоминается, хост сравнивается без «www.»; выбор селектора сначала пробует запись по классам без `:nth-of-type` (она переживает переход на другую страницу сайта), позиция в списке однотипных соседей — только если иначе не получить единственный элемент. Откат: ElementEraser.kt 1.0.
// Версия: 1.0 (30.11) — «ластик для элемента страницы» на вкладках-сайтах: удерживаете любой элемент (блок, картинку, рекламную «пустышку», целый абзац) — он подсвечивается, а ластик в круговом меню (SiteSelectionMenu) убирает его. Убранное запоминается за вкладкой и применяется при каждой загрузке страницы (стилем display:none, поэтому работает и для блоков, которые сайт дорисовывает позже). Откат: удалить файл и вызовы ElementEraser из SiteSelectionMenu.kt, SelectionMenuWebView.kt, UserTabs.kt, NativeBridge.kt.

/**
 * Скрипты для страницы сайта. Все работают только в главном кадре; в тексте скриптов нет знака доллара: это сырые строки Kotlin.
 *
 *  - [PICK_JS] — по точке касания (px вида) находит элемент, подсвечивает его и запоминает в `window.__ltPickEl`. Поля ввода, contenteditable,
 *    `html` и `body` не берутся. Мелкие строчные теги (span, b, i…) заменяются родителем (не выше трёх уровней). Чужой iframe берётся целиком.
 *  - [COMMIT_JS] — «убрать»: строит CSS-селектор запомненного элемента и возвращает `{h: хост, p: "", s: селектор}` (путь всегда пустой: правило
 *    действует на всех страницах сайта вкладки). Если селектор построить не удалось, элемент просто скрывается до перезагрузки (s = "").
 *  - [CLEAR_JS] — снять подсветку.
 *  - [applyScript] — применение сохранённых правил: ставится на начало документа и вызывается после каждого убирания; правила — стиль
 *    `селектор{display:none!important}`, поэтому сами подхватывают и поздно появившиеся узлы. Смена пути в одностраничных сайтах отслеживается раз в 1,2 с.
 */
internal object ElementEraser {

    private const val APPLY_JS = """(function(){try{
var W=window,D=document;
if(W.top!==W)return;
var DATA=__RULES__;
if(typeof W.__ltEraseSet==='function'){W.__ltEraseSet(DATA);return;}
var ID='__lterase',lp=W.location.pathname;
function nh(x){return String(x||'').toLowerCase().replace(/^www\./,'');}
function build(){
 var o='',h=W.location.hostname,i,r;
 for(i=0;i<DATA.length;i++){
  r=DATA[i];
  if(!r||!r.s||nh(r.h)!==nh(h))continue;
  o+=r.s+'{display:none!important}\n';
 }
 return o;
}
function put(){
 var st=D.getElementById(ID),css=build(),par;
 if(!css){if(st&&st.parentNode)st.parentNode.removeChild(st);return true;}
 par=D.head||D.documentElement;
 if(!par)return false;
 if(!st){st=D.createElement('style');st.id=ID;par.appendChild(st);}
 if(st.textContent!==css)st.textContent=css;
 return true;
}
W.__ltEraseSet=function(d){DATA=d||[];put();};
if(!put()){var m=new MutationObserver(function(){if(put())m.disconnect();});m.observe(D,{childList:true,subtree:true});}
setInterval(function(){var p=W.location.pathname;if(p!==lp||(build()&&!D.getElementById(ID))){lp=p;put();}},1200);
}catch(e){}})();"""

    private const val PICK_JS = """(function(x,y){try{
var W=window,D=document;
if(W.top!==W)return '';
var vv=W.visualViewport,dpr=W.devicePixelRatio||1,sc=(vv&&vv.scale)||1;
var cx=(vv?vv.offsetLeft:0)+x/dpr/sc,cy=(vv?vv.offsetTop:0)+y/dpr/sc;
var el=D.elementFromPoint(cx,cy);
if(!el)return '';
var INL={SPAN:1,B:1,I:1,EM:1,STRONG:1,SMALL:1,FONT:1,U:1,S:1,MARK:1,SUB:1,SUP:1,CODE:1};
while(el.ownerSVGElement)el=el.ownerSVGElement;
var n=0,d='';
while(n<3&&INL[el.tagName]===1&&el.parentElement&&el.parentElement!==D.body&&el.parentElement!==D.documentElement){
 d='';try{d=W.getComputedStyle(el).display;}catch(e1){}
 if(d!=='inline')break;
 el=el.parentElement;n++;
}
if(el===D.documentElement||el===D.body)return '';
var tn=el.tagName;
if(tn==='INPUT'||tn==='TEXTAREA'||tn==='SELECT'||el.isContentEditable)return '';
var old=D.querySelector('[data-ltpick]');
if(old)old.removeAttribute('data-ltpick');
if(!D.getElementById('__ltpickcss')){
 var st=D.createElement('style');st.id='__ltpickcss';
 st.textContent='[data-ltpick]{outline:3px solid rgba(229,57,53,.95)!important;outline-offset:-3px!important;box-shadow:inset 0 0 0 9999px rgba(229,57,53,.14)!important;}';
 (D.head||D.documentElement).appendChild(st);
}
el.setAttribute('data-ltpick','1');
W.__ltPickEl=el;
var r=el.getBoundingClientRect();
return JSON.stringify({ok:1,tag:tn.toLowerCase(),w:Math.round(r.width),h:Math.round(r.height)});
}catch(e){return '';}})(__X__,__Y__)"""

    private const val COMMIT_JS_TEXT = """(function(){try{
var W=window,D=document,el=W.__ltPickEl;
if(!el||!el.isConnected)return '';
function esc(s){return (W.CSS&&W.CSS.escape)?W.CSS.escape(s):String(s).replace(/[^a-zA-Z0-9_\u00a0-\uffff-]/g,function(c){return '\\'+c;});}
function uniq(s){try{return D.querySelectorAll(s).length===1;}catch(e){return false;}}
var BADCLS=/[0-9]{3,}|^(css|sc|jsx|emotion|styled)[-_]|(^|[-_])(hover|active|focus|open|opened|show|shown|hide|hidden|visible|selected|current|loaded|loading|lazy|lazyloaded)([-_]|(?![\s\S]))/i;
var AD=/(^|[^a-z])(ad|ads|adv|advert|advertisement|banner|banners|promo|sponsor|sponsored|reklam[a-z]*|adfox|rtb|adslot|adsense)([^a-z]|(?![\s\S]))|реклам/i;
function okId(id){return !!id&&id.length<60&&!/[0-9]{4,}/.test(id)&&!/^[a-f0-9]{10,}/i.test(id);}
function clsOf(n){
 var c=typeof n.className==='string'?n.className:(n.getAttribute('class')||''),a=c.split(/\s+/),o=[],i;
 for(i=0;i<a.length&&o.length<2;i++){if(a[i]&&a[i].length<40&&!BADCLS.test(a[i]))o.push(esc(a[i]));}
 return o;
}
function selFor(node){
 var parts=[],n=node,i,tag,cl,part,plain,p,k,m,c,s;
 for(i=0;n&&n.nodeType===1&&i<14;i++,n=n.parentElement){
  tag=n.tagName.toLowerCase();
  if(tag==='html')break;
  if(tag==='body'){parts.unshift('body');break;}
  if(okId(n.id)){parts.unshift('#'+esc(n.id));break;}
  cl=clsOf(n);
  part=tag+(cl.length?'.'+cl.join('.'):'');
  plain=[part].concat(parts).join('>');
  if(cl.length&&uniq(plain))return plain;
  p=n.parentElement;k=0;m=0;
  if(p){for(c=p.firstElementChild;c;c=c.nextElementSibling){if(c.tagName===n.tagName){m++;if(c===n)k=m;}}}
  if(m>1)part+=':nth-of-type('+k+')';
  parts.unshift(part);
  s=parts.join('>');
  if(uniq(s))return s;
 }
 s=parts.join('>');
 return uniq(s)?s:'';
}
el.removeAttribute('data-ltpick');
var sel=selFor(el);
try{var gs=W.getSelection();if(gs)gs.removeAllRanges();}catch(e2){}
if(!sel)el.style.setProperty('display','none','important');
var ps=D.getElementById('__ltpickcss');
if(ps&&ps.parentNode)ps.parentNode.removeChild(ps);
W.__ltPickEl=null;
return JSON.stringify({h:W.location.hostname,p:'',s:sel||''});
}catch(e){return '';}})()"""

    private const val CLEAR_JS_TEXT = """(function(){try{
var W=window,D=document,o=D.querySelector('[data-ltpick]');
if(o)o.removeAttribute('data-ltpick');
W.__ltPickEl=null;
var s=D.getElementById('__ltpickcss');
if(s&&s.parentNode)s.parentNode.removeChild(s);
}catch(e){}return 1;})()"""

    const val COMMIT_JS: String = COMMIT_JS_TEXT
    const val CLEAR_JS: String = CLEAR_JS_TEXT

    /** Скрипт применения правил; [rulesJson] — JSON-массив `[{"h":"хост","p":"путь или пусто","s":"селектор"}]`. */
    fun applyScript(rulesJson: String): String = APPLY_JS.replace("__RULES__", rulesJson)

    /** Скрипт выбора элемента под точкой касания ([x], [y] — px вида WebView). */
    fun pickJs(x: Float, y: Float): String =
        PICK_JS.replace("__X__", x.toString()).replace("__Y__", y.toString())
}
