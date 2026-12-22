/* Cross-tab write tracking. Declared FIRST: storeSet reads these, and code
   further up this file calls storeSet at load time (recent-tools list). Left
   at the bottom, hoisting made them exist but undefined at that point, and
   storeSet threw on every tool page that reached it. */
var _lastWrote = Object.create(null);
var _staleKeys = Object.create(null);
// Shared utilities
function toggleTheme(){document.body.classList.toggle('light');document.getElementById('themeToggle').textContent=document.body.classList.contains('light')?'☀️':'🌙';try{localStorage.setItem('theme',document.body.classList.contains('light')?'light':'dark')}catch(e){}document.querySelectorAll('canvas').forEach(function(c){if(c.style.background==='#fff'||c.style.background==='white')c.style.background=document.body.classList.contains('light')?'#fff':'#fff'})}
try{if(localStorage.getItem('theme')==='light')document.body.classList.add('light')}catch(e){}
/* Said 'Copied!' whether or not the clipboard write succeeded, and left an
   unhandled rejection when it failed. copyNow() falls back to execCommand and
   reports a real failure; the button now reflects the actual outcome. */
function copyText(t,btn){var p=(typeof copyNow==='function')?copyNow(t):Promise.resolve(false);
  Promise.resolve(p).then(function(ok){if(!btn)return;var was=btn.textContent;btn.textContent=ok?'Copied!':'Copy failed';
  setTimeout(function(){btn.textContent=was==='Copied!'||was==='Copy failed'?'Copy':was},1200)})}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();var t=document.createElement('div');t.textContent='🎉 Downloaded: '+name;t.style.cssText='position:fixed;bottom:80px;left:50%;transform:translateX(-50%);background:#4caf50;color:#fff;padding:.6rem 1.2rem;border-radius:8px;font-size:.9rem;font-weight:600;z-index:9999;animation:fadeUp .3s ease';document.body.appendChild(t);setTimeout(function(){t.remove()},2500);if(!document.getElementById('toastCSS')){var s=document.createElement('style');s.id='toastCSS';s.textContent='@keyframes fadeUp{from{opacity:0;transform:translateX(-50%) translateY(10px)}to{opacity:1;transform:translateX(-50%) translateY(0)}}';document.head.appendChild(s)}}
/* Shared rejection handler for loadImage chains. Without one, a corrupt file
   turns into an unhandled promise rejection, which is exactly as silent for the
   user as the old never-settling promise was. */
function imgError(err){
  notify((err && err.message) ? err.message : 'That image could not be read.', 'error');
  var el = document.getElementById('result') || document.getElementById('output');
  if (el && !el.innerHTML.trim()) {
    el.innerHTML = '<p class="info" style="color:var(--danger)">' +
      ((err && err.message) ? String(err.message) : 'That image could not be read.') + '</p>';
  }
}

/* A corrupt or non-image file fires onerror, never onload. Without an onerror
   handler this promise never settled at all, so every caller's .then() simply
   never ran and the tool sat there with no output and no message. */
function loadImage(file){
  return new Promise((resolve,reject)=>{
    const img=new Image();
    const url=URL.createObjectURL(file);
    const clean=()=>{try{URL.revokeObjectURL(url)}catch(e){}};
    img.onload=()=>{clean();resolve(img)};
    img.onerror=()=>{
      clean();
      reject(new Error('"'+(file&&file.name?file.name:'that file')+'" is not a readable image. '+
                       'Try a PNG, JPG or WEBP file.'));
    };
    img.src=url;
  });
}
function formatSize(b){if(b<1024)return b+' B';if(b<1048576)return(b/1024).toFixed(1)+' KB';return(b/1048576).toFixed(1)+' MB'}
function setupDrop(dropId,inputId,cb){const drop=document.getElementById(dropId),inp=document.getElementById(inputId);if(!drop||!inp)return;drop.addEventListener('dragover',e=>{e.preventDefault();drop.classList.add('dragover')});drop.addEventListener('dragleave',()=>drop.classList.remove('dragover'));drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('dragover');cb(e.dataTransfer.files)});inp.addEventListener('change',()=>cb(inp.files))}

// Register Service Worker for offline support & speed
var _swc=null;try{_swc=('serviceWorker' in navigator)&&navigator.serviceWorker}catch(e){}
if(_swc)_swc.register('/sw.js?v=9').then(function(reg){if(reg.waiting)reg.waiting.postMessage('skipWaiting');reg.addEventListener('updatefound',function(){var sw=reg.installing;if(sw)sw.addEventListener('statechange',function(){if(sw.state==='installed'&&navigator.serviceWorker.controller)sw.postMessage('skipWaiting')})})}).catch(()=>{});

// Offline banner
window.addEventListener('online',function(){var ob=document.getElementById('offlineBanner');if(ob)ob.remove()});
window.addEventListener('offline',function(){if(!document.getElementById('offlineBanner')){var b=document.createElement('div');b.id='offlineBanner';b.style.cssText='position:fixed;top:0;left:0;right:0;background:#ff9800;color:#fff;text-align:center;padding:8px;font-size:.85rem;font-weight:600;z-index:9999';b.textContent='📴 You are offline — this tool still works! Your files stay on your device.';document.body.appendChild(b)}});
// Show offline tip once (lazy loaded)
setTimeout(function(){
if(!storeGetRaw('offlineTipShown', null)&&document.querySelector('.tool-section h1')&&!document.querySelector('.tools-grid')){setTimeout(function(){var tip=document.createElement('div');tip.style.cssText='position:fixed;bottom:80px;right:20px;background:var(--card);border:1px solid var(--accent);padding:1rem;border-radius:12px;max-width:280px;z-index:9998;box-shadow:0 4px 20px rgba(0,0,0,.3)';tip.innerHTML='<div style="font-weight:600;margin-bottom:.3rem">💡 Did you know?</div><div style="font-size:.85rem;color:var(--muted)">This tool works offline! Bookmark it for use without internet.</div><button onclick="this.parentElement.remove();storeSetRaw(\'offlineTipShown\', \'1\', true)" style="margin-top:.5rem;padding:.3rem .8rem;border:none;background:var(--accent);color:#fff;border-radius:6px;cursor:pointer;font-size:.8rem">Got it!</button>';document.body.appendChild(tip)},3000)}
},2000);

// Track recently used tools
if(document.querySelector('.tool-section h1')&&!document.querySelector('.tools-grid')){var path=window.location.pathname.replace('/tools/','').replace('.html','').replace('/','');if(path&&path!==''){var _recentList=storeGet('recentTools', []);_recentList=_recentList.filter(function(r){return r!==path});_recentList.unshift(path);_recentList=_recentList.slice(0,8);storeSet('recentTools', _recentList, true)}}

