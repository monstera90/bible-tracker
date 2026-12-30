// mail.js — вкладка «Почта» (set2s_28): Gmail (Gmail API) и Outlook / Microsoft 365 (Microsoft Graph). Версия: 1.0 (30.12)
// Вход и выдача токенов идут через мост оболочки (MailAuth.kt). Ключи и токены лежат только на этом устройстве.
(function(){
  var KEY = "ltMail_v1";
  var G = "https://gmail.googleapis.com/gmail/v1/users/me/", M = "https://graph.microsoft.com/v1.0/me/";
  var data;
  try{ data = JSON.parse(localStorage.getItem(KEY)); }catch(e){}
  data = data || { cfg:{}, accounts:[], cur:0 };
  var view = "list", list = [], next = null, listFor = "", open = null, draft = null, status = "", busy = false, signing = false, seq = 0;
  var refreshing = {}, tokenQueue = Promise.resolve();

  function save(){ try{ localStorage.setItem(KEY, JSON.stringify(data)); }catch(e){} }
  function acc(){ return data.accounts[data.cur] || null; }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]; }); }
  function root(){ return document.getElementById("mailRoot"); }
  function say(t){ status = t || ""; var el = root() && root().querySelector(".mail-status"); if(el) el.textContent = status; }
  function bridge(){ var b = window.LifeTrackerNative; return b && typeof b.mailAuthStart === "function" ? b : null; }
  function wait(read){
    return new Promise(function(res, rej){
      (function step(){
        var r; try{ r = JSON.parse(read()); }catch(e){ return rej(e); }
        if(r.pending) return setTimeout(step, 500);
        if(!r.ok) return rej(new Error(r.error));
        res(r);
      })();
    });
  }

  // ---- вход и токены ----
  function provider(type){
    var c = data.cfg;
    if(type === "google") return { id:c.gid, secret:c.gsecret, host:"127.0.0.1",
      auth:"https://accounts.google.com/o/oauth2/v2/auth", token:"https://oauth2.googleapis.com/token",
      scope:"https://www.googleapis.com/auth/gmail.modify", extra:{ access_type:"offline", prompt:"consent select_account" } };
    var base = "https://login.microsoftonline.com/" + encodeURIComponent(c.tenant || "organizations") + "/oauth2/v2.0/";
    return { id:c.mid, host:"localhost", auth:base + "authorize", token:base + "token",
      scope:"offline_access User.Read Mail.ReadWrite Mail.Send", extra:{ prompt:"select_account" } };
  }
  function form(o){ return Object.keys(o).filter(function(k){ return o[k]; }).map(function(k){ return k + "=" + encodeURIComponent(o[k]); }).join("&"); }
  // мост держит один ответ за раз, поэтому запросы токенов идут по очереди
  function tokenPost(p, fields){
    fields.client_id = p.id; fields.client_secret = p.secret;
    var run = tokenQueue.then(function(){
      var b = bridge(), s = JSON.parse(b.mailTokenStart(p.token, form(fields)));
      if(!s.ok) throw new Error(s.error);
      return wait(function(){ return b.mailTokenResult(); }).then(function(r){
        var j = JSON.parse(r.body);
        if(r.status !== 200){ var e = new Error(j.error_description || j.error || "Ошибка " + r.status); e.code = j.error; throw e; }
        return j;
      });
    });
    tokenQueue = run.catch(function(){});
    return run;
  }
  function b64url(bytes){
    var s = ""; for(var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function random(){ return b64url(crypto.getRandomValues(new Uint8Array(32))); }
  function signIn(type){
    var p = provider(type), b = bridge();
    if(!b) return say("Вход работает только в APK. Соберите и установите новую версию приложения.");
    if(!p.id || (type === "google" && !p.secret)){ view = "settings"; draw(); return say("Сначала заполните ключи для этого сервиса."); }
    signing = true;
    var verifier = random(), state = random();
    say("Открываю браузер. После входа вернитесь сюда.");
    crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)).then(function(h){
      var q = { client_id:p.id, response_type:"code", scope:p.scope, state:state, code_challenge:b64url(new Uint8Array(h)), code_challenge_method:"S256" };
      Object.keys(p.extra).forEach(function(k){ q[k] = p.extra[k]; });
      var s = JSON.parse(b.mailAuthStart(p.auth + "?" + form(q) + "&redirect_uri={redirect}", p.host));
      if(!s.ok) throw new Error(s.error);
      return wait(function(){ return b.mailAuthResult(); });
    }).then(function(r){
      var q = new URLSearchParams(r.query);
      if(q.get("state") !== state) throw new Error("Ответ не от этого входа, повторите");
      if(!q.get("code")) throw new Error(q.get("error_description") || q.get("error"));
      return tokenPost(p, { grant_type:"authorization_code", code:q.get("code"), redirect_uri:r.redirect, code_verifier:verifier });
    }).then(function(t){
      var a = { type:type, access:t.access_token, refresh:t.refresh_token, exp:Date.now() + t.expires_in * 1000, email:"" };
      return api(a, type === "google" ? G + "profile" : M).then(function(me){
        a.email = me.emailAddress || me.mail || me.userPrincipalName;
        var i = data.accounts.findIndex(function(x){ return x.type === type && x.email === a.email; });
        if(i < 0) i = data.accounts.push(a) - 1; else data.accounts[i] = a;
        data.cur = i; save(); signing = false; view = "list"; load();
      });
    }).catch(function(e){ signing = false; say("Не удалось войти: " + e.message); });
  }
  function token(a){
    if(a.exp > Date.now() + 60000) return Promise.resolve(a.access);
    var id = a.type + a.email;
    if(!refreshing[id]) refreshing[id] = tokenPost(provider(a.type), { grant_type:"refresh_token", refresh_token:a.refresh }).then(function(t){
      a.access = t.access_token; a.exp = Date.now() + t.expires_in * 1000; if(t.refresh_token) a.refresh = t.refresh_token;
      save(); delete refreshing[id]; return a.access;
    }, function(e){
      delete refreshing[id];
      if(e.code === "invalid_grant") throw new Error("Вход устарел. Добавьте учётную запись заново.");
      throw e;
    });
    return refreshing[id];
  }
  function api(a, url, method, body){
    return token(a).then(function(t){
      var h = { Authorization:"Bearer " + t };
      if(body) h["Content-Type"] = "application/json";
      return fetch(url, { method:method || "GET", headers:h, body:body ? JSON.stringify(body) : undefined });
    }).then(function(r){
      return r.text().then(function(text){
        var j = text ? JSON.parse(text) : {};
        if(!r.ok) throw new Error((j.error && j.error.message) || "Ошибка " + r.status);
        return j;
      });
    });
  }

  // ---- разбор писем ----
  function header(part, name){
    var h = (part.headers || []).filter(function(x){ return x.name.toLowerCase() === name; })[0];
    return h ? h.value : "";
  }
  function decode(s, type){
    var bin = atob(s.replace(/-/g, "+").replace(/_/g, "/")), b = new Uint8Array(bin.length);
    for(var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
    try{ return new TextDecoder("utf-8", { fatal:true }).decode(b); }catch(e){}
    var cs = /charset="?([\w-]+)/i.exec(type);
    try{ return new TextDecoder(cs ? cs[1] : "utf-8").decode(b); }catch(e2){ return new TextDecoder().decode(b); }
  }
  function findPart(p, mime){
    if(p.mimeType === mime && !p.filename && p.body && p.body.data) return decode(p.body.data, header(p, "content-type"));
    for(var i = 0; i < (p.parts || []).length; i++){ var r = findPart(p.parts[i], mime); if(r !== null) return r; }
    return null;
  }
  function person(r){ var e = r && r.emailAddress; return e ? (e.name ? e.name + " <" + e.address + ">" : e.address) : ""; }

  function load(more){
    var a = acc(); if(!a){ draw(); return; }
    var id = a.type + a.email, n = ++seq;
    if(!more && listFor !== id){ list = []; next = null; }
    listFor = id; busy = true; status = "Загружаю…"; draw();
    var req;
    if(a.type === "google"){
      req = api(a, G + "messages?labelIds=INBOX&maxResults=20" + (more ? "&pageToken=" + next : "")).then(function(r){
        return Promise.all((r.messages || []).map(function(m){
          return api(a, G + "messages/" + m.id + "?format=metadata&metadataHeaders=From&metadataHeaders=Subject").then(function(x){
            var t = document.createElement("textarea"); t.innerHTML = x.snippet || "";
            return { id:x.id, from:header(x.payload, "from"), subject:header(x.payload, "subject"), preview:t.value,
              date:+x.internalDate, unread:(x.labelIds || []).indexOf("UNREAD") >= 0 };
          });
        })).then(function(items){ return { items:items, next:r.nextPageToken }; });
      });
    }else{
      req = api(a, more ? next : M + "mailFolders/inbox/messages?$top=20&$orderby=receivedDateTime desc&$select=subject,from,receivedDateTime,isRead,bodyPreview").then(function(r){
        return { next:r["@odata.nextLink"], items:r.value.map(function(x){
          return { id:x.id, from:person(x.from), subject:x.subject, preview:x.bodyPreview, date:Date.parse(x.receivedDateTime), unread:!x.isRead };
        }) };
      });
    }
    req.then(function(r){
      if(n !== seq) return;
      list = more ? list.concat(r.items) : r.items; next = r.next || null; busy = false; status = ""; if(view === "list") draw();
    }).catch(function(e){ if(n !== seq) return; busy = false; say(e.message); });
  }

  function read(m){
    var a = acc(), n = ++seq; busy = false; say("Открываю…");
    var req = a.type === "google"
      ? api(a, G + "messages/" + m.id + "?format=full").then(function(x){
          var p = x.payload, html = findPart(p, "text/html");
          return { html:html, text:html === null ? findPart(p, "text/plain") : null, to:header(p, "to"), replyTo:header(p, "reply-to") || header(p, "from"),
            messageId:header(p, "message-id"), refs:header(p, "references"), threadId:x.threadId };
        })
      : api(a, M + "messages/" + m.id + "?$select=body,toRecipients,replyTo,from").then(function(x){
          var isHtml = x.body.contentType === "html";
          return { html:isHtml ? x.body.content : null, text:isHtml ? null : x.body.content, to:(x.toRecipients || []).map(person).join(", "),
            replyTo:person((x.replyTo || [])[0] || x.from) };
        });
    req.then(function(full){
      if(n !== seq) return;
      open = Object.assign({}, m, full); view = "read"; status = ""; draw();
      if(!m.unread) return;
      m.unread = false;
      return a.type === "google" ? api(a, G + "messages/" + m.id + "/modify", "POST", { removeLabelIds:["UNREAD"] })
        : api(a, M + "messages/" + m.id, "PATCH", { isRead:true });
    }).catch(function(e){ say(e.message); });
  }

  function remove(){
    var a = acc(), m = open; say("Удаляю…");
    var req = a.type === "google" ? api(a, G + "messages/" + m.id + "/trash", "POST")
      : api(a, M + "messages/" + m.id + "/move", "POST", { destinationId:"deleteditems" });
    req.then(function(){
      list = list.filter(function(x){ return x.id !== m.id; }); view = "list"; status = "Письмо в корзине"; draw();
    }).catch(function(e){ say(e.message); });
  }

  function utf64(s){ return b64url(new TextEncoder().encode(s)).replace(/-/g, "+").replace(/_/g, "/"); }
  function mimeWord(s){
    return (s.match(/[\s\S]{1,15}/gu) || [""]).map(function(c){ var b = utf64(c); while(b.length % 4) b += "="; return "=?UTF-8?B?" + b + "?="; }).join("\r\n ");
  }
  function send(){
    var a = acc(), d = draft, to = d.to.match(/[^\s<>,;"]+@[^\s<>,;"]+/g);
    if(!to) return say("Укажите адрес получателя.");
    if(busy) return;
    busy = true; say("Отправляю…");
    var req;
    if(a.type === "google"){
      var body = utf64(d.text); while(body.length % 4) body += "=";
      var mime = "To: " + to.join(", ") + "\r\nSubject: " + mimeWord(d.subject) + "\r\n" +
        (d.reply && d.reply.messageId ? "In-Reply-To: " + d.reply.messageId + "\r\nReferences: " + ((d.reply.refs || "") + " " + d.reply.messageId).trim() + "\r\n" : "") +
        "MIME-Version: 1.0\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n" + (body.match(/.{1,76}/g) || []).join("\r\n");
      req = api(a, G + "messages/send", "POST", { raw:b64url(new TextEncoder().encode(mime)), threadId:d.reply ? d.reply.threadId : undefined });
    }else{
      var rcpt = to.map(function(x){ return { emailAddress:{ address:x } }; });
      req = d.reply ? api(a, M + "messages/" + d.reply.id + "/reply", "POST", { message:{ toRecipients:rcpt }, comment:d.text })
        : api(a, M + "sendMail", "POST", { message:{ subject:d.subject, body:{ contentType:"Text", content:d.text }, toRecipients:rcpt } });
    }
    req.then(function(){ busy = false; draft = null; view = "list"; status = "Отправлено"; draw(); })
      .catch(function(e){ busy = false; say(e.message); });
  }

  // ---- экраны ----
  var ICONS = {
    back:'<path d="M15 5l-7 7 7 7"/>', gear:'<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.2 2.2M16.2 16.2l2.2 2.2M18.4 5.6l-2.2 2.2M7.8 16.2l-2.2 2.2"/>',
    refresh:'<path d="M20 11a8 8 0 1 0-2 6"/><path d="M20 4v7h-7"/>', write:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    reply:'<path d="M9 7l-5 5 5 5"/><path d="M4 12h9a7 7 0 0 1 7 7"/>', trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', send:'<path d="M4 12l16-8-6 16-3-6z"/>'
  };
  function btn(act, title){
    return '<button type="button" class="mdeditor-fab-btn" data-act="' + act + '" title="' + title + '" aria-label="' + title + '"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + ICONS[act] + '</svg></button>';
  }
  function when(t){
    var d = new Date(t);
    return d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString("ru", { hour:"2-digit", minute:"2-digit" }) : d.toLocaleDateString("ru", { day:"numeric", month:"short" });
  }
  function field(id, label, value, type){
    return '<label class="mail-lbl">' + label + '<input class="mail-in" data-f="' + id + '" type="' + (type || "text") + '" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(value) + '"></label>';
  }
  function button(act, text){ return '<button type="button" class="mail-btn" data-act="' + act + '">' + text + '</button>'; }

  function draw(){
    var el = root(); if(!el) return;
    var a = acc(), body, fab, title = "Почта";
    if(!a && view !== "settings") view = "list";
    if(view === "settings"){
      var c = data.cfg;
      body = '<div class="mail-pad">' +
        data.accounts.map(function(x, i){ return '<p class="mail-line"><span>' + esc(x.email) + '</span><button type="button" class="mail-btn" data-act="out" data-i="' + i + '">Выйти</button></p>'; }).join("") +
        '<p class="mail-btns">' + button("google", "Добавить Gmail") + button("ms", "Добавить Outlook") + '</p>' +
        '<h4>Ключи Google</h4>' + field("gid", "ID клиента (тип «Desktop app»)", c.gid) + field("gsecret", "Секрет клиента", c.gsecret, "password") +
        '<h4>Ключи Microsoft</h4>' + field("mid", "ID приложения (клиента)", c.mid) + field("tenant", "ID каталога (пусто — любая организация)", c.tenant) + '</div>';
      fab = btn("back", "Назад");
    }else if(view === "read"){
      title = "Письмо";
      body = '<div class="mail-pad"><div class="mail-subj">' + esc(open.subject || "(без темы)") + '</div><div class="mail-meta">' + esc(open.from) + '<br>кому: ' + esc(open.to) + '<br>' + esc(new Date(open.date).toLocaleString("ru")) + '</div></div>' +
        (open.html === null ? '<div class="mail-pad mail-text">' + esc(open.text || "") + '</div>' : '<iframe class="mail-frame" sandbox="allow-same-origin" title="Текст письма"></iframe>');
      fab = btn("back", "Назад") + btn("reply", "Ответить") + btn("trash", "Удалить");
    }else if(view === "write"){
      title = draft.reply ? "Ответ" : "Новое письмо";
      body = '<div class="mail-pad">' + field("to", "Кому", draft.to, "email") +
        (draft.reply && a.type === "ms" ? "" : field("subject", "Тема", draft.subject)) +
        '<label class="mail-lbl">Текст<textarea class="mail-in" data-f="text" rows="10">' + esc(draft.text) + '</textarea></label></div>';
      fab = btn("back", "Назад") + btn("send", "Отправить");
    }else if(!a){
      body = '<div class="mail-pad"><p>Добавьте учётную запись, чтобы читать и писать письма.</p><p class="mail-btns">' + button("google", "Добавить Gmail") + button("ms", "Добавить Outlook") + '</p></div>';
      fab = btn("gear", "Настройки почты");
    }else{
      body = (data.accounts.length > 1 ? '<div class="mail-pad mail-btns">' + data.accounts.map(function(x, i){
          return '<button type="button" class="mail-btn' + (i === data.cur ? " sel" : "") + '" data-act="acc" data-i="' + i + '">' + esc(x.email) + '</button>'; }).join("") + '</div>' : "") +
        '<div class="task-list task-grid-list">' + list.map(function(m, i){
          return '<div class="task-row task-row-card"><div class="task-body task-card"><span class="task-flag-dot"></span><div class="task-text-view mail-item' + (m.unread ? " unread" : "") + '" data-act="open" data-i="' + i + '">' +
            '<div class="mail-meta mail-line"><span>' + esc(m.from.replace(/\s*<.*>/, "").replace(/"/g, "")) + '</span><time>' + when(m.date) + '</time></div>' +
            '<div class="mail-subj">' + esc(m.subject || "(без темы)") + '</div><div class="mail-meta mail-clip">' + esc(m.preview) + '</div></div></div></div>';
        }).join("") + '</div>' +
        (!list.length && !busy && !status ? '<div class="mail-pad">Во входящих писем нет.</div>' : "") +
        (next ? '<div class="mail-pad">' + button("more", "Показать ещё") + '</div>' : "") + '<div class="task-list-bottom-spacer"></div>';
      fab = btn("gear", "Настройки почты") + btn("refresh", "Обновить") + btn("write", "Написать");
    }
    el.innerHTML = '<h3 class="common-tab-title">' + title + '</h3><div class="mail-status">' + esc(status) + '</div>' + body + '<div class="mail-space"></div><div class="mdeditor-fab-row">' + fab + '</div>';
    var f = el.querySelector(".mail-frame");
    if(f){
      f.onload = function(){
        var doc = f.contentDocument;
        f.style.height = doc.documentElement.scrollHeight + "px";
        // ссылки открывает приложение, сам фрейм никуда не переходит; скрипты письма запрещены
        doc.addEventListener("click", function(e){
          var link = e.target.closest && e.target.closest("a");
          if(!link) return;
          e.preventDefault();
          if(/^https?:/i.test(link.href)) window.open(link.href, "_blank", "noopener");
        });
      };
      // внешние картинки не грузятся: по ним отправитель узнаёт, что письмо открыто
      f.srcdoc = '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; img-src data:"><style>body{margin:12px;font-family:sans-serif;word-wrap:break-word}img,table{max-width:100%!important}</style>' + open.html;
    }
  }

  function onClick(e){
    var t = e.target.closest("[data-act]"); if(!t) return;
    var act = t.getAttribute("data-act"), i = +t.getAttribute("data-i");
    if(act === "google" || act === "ms") return signIn(act);
    status = "";
    if(act === "gear"){ view = "settings"; draw(); }
    else if(act === "back"){ view = view === "write" && draft.reply ? "read" : "list"; draw(); if(view === "list" && acc() && listFor !== acc().type + acc().email) load(); }
    else if(act === "refresh") load();
    else if(act === "more"){ if(!busy) load(true); }
    else if(act === "acc"){ data.cur = i; draft = null; save(); load(); }
    else if(act === "out"){ data.accounts.splice(i, 1); data.cur = 0; draft = null; list = []; listFor = ""; seq++; save(); draw(); }
    else if(act === "open") read(list[i]);
    else if(act === "trash") remove();
    else if(act === "send") send();
    else if(act === "write"){ draft = draft && !draft.reply ? draft : { to:"", subject:"", text:"" }; view = "write"; draw(); }
    else if(act === "reply"){
      if(!draft || !draft.reply || draft.reply.id !== open.id) draft = { to:open.replyTo, subject:/^re:/i.test(open.subject) ? open.subject : "Re: " + (open.subject || ""), text:"", reply:open };
      view = "write"; draw();
    }
  }
  function onInput(e){
    var f = e.target.getAttribute("data-f"); if(!f) return;
    if(view === "write") draft[f] = e.target.value;
    else{ data.cfg[f] = e.target.value.trim(); save(); }
  }

  function style(){
    if(document.getElementById("mailStyle")) return;
    var s = document.createElement("style");
    s.id = "mailStyle";
    s.textContent =
      ".mail-pad{margin:8px 14px;font-size:14px;line-height:1.45;color:var(--ink,#3b3350);}" +
      ".mail-status{min-height:18px;margin:4px 14px;font-size:13px;color:var(--ink-soft,#6a6080);word-break:break-word;}" +
      ".mail-item{cursor:pointer;min-width:0;}" +
      ".mail-meta{font-size:12px;color:var(--ink-soft,#6a6080);word-break:break-word;}" +
      ".mail-line{display:flex;justify-content:space-between;align-items:center;gap:8px;}" +
      ".mail-subj{font-weight:600;word-break:break-word;}" +
      ".mail-item:not(.unread) .mail-subj{font-weight:400;}" +
      ".mail-clip{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;}" +
      ".mail-text{white-space:pre-wrap;word-break:break-word;user-select:text;}" +
      ".mail-frame{display:block;width:100%;min-height:200px;border:0;background:#fff;}" +
      ".mail-lbl{display:block;margin:10px 0;font-size:13px;color:var(--ink-soft,#6a6080);}" +
      ".mail-in{display:block;width:100%;box-sizing:border-box;margin-top:4px;font:inherit;font-size:16px;padding:9px 10px;border-radius:10px;border:2px solid var(--parchment-dark,#e9e0f1);background:var(--parchment,#f4f0f8);color:var(--ink,#3b3350);}" +
      ".mail-btns{display:flex;flex-wrap:wrap;gap:8px;}" +
      ".mail-btn{font:inherit;font-size:14px;font-weight:600;padding:9px 14px;border-radius:10px;border:1px solid var(--wood,#8f7fb8);background:var(--parchment,#f4f0f8);color:var(--wood-dark,#6a5a91);cursor:pointer;}" +
      ".mail-btn.sel{background:var(--wood,#8f7fb8);color:var(--parchment,#f4f0f8);}" +
      ".mail-space{height:56px;}";
    document.head.appendChild(s);
  }

  window.MailTab = { render:function(){
    var c = document.getElementById("settingsTabContent"); if(!c) return;
    style();
    c.innerHTML = '<div id="mailRoot"></div>';
    root().onclick = onClick;
    root().oninput = onInput;
    draw();
    if(view === "list" && acc() && !busy) load();
  } };
})();