// Privacy badge + Share button on tool pages
if(document.querySelector('.tool-section h1')&&!document.querySelector('.tools-grid')){
  var h1=document.querySelector('.tool-section h1');
  if(h1){
    var badge=document.createElement('div');
    badge.style.cssText='display:inline-flex;align-items:center;gap:4px;font-size:.75rem;padding:.3rem .6rem;background:var(--card);border:1px solid var(--border);color:var(--ok);border-radius:6px;margin-top:.5rem;font-weight:600';
    badge.innerHTML='🔒 100% Private — No uploads to server';
    h1.parentNode.insertBefore(badge,h1.nextSibling);
    var offBadge=document.createElement('div');
    offBadge.style.cssText='display:inline-flex;align-items:center;gap:4px;font-size:.75rem;padding:.2rem .5rem;background:var(--card);border:1px solid var(--border);color:var(--accent-text);border-radius:6px;margin-top:.3rem;margin-left:.3rem';
    offBadge.innerHTML='🔋 Works offline after first visit';
    badge.parentNode.insertBefore(offBadge,badge.nextSibling);
    var shareDiv=document.createElement('div');
    shareDiv.style.cssText='margin-top:.8rem;display:flex;gap:6px;flex-wrap:wrap';
    var url=window.location.href;
    var title=document.title;
    shareDiv.innerHTML='<button onclick="if(navigator.share)navigator.share({title:document.title,url:location.href});else{var _b=this;Promise.resolve(copyNow(location.href,\'Link copied.\')).then(function(ok){_b.textContent=ok?\'Copied!\':\'Copy failed\'})}" style="padding:.4rem .8rem;border:1px solid var(--border);border-radius:6px;background:none;color:var(--text);cursor:pointer;font-size:.8rem">📤 Share Tool</button><a href="https://wa.me/?text='+encodeURIComponent(title+' '+url)+'" target="_blank" style="padding:.4rem .8rem;border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:.8rem;text-decoration:none">💬 WhatsApp</a><a href="https://twitter.com/intent/tweet?text='+encodeURIComponent(title)+' '+encodeURIComponent(url)+'" target="_blank" style="padding:.4rem .8rem;border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:.8rem;text-decoration:none">🐦 Twitter</a><a href="/tools/whatsapp-direct" style="padding:.4rem .8rem;border:1px solid var(--border);border-radius:6px;color:var(--text);font-size:.8rem;text-decoration:none">💬 Send via WhatsApp Direct</a>';
    h1.parentNode.insertBefore(shareDiv,badge.nextSibling);

    // Related Tools section
    var relatedMap={image:['image-compressor','image-resizer','image-converter'],text:['word-counter','lorem-generator','diff-checker','markdown-editor','text-to-speech'],dev:['json-formatter','base64','color-picker','regex-tester'],file:['pdf-merger','qr-generator'],media:['audio-trimmer','video-to-gif','screen-recorder'],seo:[],calc:['age-calculator','bmi-calculator','unit-converter','loan-calculator'],social:['whatsapp-direct','instagram-toolkit','image-resizer','url-shortener']};
    var curPath=window.location.pathname.replace('/tools/','').replace('.html','').replace('/','');
    var relatedTools=[];
    Object.keys(relatedMap).forEach(function(cat){if(relatedMap[cat].indexOf(curPath)>-1){relatedTools=relatedMap[cat].filter(function(t){return t!==curPath}).slice(0,4)}});
    if(!relatedTools.length){var allTools=[];Object.keys(relatedMap).forEach(function(cat){allTools=allTools.concat(relatedMap[cat])});relatedTools=allTools.filter(function(t){return t!==curPath}).sort(function(){return .5-Math.random()}).slice(0,4)}
    if(relatedTools.length){var relDiv=document.createElement('div');relDiv.style.cssText='margin-top:1.5rem;padding:1rem;background:var(--card);border:1px solid var(--border);border-radius:10px';relDiv.innerHTML='<div style="font-weight:600;margin-bottom:.5rem;font-size:.9rem">🔗 Related Tools</div><div style="display:flex;flex-wrap:wrap;gap:8px">'+relatedTools.map(function(t){return'<a href="/tools/'+t+'" style="padding:.5rem .8rem;background:var(--card);border:1px solid var(--border);color:var(--accent-text);border-radius:6px;font-size:.85rem;text-decoration:none;display:inline-block;min-height:24px">'+t.replace(/-/g,' ').replace(/\b\w/g,function(c){return c.toUpperCase()})+'</a>'}).join('')+'</div>';shareDiv.parentNode.insertBefore(relDiv,shareDiv.nextSibling);

      // Feedback button
      var fbDiv=document.createElement('div');fbDiv.style.cssText='margin-top:.8rem;display:flex;align-items:center;gap:10px;font-size:.85rem';var fbKey='feedback_'+curPath;var stored=storeGet(fbKey, {up:0,down:0});fbDiv.innerHTML='<span>Was this helpful?</span><button id="fbUp" style="border:none;background:none;cursor:pointer;font-size:1.1rem;min-width:40px;min-height:40px;line-height:1;border-radius:8px">👍</button><span id="fbUpC">'+stored.up+'</span><button id="fbDown" style="border:none;background:none;cursor:pointer;font-size:1.1rem;min-width:40px;min-height:40px;line-height:1;border-radius:8px">👎</button><span id="fbDownC">'+stored.down+'</span>';relDiv.parentNode.insertBefore(fbDiv,relDiv.nextSibling);
      document.getElementById('fbUp').onclick=function(){stored.up++;storeSet(fbKey, stored, true);document.getElementById('fbUpC').textContent=stored.up};
      document.getElementById('fbDown').onclick=function(){stored.down++;storeSet(fbKey, stored, true);document.getElementById('fbDownC').textContent=stored.down};
    }
  }
}

// Processing spinner helper
window.showProcessing=function(el){if(typeof el==='string')el=document.getElementById(el);if(el)el.innerHTML='<div style="text-align:center;padding:2rem"><div style="display:inline-block;width:30px;height:30px;border:3px solid var(--border);border-top-color:var(--accent);border-radius:50%;animation:spin .8s linear infinite"></div><p class="info" style="margin-top:.5rem">Processing...</p></div>';if(!document.getElementById('spinCSS')){var s=document.createElement('style');s.id='spinCSS';s.textContent='@keyframes spin{to{transform:rotate(360deg)}}';document.head.appendChild(s)}};

// Large file warning
window.checkFileSize=function(files,maxMB){maxMB=maxMB||50;var total=0;Array.from(files).forEach(function(f){total+=f.size});if(total>maxMB*1024*1024){return confirm('Total file size is '+(total/1024/1024).toFixed(1)+'MB. Large files may slow your browser. Continue?')}return true};

// Memory cleanup after heavy processing
window.cleanupMemory=function(){if(window.gc)window.gc();var imgs=document.querySelectorAll('img[src^="blob:"]');imgs.forEach(function(img){URL.revokeObjectURL(img.src)})};
setInterval(function(){var mem=performance&&performance.memory?performance.memory.usedJSHeapSize:0;if(mem>200*1024*1024)cleanupMemory()},30000);

// Global error handler for tools
window.addEventListener('error',function(e){console.error('Tool error:',e.message);var result=document.getElementById('result');if(result&&!result.innerHTML.includes('error')){result.innerHTML+='<p style="color:#f44336;margin-top:.5rem">❌ Error: '+e.message+'. Try a different file or refresh the page.</p>'}});
window.addEventListener('unhandledrejection',function(e){console.error('Async error:',e.reason);var result=document.getElementById('result');if(result){result.innerHTML='<p style="color:#f44336">❌ Processing failed. The file may be corrupted or too large. Try a smaller file.</p>'}});

// Cookie Consent Banner (lazy loaded)
setTimeout(function(){
if(!storeGetRaw('cookieConsent', null)){const d=document.createElement('div');d.id='cookieConsent';d.innerHTML='<p>We use cookies and third-party services (Google Analytics, AdSense) to improve your experience and show relevant ads. By continuing, you agree to our <a href="/privacy.html" style="color:#4fc3f7">Privacy Policy</a>.</p><button id="acceptCookies">Accept</button><button id="rejectCookies" style="background:transparent;color:#fff;border:1px solid #fff;margin-left:8px">Reject</button>';d.style.cssText='position:fixed;bottom:0;left:0;right:0;background:#222;color:#fff;padding:16px;display:flex;align-items:center;justify-content:center;gap:12px;z-index:9999;font-size:14px';d.querySelector('#acceptCookies').style.cssText='background:#4fc3f7;color:#000;border:none;padding:8px 20px;border-radius:4px;cursor:pointer;font-weight:bold';document.body.appendChild(d);d.querySelector('#acceptCookies').onclick=()=>{storeSetRaw('cookieConsent', 'accepted', true);d.remove()};d.querySelector('#rejectCookies').onclick=()=>{storeSetRaw('cookieConsent', 'rejected', true);d.remove()}}
},2000);

// Favorites feature (lazy loaded)
setTimeout(function(){
function toggleFav(toolName){var favs=storeGet('favTools', []);var idx=favs.indexOf(toolName);if(idx>-1)favs.splice(idx,1);else favs.push(toolName);storeSet('favTools', favs, true);updateAllHearts();refreshFavSection()}
function updateAllHearts(){var favs=storeGet('favTools', []);document.querySelectorAll('[data-fav]').forEach(function(btn){btn.textContent=favs.indexOf(btn.getAttribute('data-fav'))>-1?'❤️':'🤍'})}
function refreshFavSection(){var favs=storeGet('favTools', []);var sec=document.getElementById('favSection');var grid=document.getElementById('favGrid');if(!sec||!grid)return;if(!favs.length){sec.style.display='none';return}sec.style.display='block';grid.innerHTML='';document.querySelectorAll('.tool-card[href]').forEach(function(card){var href=card.getAttribute('href');if(!href)return;var name=href.replace('tools/','').replace('.html','');if(favs.indexOf(name)>-1){var clone=card.cloneNode(true);var heart=clone.querySelector('[data-fav]');if(heart)heart.remove();grid.appendChild(clone)}})}
window.toggleFav=toggleFav;window.updateAllHearts=updateAllHearts;window.refreshFavSection=refreshFavSection;
// Add heart buttons
if(document.querySelectorAll('.tool-card').length>5){document.querySelectorAll('.tool-card').forEach(function(card){var href=card.getAttribute('href');if(!href)return;var name=href.replace('tools/','').replace('.html','');var favs=storeGet('favTools', []);var btn=document.createElement('span');btn.setAttribute('data-fav',name);btn.textContent=favs.indexOf(name)>-1?'❤️':'🤍';btn.style.cssText='position:absolute;top:4px;right:4px;cursor:pointer;font-size:.8rem;z-index:2';btn.onclick=function(e){e.preventDefault();e.stopPropagation();toggleFav(name)};card.style.position='relative';card.appendChild(btn)})}
},2000);

// Ctrl+K search shortcut
/* Ctrl+K focuses the homepage tool search. preventDefault must only be
   called when that field exists, otherwise this swallows the key on every
   tool page and the shared keyboard layer — which deliberately bails on
   e.defaultPrevented so tool bindings win — never gets a turn. */
document.addEventListener('keydown',function(e){if((e.ctrlKey||e.metaKey)&&e.key==='k'){var s=document.getElementById('searchTools');if(s){e.preventDefault();s.focus();s.scrollIntoView({behavior:'smooth'})}}});

/* ---------------------------------------------------------------------------
   Unicode-safe PDF text helpers (shared by the pdf-lib based tools)

   pdf-lib's 14 built-in fonts are WinAnsi-encoded. Drawing a rupee sign, any
   Devanagari character or an emoji throws "WinAnsi cannot encode", which in
   several tools landed in a catch block and produced no download at all - the
   export looked broken for anyone typing an Indian name or amount.

   uniFold   - swap smart quotes/dashes for ASCII lookalikes (the paste-from-Word
               case) so the small built-in fonts still cover most documents
   uniNeeded - true when something genuinely outside Latin-1 remains
   uniEmbed  - lazily fetch and embed a real Unicode TTF via fontkit
   uniSafe   - final guard at the drawText call site
   --------------------------------------------------------------------------- */
var _uniFontBytes=null,_fontkitReady=false;
var UNI_FONT_URL="https://cdn.jsdelivr.net/gh/google/fonts@main/ofl/notosansdevanagari/NotoSansDevanagari%5Bwdth%2Cwght%5D.ttf";

function uniFold(s){
  return String(s==null?"":s)
    .replace(/[\u2018\u2019\u201a\u201b]/g,"'")
    .replace(/[\u201c\u201d\u201e\u201f]/g,'"')
    .replace(/[\u2013\u2014\u2015]/g,"-")
    .replace(/\u2026/g,"...")
    .replace(/\u00a0/g," ")
    .replace(/[\u2022\u00b7]/g,"-");
}

function uniNeeded(s){ return /[^\u0000-\u00ff]/.test(String(s==null?"":s)) }

function _loadScriptOnce(url){
  return new Promise(function(res,rej){
    var s=document.createElement("script");
    s.src=url; s.onload=res;
    s.onerror=function(){rej(new Error("could not load "+url))};
    document.head.appendChild(s);
  });
}

async function uniEmbed(doc){
  if(!_fontkitReady){
    /* The published fontkit UMD bundle references regeneratorRuntime without
       shipping it, so embedFont throws unless the shim is loaded first. */
    if(typeof window.regeneratorRuntime==="undefined")
      await _loadScriptOnce("https://cdn.jsdelivr.net/npm/regenerator-runtime@0.14.1/runtime.js");
    if(typeof window.fontkit==="undefined")
      await _loadScriptOnce("https://cdn.jsdelivr.net/npm/@pdf-lib/fontkit@1.1.1/dist/fontkit.umd.min.js");
    if(typeof window.fontkit==="undefined")throw new Error("Unicode font engine unavailable");
    _fontkitReady=true;
  }
  if(!_uniFontBytes){
    var r=await fetch(UNI_FONT_URL);
    if(!r.ok)throw new Error("Unicode font download failed ("+r.status+")");
    _uniFontBytes=await r.arrayBuffer();
  }
  doc.registerFontkit(window.fontkit);
  return await doc.embedFont(_uniFontBytes,{subset:true});
}

/* Call this at every drawText site. If a Unicode font was embedded the string
   passes through untouched; otherwise undrawable characters are replaced so the
   export completes instead of dying. */
function uniSafe(s,font){
  var out=uniFold(s);
  if(!uniNeeded(out))return out;
  var canDraw=false;
  try{ font.widthOfTextAtSize(out,10); canDraw=true }catch(e){ canDraw=false }
  if(canDraw)return out;
  return out.replace(/\u20b9/g,"Rs.").replace(/[^\u0000-\u00ff]/g,"");
}

/* ---------------------------------------------------------------------------
   Shared feedback and storage helpers

   Three patterns were repeated unsafely across the tools:

   1. alert() for ordinary validation. It blocks the page, looks dated, and on
      mobile it covers the very field the user needs to fix. notify() shows the
      same message as a dismissible toast instead.

   2. Bare localStorage calls. Both setItem and getItem throw in private
      browsing and when the quota is full, and a corrupt entry makes JSON.parse
      throw. An unguarded call took whole pages down mid-interaction, or silently
      lost the thing the user had just done.

   3. clipboard.writeText() with no rejection handler. It rejects on an insecure
      origin and when the document is not focused, so a blocked copy looked
      successful and people pasted stale content.
   --------------------------------------------------------------------------- */

/* Toast feedback. kind: 'info' | 'ok' | 'warn' | 'error' */
function notify(msg, kind) {
  if (!msg) return;
  kind = kind || 'info';
  var host = document.getElementById('_toastHost');
  if (!host) {
    host = document.createElement('div');
    host.id = '_toastHost';
    host.setAttribute('role', 'status');
    host.setAttribute('aria-live', 'polite');
    host.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);' +
      'z-index:99999;display:flex;flex-direction:column;gap:.4rem;align-items:center;' +
      'pointer-events:none;max-width:92vw';
    document.body.appendChild(host);
  }
  var colors = {
    info:  { bg: '#1e1e3a', fg: '#f8f8ff', icon: 'i' },
    ok:    { bg: '#1b5e20', fg: '#ffffff', icon: '\u2713' },
    warn:  { bg: '#8a5300', fg: '#ffffff', icon: '!' },
    error: { bg: '#a01b1b', fg: '#ffffff', icon: '\u00d7' }
  };
  var c = colors[kind] || colors.info;
  var t = document.createElement('div');
  t.style.cssText = 'background:' + c.bg + ';color:' + c.fg + ';padding:.65rem 1.1rem;' +
    'border-radius:10px;font-size:.9rem;font-weight:500;line-height:1.4;text-align:center;' +
    'box-shadow:0 8px 28px rgba(0,0,0,.35);pointer-events:auto;cursor:pointer;' +
    'max-width:92vw;opacity:0;transition:opacity .18s ease,transform .18s ease;' +
    'transform:translateY(6px)';
  t.textContent = String(msg);
  t.addEventListener('click', function () { remove() });
  host.appendChild(t);
  requestAnimationFrame(function () { t.style.opacity = '1'; t.style.transform = 'translateY(0)' });
  var timer = setTimeout(remove, kind === 'error' ? 5000 : kind === 'warn' ? 4000 : 2600);
  function remove() {
    clearTimeout(timer);
    t.style.opacity = '0';
    t.style.transform = 'translateY(6px)';
    setTimeout(function () { if (t.parentNode) t.remove() }, 200);
  }
  return t;
}

/* Storage that never throws. storeGet returns the fallback on any failure. */
function storeGet(key, fallback) {
  try {
    var raw = localStorage.getItem(key);
    if (raw === null || raw === undefined) return fallback;
    return JSON.parse(raw);
  } catch (e) {
    return fallback;
  }
}
function storeSet(key, value, quiet) {
  /* Another tab changed this key since we last wrote it. Writing our
     stale state here is what silently destroyed the other tab's work. */
  if (_staleKeys[key]) {
    notify("Another tab of this tool has newer data. Reload this tab to see it, "
         + "or your changes here will not be saved.", "warn");
    return false;
  }
  try {
    localStorage.setItem(key, JSON.stringify(value));
    /* Remember what we stored, so a later storage event can tell whether
       another tab has diverged from it. */
    try { _lastWrote[key] = localStorage.getItem(key); } catch (e) {}
    return true;
  } catch (e) {
    if (!quiet) {
      notify('Could not save — browser storage is full or blocked (private browsing?).', 'warn');
    }
    return false;
  }
}
function storeDel(key) {
  try { localStorage.removeItem(key); return true } catch (e) { return false }
}

/* Raw string variants. storeSet JSON-encodes its value, which is wrong for data
   that is already a string: a canvas dataURL would gain escaped quotes and grow,
   and reading it back would need a parse step the caller does not expect. */
function storeGetRaw(key, fallback) {
  try {
    var v = localStorage.getItem(key);
    return (v === null || v === undefined) ? fallback : v;
  } catch (e) {
    return fallback;
  }
}
function storeSetRaw(key, value, quiet) {
  /* Another tab changed this key since we last wrote it. Writing our
     stale state here is what silently destroyed the other tab's work. */
  if (_staleKeys[key]) {
    notify("Another tab of this tool has newer data. Reload this tab to see it, "
         + "or your changes here will not be saved.", "warn");
    return false;
  }
  try {
    localStorage.setItem(key, String(value));
    /* Remember what we stored, so a later storage event can tell whether
       another tab has diverged from it. */
    try { _lastWrote[key] = localStorage.getItem(key); } catch (e) {}
    return true;
  } catch (e) {
    if (!quiet) {
      notify('Could not save — browser storage is full or blocked (private browsing?).', 'warn');
    }
    return false;
  }
}

/* Clipboard with real success and failure reporting. */
function copyNow(text, okMsg) {
  text = String(text == null ? '' : text);
  if (!text) { notify('Nothing to copy yet.', 'warn'); return Promise.resolve(false) }
  var done = function () { notify(okMsg || 'Copied to clipboard.', 'ok'); return true };
  var failed = function () {
    /* Fall back to a hidden textarea plus execCommand, which still works on
       older mobile browsers and on pages served without HTTPS. */
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-1000px;opacity:0';
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      var okExec = document.execCommand && document.execCommand('copy');
      ta.remove();
      if (okExec) return done();
    } catch (e) { /* fall through to the message below */ }
    notify('Copy was blocked by the browser. Select the text and copy manually.', 'error');
    return false;
  };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(done, failed);
    }
    return Promise.resolve(failed());
  } catch (e) {
    return Promise.resolve(failed());
  }
}

/* ---------------------------------------------------------------------------
   Site-wide keyboard shortcuts

   81 tools had no keyboard handling at all, so the same few actions had to be
   reached by mouse on every one of them. Rather than hand-wiring each tool,
   these bindings infer the primary action from the page itself:

     Ctrl/Cmd + Enter   run the main action (the first primary-looking button)
     Ctrl/Cmd + S       download the result, if the tool offers one
     Ctrl/Cmd + K       focus the first text field (search-like tools)
     /                  focus the first text field, when not already typing
     Escape             close an open dialog, or clear the focused field
     ?                  list the shortcuts available on this page

   Anything a tool binds itself takes precedence: these run on the bubble phase
   and bail out as soon as the event has been handled or default-prevented.
   --------------------------------------------------------------------------- */
(function () {
  var PRIMARY = /^(generate|calculate|convert|compress|create|run|analy[sz]e|check|extract|build|make|plot|encode|decode|format|count|compare|split|merge|shorten|translate|summari[sz]e|remove|apply|search|start|go|submit|render|process|flip|roll|pick|draw)/i;
  var DOWNLOADY = /(download|save|export|\.png|\.pdf|\.zip|\.csv|\.txt)/i;
  /* Template and example buttons often start with an action word — "CREATE
   TABLE" in sql-formatter beat its own Format button — so they are excluded
   from the primary-action search. */
/* SQL template buttons are labelled with the keyword they insert — CREATE
   TABLE, WITH (CTE) — and would otherwise win the primary-action search over
   the tool's own Format button. Exclude those, and example loaders, but keep
   the exclusion narrow so a genuine action is never skipped. */
/* Excluded from the primary-action search:
     - destructive or housekeeping buttons
     - SQL template buttons, labelled with the keyword they insert, which
       would otherwise beat the tool's own Format button
     - in-place text transforms such as "Remove Extra Spaces" or "UPPERCASE".
       word-counter has no primary action at all, so Ctrl+Enter was quietly
       rewriting the user's text, which is worse than doing nothing. */
var AVOID = /(reset|clear|delete all|remove all|discard|logout|theme|load example|load sample|remove extra|remove duplicate|uppercase|lowercase|title case|sentence case|^(select|join|insert|update|delete|create table|with \()$)/i;

  function visible(el) {
    if (!el) return false;
    if (el.disabled) return false;
    var s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
    return el.getBoundingClientRect().width > 0;
  }
  function buttons() {
    return [].slice.call(document.querySelectorAll('button, a.btn, [role="button"]')).filter(visible);
  }
  function findButton(re) {
    var all = buttons();
    for (var i = 0; i < all.length; i++) {
      var raw = (all[i].innerText || all[i].getAttribute('aria-label') || '').trim();
      if (!raw || AVOID.test(raw)) continue;
      /* Most labels begin with an emoji, so an anchored pattern never
         matched. Drop any leading non-letter characters first. */
      var label = raw.replace(/^[^A-Za-z]+/, '');
      if (!label) continue;
      if (re.test(label)) return all[i];
    }
    return null;
  }
  function firstField() {
    /* type=number was missing, so "/" and Ctrl+K did nothing on every
       calculator — which is most of the numeric tools on the site. */
    var sel = 'input[type=text], input[type=search], input[type=url], ' +
      'input[type=email], input[type=number], input[type=tel], ' +
      'input:not([type]), textarea';
    var all = [].slice.call(document.querySelectorAll(sel)).filter(visible);
    return all[0] || null;
  }
  function typingIn(e) {
    var t = e.target;
    if (!t) return false;
    if (t.isContentEditable) return true;
    return /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
  }

  function shortcutList() {
    var items = [];
    var run = findButton(PRIMARY);
    var dl = findButton(DOWNLOADY);
    var f = firstField();
    if (run) items.push(['Ctrl + Enter', 'Run: ' + (run.innerText || '').trim().slice(0, 28)]);
    if (dl) items.push(['Ctrl + S', (dl.innerText || '').trim().slice(0, 28)]);
    if (f) items.push(['/ or Ctrl + K', 'Jump to the first field']);
    items.push(['Esc', 'Close a dialog or clear the field']);
    items.push(['?', 'Show this list']);
    return items;
  }

  function showHelp() {
    var existing = document.getElementById('_kbdHelp');
    if (existing) { existing.remove(); return; }
    var items = shortcutList();
    var box = document.createElement('div');
    box.id = '_kbdHelp';
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-label', 'Keyboard shortcuts');
    box.style.cssText = 'position:fixed;inset:0;z-index:99998;display:flex;align-items:center;' +
      'justify-content:center;background:rgba(0,0,0,.55);padding:1rem';
    var card = document.createElement('div');
    card.style.cssText = 'background:var(--surface,#15152a);color:var(--text,#f8f8ff);' +
      'border:1px solid var(--border,rgba(148,148,184,.22));border-radius:14px;padding:1.2rem 1.4rem;' +
      'max-width:420px;width:100%;box-shadow:0 20px 60px rgba(0,0,0,.5);font-size:.92rem';
    var rows = items.map(function (it) {
      return '<div style="display:flex;gap:1rem;justify-content:space-between;padding:.35rem 0">' +
        '<kbd style="font-family:inherit;font-weight:600;white-space:nowrap">' + it[0] + '</kbd>' +
        '<span style="opacity:.85;text-align:right">' + it[1] + '</span></div>';
    }).join('');
    card.innerHTML = '<div style="font-weight:700;margin-bottom:.6rem">Keyboard shortcuts</div>' + rows +
      '<div style="opacity:.7;font-size:.8rem;margin-top:.8rem">Press Esc or ? to close</div>';
    box.appendChild(card);
    box.addEventListener('click', function (ev) { if (ev.target === box) box.remove() });
    document.body.appendChild(box);
  }

  document.addEventListener('keydown', function (e) {
    if (e.defaultPrevented) return;          // the tool already handled it
    var mod = e.ctrlKey || e.metaKey;
    var k = (e.key || '').toLowerCase();

    if (k === 'escape') {
      var help = document.getElementById('_kbdHelp');
      if (help) { help.remove(); return }
      // a visible modal-ish overlay the tool rendered
      var modal = document.querySelector('[id*="odal"]:not([style*="display: none"]), [id*="odal"]:not([style*="display:none"])');
      if (modal && visible(modal) && typeof window.closeModal === 'function') { window.closeModal(); return }
      if (typingIn(e) && e.target.value) { e.target.value = ''; e.target.dispatchEvent(new Event('input', { bubbles: true })); return }
      return;
    }

    if (mod && k === 'enter') {
      var run = findButton(PRIMARY);
      if (run) { e.preventDefault(); run.click(); }
      return;
    }
    if (mod && k === 's') {
      var dl = findButton(DOWNLOADY);
      if (dl) { e.preventDefault(); dl.click(); }
      return;
    }
    if (mod && k === 'k') {
      var f1 = firstField();
      if (f1) { e.preventDefault(); f1.focus(); if (f1.select) f1.select(); }
      return;
    }
    if (typingIn(e)) return;                 // plain keys are for the page, not us

    if (e.key === '/') {
      var f2 = firstField();
      if (f2) { e.preventDefault(); f2.focus(); if (f2.select) f2.select(); }
      return;
    }
    if (e.key === '?') { e.preventDefault(); showHelp(); return; }
  });

  /* A small, unobtrusive hint so the shortcuts are discoverable at all. */
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (!document.querySelector('.tool-section')) return;      // tool pages only
      if (storeGetRaw('kbdHintShown', null)) return;
      var f = document.querySelector('footer');
      if (!f) return;
      var tip = document.createElement('p');
      tip.className = 'info';
      tip.style.cssText = 'text-align:center;font-size:.78rem;margin:.6rem 0';
      tip.innerHTML = 'Tip: press <strong>?</strong> for keyboard shortcuts on any tool.';
      f.parentNode.insertBefore(tip, f);
      storeSetRaw('kbdHintShown', '1', true);
    }, 3000);
  });
})();

/* ---------------------------------------------------------------------------
   Touch support for drawing and dragging.

   Several tools were built with mousedown/mousemove/mouseup only. On a phone
   those events never fire, so drawing a whiteout box, trimming audio or
   repositioning a collage image did nothing at all — no error, just a dead
   canvas. These helpers let a tool register one handler that works for both a
   mouse and a finger.

   onDragStart(el, begin)  begin(pos, ev) -> optional {move, end}
     pos is {x, y} relative to el. Returning handlers keeps the per-gesture
     closure the mouse code already used, so call sites barely change.

   touchShim(el)  mirrors touch events onto the mouse events a tool already
     listens for. Use where the existing code is too tangled to restructure.

   Both call preventDefault on touchmove so the page does not scroll while a
   gesture is in progress, but only once a drag has actually started, so
   ordinary scrolling over a canvas still works.
--------------------------------------------------------------------------- */
function _ptPos(el, ev) {
  var r = el.getBoundingClientRect();
  var src = (ev.touches && ev.touches[0]) || (ev.changedTouches && ev.changedTouches[0]) || ev;
  return { x: src.clientX - r.left, y: src.clientY - r.top,
           clientX: src.clientX, clientY: src.clientY };
}

function onDragStart(el, begin) {
  if (!el || typeof begin !== 'function') return;

  function run(startEv, isTouch) {
    var handlers = begin(_ptPos(el, startEv), startEv);
    if (handlers === false) return;
    handlers = handlers || {};
    var moved = false;

    function onMove(ev) {
      moved = true;
      /* Only block scrolling once the gesture is clearly a drag, so a plain
         swipe to scroll the page is still possible. */
      if (isTouch && ev.cancelable) ev.preventDefault();
      if (handlers.move) handlers.move(_ptPos(el, ev), ev);
    }
    function onEnd(ev) {
      if (isTouch) {
        document.removeEventListener('touchmove', onMove, { passive: false });
        document.removeEventListener('touchend', onEnd);
        document.removeEventListener('touchcancel', onEnd);
      } else {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onEnd);
      }
      if (handlers.end) handlers.end(_ptPos(el, ev), ev, moved);
    }
    if (isTouch) {
      document.addEventListener('touchmove', onMove, { passive: false });
      document.addEventListener('touchend', onEnd);
      document.addEventListener('touchcancel', onEnd);
    } else {
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onEnd);
    }
  }

  el.addEventListener('mousedown', function (e) { run(e, false) });
  el.addEventListener('touchstart', function (e) {
    /* Ignore pinch and other multi-finger gestures; let the browser zoom. */
    if (e.touches && e.touches.length > 1) return;
    run(e, true);
  }, { passive: true });
}

function touchShim(el) {
  if (!el || el._touchShimmed) return;
  el._touchShimmed = true;
  var active = false;

  function forward(type, src) {
    var t = (src.touches && src.touches[0]) || (src.changedTouches && src.changedTouches[0]);
    if (!t) return;
    el.dispatchEvent(new MouseEvent(type, {
      bubbles: true, cancelable: true, view: window,
      clientX: t.clientX, clientY: t.clientY, buttons: 1
    }));
  }

  el.addEventListener('touchstart', function (e) {
    if (e.touches && e.touches.length > 1) return;
    active = true;
    forward('mousedown', e);
  }, { passive: true });

  el.addEventListener('touchmove', function (e) {
    if (!active) return;
    if (e.cancelable) e.preventDefault();
    forward('mousemove', e);
  }, { passive: false });

  function finish(e) {
    if (!active) return;
    active = false;
    forward('mouseup', e);
  }
  el.addEventListener('touchend', finish);
  el.addEventListener('touchcancel', finish);
}

/* ===== Shared history and export helpers ================================
   Nine tools needed a short list of recent work and five needed a way to get
   the result out. Writing that nine times would mean nine slightly different
   implementations to keep in step, so it lives here once.

   Each tool opts in with one call and supplies only what is specific to it:
   a storage key, how to label an entry, and how to put an entry back. */

/* toolHistory(cfg) -> { push, render, clear }

   cfg.key      storage key, e.g. 'bmi_hist'
   cfg.into     id of the container to render into
   cfg.label    (entry) -> the text shown for that entry
   cfg.apply    (entry) -> put it back into the form
   cfg.max      how many to keep, default 10
   cfg.empty    message shown when there is nothing yet
   cfg.same     optional (a, b) -> treat as the same entry, so a repeat moves
                to the front instead of duplicating
*/
function toolHistory(cfg) {
  var max = cfg.max || 10;
  var ns = 'th_' + cfg.key;

  function read() {
    var v = storeGet(cfg.key, []);
    return Array.isArray(v) ? v : [];
  }

  function render() {
    var box = document.getElementById(cfg.into);
    if (!box) return;
    var list = read();
    if (!list.length) {
      box.innerHTML = '<p class="info" style="font-size:.82rem">' +
        (cfg.empty || 'Your recent work will appear here.') + '</p>';
      return;
    }
    box.innerHTML = list.map(function (e, i) {
      return '<div style="background:var(--card);border-radius:8px;padding:.4rem .6rem;' +
        'margin:.25rem 0;display:flex;gap:.5rem;align-items:center;flex-wrap:wrap">' +
        '<span style="flex:1;min-width:130px;font-size:.82rem">' +
        String(cfg.label(e)).replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</span>' +
        (cfg.apply ? '<button class="btn btn-outline" style="font-size:.75rem;' +
          'padding:.25rem .55rem" onclick="window.' + ns + '.use(' + i + ')">Load</button>' : '') +
        '</div>';
    }).join('') +
      '<button class="btn btn-outline" style="font-size:.78rem;padding:.3rem .6rem;' +
      'margin-top:.3rem" onclick="window.' + ns + '.clear()">🗑️ Clear</button>';
  }

  function push(entry) {
    if (!entry) return;
    var list = read();
    if (cfg.same) {
      list = list.filter(function (e) { return !cfg.same(e, entry) });
    }
    list.unshift(entry);
    if (list.length > max) list = list.slice(0, max);
    storeSet(cfg.key, list, true);
    render();
  }

  function use(i) {
    var e = read()[i];
    if (e && cfg.apply) cfg.apply(e);
  }

  function clear() {
    storeDel(cfg.key);
    render();
    notify('History cleared.', 'info');
  }

  var api = { push: push, render: render, clear: clear, use: use, read: read };
  window[ns] = api;
  render();
  return api;
}

/* toolExport(cfg) — text and CSV download from one description.

   cfg.name     base filename without extension
   cfg.title    heading for the text report
   cfg.lines    () -> array of 'Label: value' strings, or null when there is
                nothing to export yet
   cfg.rows     optional () -> { header: [...], rows: [[...], ...] } for CSV
*/
function toolExport(cfg) {
  function textReport() {
    var lines = cfg.lines ? cfg.lines() : null;
    if (!lines || !lines.length) return null;
    return [cfg.title || 'Report',
            'Generated ' + new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
            ''].concat(lines).join('\n');
  }

  function downloadText() {
    var txt = textReport();
    if (!txt) { notify('Nothing to export yet — run the calculation first.', 'warn'); return }
    download(new Blob([txt], { type: 'text/plain;charset=utf-8' }),
             (cfg.name || 'report') + '.txt');
    notify('Downloaded.', 'ok');
  }

  function copyText() {
    var txt = textReport();
    if (!txt) { notify('Nothing to copy yet — run the calculation first.', 'warn'); return }
    copyNow(txt, 'Copied — paste it wherever you need it.');
  }

  function downloadCsv() {
    if (!cfg.rows) { downloadText(); return }
    var data = cfg.rows();
    if (!data || !data.rows || !data.rows.length) {
      notify('Nothing to export yet — run the calculation first.', 'warn');
      return;
    }
    /* BOM so Excel does not mangle the rupee sign or any accented text */
    var out = '\uFEFF' + data.header.join(',') + '\n';
    data.rows.forEach(function (r) {
      out += r.map(function (c) {
        var s = String(c == null ? '' : c);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',') + '\n';
    });
    download(new Blob([out], { type: 'text/csv;charset=utf-8' }),
             (cfg.name || 'report') + '.csv');
    notify('CSV downloaded.', 'ok');
  }

  var ns = 'tx_' + (cfg.name || 'report').replace(/[^a-z0-9]/gi, '');
  var api = { text: downloadText, csv: downloadCsv, copy: copyText, build: textReport };
  window[ns] = api;
  return api;
}

/* numField(id) — read a numeric field and say what is wrong with it.
   Returns { ok: true, value } or { ok: false, why }. The messages name the
   field and the problem, because "invalid input" tells the user nothing. */
function numField(id, label, opts) {
  opts = opts || {};
  var el = document.getElementById(id);
  if (!el) return { ok: false, why: null };          /* field not on this page */
  var raw = String(el.value == null ? '' : el.value).trim();
  if (!raw) {
    return { ok: false, why: opts.optional ? null : 'Enter ' + label + '.' };
  }
  if (!/^-?\d*\.?\d+$/.test(raw)) {
    return { ok: false, why: label.charAt(0).toUpperCase() + label.slice(1) +
             ' must be a number — "' + raw.slice(0, 14) + '" is not.' };
  }
  var v = parseFloat(raw);
  if (!isFinite(v)) return { ok: false, why: label + ' is not a finite number.' };
  if (opts.positive && v <= 0) {
    return { ok: false, why: label.charAt(0).toUpperCase() + label.slice(1) +
             ' must be greater than zero.' };
  }
  if (opts.min != null && v < opts.min) {
    return { ok: false, why: label.charAt(0).toUpperCase() + label.slice(1) +
             ' cannot be below ' + opts.min + '.' };
  }
  if (opts.max != null && v > opts.max) {
    return { ok: false, why: label.charAt(0).toUpperCase() + label.slice(1) +
             ' cannot be above ' + opts.max + '.' };
  }
  if (opts.integer && v !== Math.round(v)) {
    return { ok: false, why: label.charAt(0).toUpperCase() + label.slice(1) +
             ' must be a whole number.' };
  }
  return { ok: true, value: v };
}

/* checkFields(specs) — validate several at once and report the first problem.
   specs: [ [id, label, opts], ... ]  ->  { ok, values, why } */
function checkFields(specs) {
  var values = {};
  for (var i = 0; i < specs.length; i++) {
    var r = numField(specs[i][0], specs[i][1], specs[i][2]);
    if (!r.ok) {
      if (r.why) { notify(r.why, 'warn'); return { ok: false, why: r.why } }
      continue;                                      /* optional or absent */
    }
    values[specs[i][0]] = r.value;
  }
  return { ok: true, values: values };
}

window.toolHistory = toolHistory;
window.toolExport = toolExport;
window.numField = numField;
window.checkFields = checkFields;


/* ---- Cross-tab write protection ----------------------------------------
   Two tabs of the same tool share one localStorage. Reproduced on notes:
   write a note in tab B, then type in tab A, and tab A writes its stale
   in-memory state over the key — tab B's note is gone with no warning.
   Confirmed the same on todo and budget-tracker. 33 tools write a whole
   state object to one key, and nothing listened for the `storage` event,
   which browsers fire in every OTHER tab when one tab writes.

   So: track what this tab wrote, notice when another tab changes the same
   key, and refuse the next overwrite instead of destroying their work.
   Refusing beats merging — two unknown object shapes cannot be merged
   safely from a generic helper — and it beats the current silent loss. */
/* _lastWrote and _staleKeys are declared at the top of this file. */

try {
  window.addEventListener('storage', function (e) {
    /* e.key is null when another tab calls clear() */
    if (!e.key) { _staleKeys = Object.create(null); _lastWrote = Object.create(null); return; }
    /* Only a key this tab has also written can be clobbered by this tab. */
    if (!(e.key in _lastWrote)) return;
    /* If the other tab wrote exactly what we hold, there is nothing to lose. */
    if (e.newValue === _lastWrote[e.key]) return;
    _staleKeys[e.key] = true;
  });
} catch (e) { /* no window, or storage events unavailable */ }

/* Let a tool opt out for a key it genuinely owns per tab, and let the user
   deliberately take over after being warned. */
function storeClaim(key) {
  delete _staleKeys[key];
  try { _lastWrote[key] = localStorage.getItem(key); } catch (e) {}
}
window.storeClaim = storeClaim;
function storeIsStale(key) { return !!_staleKeys[key]; }
window.storeIsStale = storeIsStale;


/* ---- Accessible names for icon-only buttons ------------------------------
   An audit of all 122 tools found 213 kinds of button whose only content is
   an emoji or symbol, with no title and no aria-label — most of them the
   theme toggle in the shared nav, plus download, delete and zoom buttons
   rendered into result rows. A screen reader announces those as "button" or
   reads the emoji's Unicode name ("floppy disk"), which does not say what it
   does. This names them from the icons actually used on this site, and keeps
   doing so as tools render new rows. A button that already has a name, or
   any letters or digits, is left alone. */
var _ICON_NAMES = {
  '\uD83C\uDF19': 'Toggle dark and light theme', '\u2600\uFE0F': 'Toggle dark and light theme',
  '\u2600': 'Toggle dark and light theme',
  '\uD83D\uDCBE': 'Download', '\u2B07\uFE0F': 'Download', '\u2B07': 'Download',
  '\uD83D\uDDD1\uFE0F': 'Delete', '\uD83D\uDDD1': 'Delete',
  '\u2715': 'Remove', '\u2716': 'Remove', '\u00D7': 'Remove', '\u2717': 'Remove',
  '\u2795': 'Increase', '\u2796': 'Decrease', '+': 'Increase', '\u2212': 'Decrease', '-': 'Decrease',
  '\uD83D\uDD0D+': 'Zoom in', '\uD83D\uDD0D\u2212': 'Zoom out', '\uD83D\uDD0D-': 'Zoom out',
  '\u2699\uFE0F': 'Settings', '\u2699': 'Settings',
  '\uD83D\uDC4D': 'Mark this time as good', '\uD83D\uDC4E': 'Mark this time as bad',
  '\uD83D\uDCCB': 'Copy', '\u270F\uFE0F': 'Edit', '\u270F': 'Edit',
  '\u2191': 'Move up', '\u2193': 'Move down', '\u25B2': 'Move up', '\u25BC': 'Move down',
  '\u25B6': 'Play', '\u25B6\uFE0F': 'Play', '\u23F8': 'Pause', '\u23F8\uFE0F': 'Pause',
  '\u23EE': 'Previous', '\u23ED': 'Next', '\u21BA': 'Reset', '\u21BB': 'Redo',
  '\u21B6': 'Undo', '\u21A9': 'Undo', '\u21AA': 'Redo', '\uD83D\uDD0A': 'Read aloud',
  '\u2606': 'Add to favourites', '\u2605': 'Remove from favourites',
  '\u2630': 'Menu', '\u2026': 'More options', '\u22EE': 'More options',
  '\u232B': 'Backspace', '(': 'Open bracket', ')': 'Close bracket',
  '\u00F7': 'Divide', '=': 'Equals', '.': 'Decimal point', '%': 'Percent',
  '\u00B1': 'Change sign', '\u221A': 'Square root', '^': 'Power'
};
function _labelIcons(root) {
  try {
    var list = (root || document).querySelectorAll('button,[role=button]');
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      if (b.hasAttribute('aria-label') || b.hasAttribute('aria-labelledby')) continue;
      var t = (b.textContent || '').trim();
      if (!t || /[\p{L}\p{N}]/u.test(t)) continue;      /* has words: already named */
      var name = _ICON_NAMES[t] || (b.getAttribute('title'));
      /* a symbol in a picker grid IS its own content: say so */
      if (!name && t.length <= 4) name = 'Insert ' + t;
      if (name) b.setAttribute('aria-label', name);
    }
  } catch (e) { /* older engines without \p{} support: leave buttons as they are */ }
}
try {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { _labelIcons(); });
  } else { _labelIcons(); }
  /* tools render buttons into result rows after load; name those too */
  var _iconObs = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      if (muts[i].addedNodes && muts[i].addedNodes.length) { _labelIcons(); return; }
    }
  });
  var _startObs = function () { if (document.body) _iconObs.observe(document.body, { childList: true, subtree: true }); };
  if (document.body) _startObs(); else document.addEventListener('DOMContentLoaded', _startObs);
} catch (e) {}

/* ---------------------------------------------------------------------------
   FileHandoff: carry a file chosen on the homepage ("Have a file? Drop it here")
   into the tool the visitor clicks.

   A browser cannot pass a File from one page to the next, so the homepage keeps it
   in this browser's IndexedDB for the moment between the click and the tool page
   loading. The tool page takes it out (reading and deleting happen in one
   transaction), puts it into the tool's own file input and fires "change", so the
   tool behaves exactly as if the visitor had chosen the file there. Nothing leaves
   the device. A file that was never picked up is deleted on the next page load once
   it is older than five minutes.
   --------------------------------------------------------------------------- */
var FileHandoff = (function () {
  var DB = 'fth-handoff', ST = 'files', KEY = 'pending', TTL = 5 * 60 * 1000;
  var supported = (function () { try { return !!(window.indexedDB && window.DataTransfer && window.File); } catch (e) { return false; } })();
  var EXT = { pdf: 'application/pdf', json: 'application/json', txt: 'text/plain', csv: 'text/csv', svg: 'image/svg+xml', jpg: 'image/jpeg', jpeg: 'image/jpeg',
    png: 'image/png', webp: 'image/webp', gif: 'image/gif', bmp: 'image/bmp', avif: 'image/avif', heic: 'image/heic', heif: 'image/heif', mp3: 'audio/mpeg', wav: 'audio/wav',
    m4a: 'audio/mp4', ogg: 'audio/ogg', aac: 'audio/aac', flac: 'audio/flac', mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', mkv: 'video/x-matroska', avi: 'video/x-msvideo',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };

  function open() {
    return new Promise(function (res, rej) {
      if (!supported) return rej(new Error('unsupported'));
      var r;
      try { r = indexedDB.open(DB, 1); } catch (e) { return rej(e); }
      r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
      r.onsuccess = function () { res(r.result); };
      r.onerror = function () { rej(r.error || new Error('idb')); };
      r.onblocked = function () { rej(new Error('idb blocked')); };
    });
  }
  /* run fn(store) in one transaction; resolves with whatever fn returned once it committed */
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(ST, mode), out = { v: undefined };
        try { fn(t.objectStore(ST), out); } catch (e) { db.close(); return rej(e); }
        t.oncomplete = function () { db.close(); res(out.v); };
        t.onerror = t.onabort = function () { db.close(); rej(t.error || new Error('idb tx')); };
      });
    });
  }
  /* opts.fill: CSS selector of a textarea to fill when the tool has no file input */
  function put(file, opts) {
    return tx('readwrite', function (st) { st.put({ file: file, name: file.name, ts: Date.now(), fill: (opts && opts.fill) || '' }, KEY); });
  }
  function take() {
    return tx('readwrite', function (st, out) {
      var g = st.get(KEY);
      g.onsuccess = function () { out.v = g.result || null; if (g.result) st.delete(KEY); };
    }).then(function (v) { return v && Date.now() - v.ts <= TTL ? v : null; });
  }
  function clear() { return tx('readwrite', function (st) { st.delete(KEY); }).catch(function () {}); }
  /* drop a leftover that nobody picked up */
  function purgeExpired() {
    return tx('readwrite', function (st) {
      var g = st.get(KEY);
      g.onsuccess = function () { if (g.result && Date.now() - g.result.ts > TTL) st.delete(KEY); };
    }).catch(function () {});
  }

  /* Does this <input accept="..."> take the file? Same idea as the browser's own picker. */
  function accepts(input, file) {
    var list = (input.getAttribute('accept') || '').toLowerCase().split(',').map(function (s) { return s.trim(); }).filter(Boolean);
    if (!list.length) return true;
    var name = (file.name || '').toLowerCase(), ext = (name.match(/\.([a-z0-9]+)$/) || [])[1] || '';
    var type = (file.type || EXT[ext] || '').toLowerCase();
    return list.some(function (t) {
      if (t.charAt(0) === '.') return name.slice(-t.length) === t;
      if (t.slice(-2) === '/*') return type.indexOf(t.slice(0, -1)) === 0;
      return type === t;
    });
  }
  function pick(file) {
    var ins = Array.prototype.slice.call(document.querySelectorAll('input[type=file]'));
    for (var i = 0; i < ins.length; i++) if (!ins[i].disabled && accepts(ins[i], file)) return ins[i];
    return null;
  }
  function give(input, file) {
    var dt = new DataTransfer();
    dt.items.add(file);
    input.files = dt.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }
  function receive() {
    return take().then(function (rec) {
      if (!rec || !rec.file) return false;
      var f = rec.file, input = pick(f);
      if (input) {
        give(input, f);
        if (typeof notify === 'function') notify('Opened ' + f.name + ' from the home page.', 'ok');
        return true;
      }
      if (rec.fill) {
        var ta = document.querySelector(rec.fill);
        if (ta && f.size <= 2 * 1024 * 1024) {
          return f.text().then(function (t) {
            ta.value = t; ta.dispatchEvent(new Event('input', { bubbles: true }));
            if (typeof notify === 'function') notify('Opened ' + f.name + ' from the home page.', 'ok');
            return true;
          });
        }
      }
      if (typeof notify === 'function') notify('This tool cannot open ' + f.name + '. Choose a file of the right type here.', 'warn');
      return false;
    }).catch(function () { return false; });
  }
  /* tool pages pick up a pending file once everything on the page has started */
  try {
    if (supported) {
      var onTool = location.pathname.indexOf('/tools/') === 0;
      var go = function () { setTimeout(function () { (onTool ? receive : purgeExpired)(); }, 250); };
      if (document.readyState === 'complete') go(); else window.addEventListener('load', go);
    }
  } catch (e) {}
  return { supported: supported, put: put, take: take, clear: clear, receive: receive, accepts: accepts, pick: pick, purgeExpired: purgeExpired };
})();
