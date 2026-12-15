// Admin web pages, served as real .html addresses: /admin/login.html and /admin/dashboard.html (no secrets inside them).
// Everything shown is put on the page with textContent (never innerHTML). The admin token is kept only in this browser tab
// (sessionStorage) and sent to the same website as a Bearer header.
const head = (title) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><title>${title}</title>
<style>
:root{color-scheme:dark light;--bg:#0e1015;--card:#171a21;--fg:#e8e9ec;--mut:#98a0ad;--line:#272c36;--acc:#5b9dff;--bad:#ff6b6b;--ok:#4fd18b;--warn:#f0b64a}
@media (prefers-color-scheme:light){:root{--bg:#f3f4f7;--card:#fff;--fg:#1b1e24;--mut:#5d6573;--line:#dde0e6;--acc:#1f6feb;--bad:#c62828;--ok:#1b7f45;--warn:#a86a00}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.45 system-ui,sans-serif}
main{max-width:1040px;margin:0 auto;padding:20px 16px}
h1{font-size:21px;margin:0}h2{font-size:15px;margin:0 0 10px}
.card{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:14px;margin:0 0 14px}
label{display:block;font-size:12px;color:var(--mut);margin:0 0 3px}
input,select{width:100%;padding:8px;border:1px solid var(--line);border-radius:6px;background:transparent;color:inherit;font:inherit}
select option{color:#000}
.row{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-bottom:10px;align-items:end}
button{padding:7px 12px;border-radius:6px;border:1px solid var(--acc);background:var(--acc);color:#fff;font:inherit;cursor:pointer}
button.ghost{background:transparent;color:var(--fg);border-color:var(--line)}button.danger{background:transparent;color:var(--bad);border-color:var(--bad)}
button:disabled{opacity:.5;cursor:default}
table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--mut);font-weight:600;font-size:12px}code{font-family:ui-monospace,Consolas,monospace;font-size:13px}
.bad{color:var(--bad)}.ok{color:var(--ok)}.warn{color:var(--warn)}.mut{color:var(--mut)}.scroll{overflow-x:auto}
.top{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px}
.stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin-bottom:14px}
.stat{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:10px 12px}.stat b{display:block;font-size:24px}.stat span{font-size:12px;color:var(--mut)}
.acts button{margin:0 4px 4px 0;padding:4px 9px;font-size:13px}
.detail td{background:rgba(127,127,127,.07)}
#toast{position:fixed;bottom:16px;left:50%;transform:translateX(-50%);background:var(--card);border:1px solid var(--line);padding:9px 14px;border-radius:8px;max-width:90vw;display:none;z-index:9}
dialog{background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:10px;max-width:440px;width:92vw}
dialog::backdrop{background:rgba(0,0,0,.55)}
</style></head><body>`;

export const LOGIN_PAGE = head("License admin - sign in") + `
<main style="max-width:420px;padding-top:12vh">
<h1 style="margin-bottom:14px">License admin</h1>
<form class="card" id="f" autocomplete="off">
  <label for="tok">Admin token (ADMIN_TOKEN)</label>
  <input id="tok" type="password" required autofocus style="margin-bottom:10px">
  <button id="go" type="submit" style="width:100%">Sign in</button>
  <p id="err" class="bad" style="margin:10px 0 0;min-height:1.3em"></p>
  <p class="mut" style="margin:0;font-size:13px">The token stays in this browser tab only.</p>
</form>
<script>
(function(){
  var $=function(i){return document.getElementById(i)};
  try{if(sessionStorage.getItem('tok'))location.replace('/admin/dashboard.html')}catch(e){}
  $('f').onsubmit=function(ev){
    ev.preventDefault();var t=$('tok').value.trim();$('go').disabled=true;$('err').textContent='';
    fetch('/admin/list',{headers:{authorization:'Bearer '+t}}).then(function(r){
      if(r.status===401)throw new Error('Wrong admin token');
      if(r.status===429)throw new Error('Too many tries, wait a minute');
      if(!r.ok)throw new Error('Server error '+r.status);
      try{sessionStorage.setItem('tok',t)}catch(e){throw new Error('This browser blocks sessionStorage')}
      location.href='/admin/dashboard.html';
    }).catch(function(e){$('err').textContent=e.message;$('go').disabled=false});
  };
})();
</script></main></body></html>`;

export const DASHBOARD_PAGE = head("License admin") + `
<main>
<div class="top"><h1>License admin</h1><span><button class="ghost" id="reload">Refresh</button> <button class="ghost" id="out">Sign out</button></span></div>
<div class="stats" id="stats"></div>
<div class="card">
  <h2>Make a license</h2>
  <div class="row">
    <div><label for="name">Name (who it is for)</label><input id="name" maxlength="60"></div>
    <div><label for="days">Days (empty = never expires)</label><input id="days" type="number" min="1" max="3650"></div>
    <div><label for="inst">Websites allowed</label><input id="inst" type="number" min="1" max="50" value="1"></div>
    <div><label for="note">Private note</label><input id="note" maxlength="200"></div>
    <div><button id="make" style="width:100%">Create</button></div>
  </div>
  <div id="made" class="ok" style="word-break:break-all"></div>
</div>
<div class="card">
  <div class="row" style="grid-template-columns:2fr 1fr">
    <div><label for="q">Search (key, name, note, site)</label><input id="q" placeholder="type to filter"></div>
    <div><label for="flt">Show</label><select id="flt"><option value="all">All</option><option value="active">Active</option><option value="expired">Expired</option><option value="revoked">Revoked</option></select></div>
  </div>
  <div class="scroll"><table><thead><tr><th>Key</th><th>Name</th><th>Sites</th><th>Expires</th><th>Status</th><th></th></tr></thead><tbody id="rows"></tbody></table></div>
</div>
<dialog id="dlg"><form method="dialog" id="ef">
  <h2 id="etitle">Edit</h2>
  <div style="margin-bottom:10px"><label for="en">Name</label><input id="en" maxlength="60"></div>
  <div style="margin-bottom:10px"><label for="eno">Private note</label><input id="eno" maxlength="200"></div>
  <div class="row"><div><label for="es">Websites allowed</label><input id="es" type="number" min="1" max="50"></div>
  <div><label for="ex">Add days to expiry</label><input id="ex" type="number" min="1" max="3650" placeholder="optional"></div></div>
  <label style="margin-bottom:10px"><input id="enev" type="checkbox" style="width:auto"> Never expires</label>
  <div style="display:flex;gap:8px;justify-content:flex-end"><button type="button" class="ghost" id="ecancel">Cancel</button><button type="submit" id="esave">Save</button></div>
</form></dialog>
<div id="toast"></div>
<script>
(function(){
  var $=function(i){return document.getElementById(i)};
  var tok='';try{tok=sessionStorage.getItem('tok')||''}catch(e){}
  if(!tok){location.replace('/admin/login.html');return}
  var all=[],open={},editKey=null,timer=null;
  function toast(t,bad){var e=$('toast');e.textContent=t;e.className=bad?'bad':'ok';e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(function(){e.style.display='none'},4000)}
  function logout(){try{sessionStorage.removeItem('tok')}catch(e){}location.replace('/admin/login.html')}
  function api(path,body){
    return fetch(path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+tok,'content-type':'application/json'},body:body?JSON.stringify(body):undefined})
      .then(function(r){if(r.status===401){logout();throw new Error('Signed out')}
        return r.json().catch(function(){return{}}).then(function(j){if(!r.ok||j.ok===false)throw new Error(j.error||('error '+r.status));return j})});
  }
  function el(tag,text,cls){var e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
  function status(l){if(l.revoked)return['revoked','bad'];if(l.expiresAt&&new Date(l.expiresAt)<new Date())return['expired','warn'];return['active','ok']}
  function copy(t){(navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(function(){toast('Copied')},function(){toast('Copy failed, select it by hand',true)})}
  function act(td,label,cls,fn){var b=el('button',label,cls||'ghost');b.onclick=function(){b.disabled=true;Promise.resolve(fn()).then(load).catch(function(e){toast(e.message,true)}).then(function(){b.disabled=false})};td.appendChild(b)}
  function stats(){
    var c={t:all.length,a:0,e:0,r:0,s:0};
    all.forEach(function(l){var s=status(l)[0];if(s==='active')c.a++;else if(s==='expired')c.e++;else c.r++;c.s+=Object.keys(l.instances||{}).length});
    var box=$('stats');box.textContent='';
    [['Total',c.t],['Active',c.a],['Expired',c.e],['Revoked',c.r],['Sites in use',c.s]].forEach(function(x){var d=el('div',undefined,'stat');d.appendChild(el('b',String(x[1])));d.appendChild(el('span',x[0]));box.appendChild(d)});
  }
  function render(){
    var q=$('q').value.trim().toLowerCase(),f=$('flt').value,rows=$('rows');rows.textContent='';
    var list=all.filter(function(l){
      if(f!=='all'&&status(l)[0]!==f)return false;if(!q)return true;
      var hay=(l.key+' '+l.name+' '+(l.note||'')+' '+Object.keys(l.instances||{}).map(function(k){return l.instances[k].host||''}).join(' ')).toLowerCase();return hay.indexOf(q)>=0});
    list.forEach(function(l){
      var tr=el('tr'),k=el('td'),st=status(l),n=Object.keys(l.instances||{}).length;
      k.appendChild(el('code',l.key));tr.appendChild(k);
      var nm=el('td',l.name);if(l.note)nm.appendChild(el('div',l.note,'mut'));tr.appendChild(nm);
      tr.appendChild(el('td',n+' / '+l.maxInstances));
      tr.appendChild(el('td',l.expiresAt?l.expiresAt.slice(0,10):'never'));
      tr.appendChild(el('td',st[0],st[1]));
      var td=el('td',undefined,'acts');
      act(td,'Copy','ghost',function(){copy(l.key)});
      act(td,open[l.key]?'Hide sites':'Sites','ghost',function(){open[l.key]=!open[l.key]});
      act(td,'Edit','ghost',function(){edit(l)});
      act(td,l.revoked?'Restore':'Revoke','ghost',function(){return api('/admin/revoke',{key:l.key,revoked:!l.revoked}).then(function(){toast(l.revoked?'Restored':'Revoked')})});
      act(td,'Delete','danger',function(){if(!confirm('Delete '+l.name+' ('+l.key+') for good? Their website stops working.'))return;return api('/admin/delete',{key:l.key}).then(function(){toast('Deleted')})});
      tr.appendChild(td);rows.appendChild(tr);
      if(open[l.key]){
        var dr=el('tr',undefined,'detail'),dc=el('td');dc.colSpan=6;
        var ids=Object.keys(l.instances||{});
        if(!ids.length)dc.appendChild(el('span','No website has used this key yet.','mut'));
        ids.forEach(function(id){var v=l.instances[id],line=el('div');
          line.appendChild(el('span',(v.host||'unknown host')+'  ','ok'));
          line.appendChild(el('span','first '+String(v.firstSeen||'?').slice(0,16).replace('T',' ')+' / last '+String(v.lastSeen||'?').slice(0,16).replace('T',' ')+'  ','mut'));
          var b=el('button','Remove','danger');b.style.cssText='padding:2px 8px;font-size:12px';
          b.onclick=function(){b.disabled=true;api('/admin/remove-site',{key:l.key,instance:id}).then(function(){toast('Site removed');return load()}).catch(function(e){toast(e.message,true);b.disabled=false})};
          line.appendChild(b);dc.appendChild(line)});
        dr.appendChild(dc);rows.appendChild(dr);
      }
    });
    if(!list.length){var e=el('tr'),c=el('td',all.length?'No match.':'No licenses yet.','mut');c.colSpan=6;e.appendChild(c);rows.appendChild(e)}
  }
  function load(){return api('/admin/list',null).then(function(j){all=j.licenses;stats();render()}).catch(function(e){if(e.message!=='Signed out')toast(e.message,true)})}
  function edit(l){
    editKey=l.key;$('etitle').textContent='Edit '+l.key;$('en').value=l.name;$('eno').value=l.note||'';$('es').value=l.maxInstances;$('ex').value='';$('enev').checked=!l.expiresAt;
    $('dlg').showModal();
  }
  $('ecancel').onclick=function(){$('dlg').close()};
  $('ef').onsubmit=function(){
    var b={key:editKey,name:$('en').value.trim(),note:$('eno').value,maxInstances:Number($('es').value)};
    if($('enev').checked)b.expiresAt=null;else if($('ex').value)b.extendDays=Number($('ex').value);
    api('/admin/update',b).then(function(){toast('Saved');return load()}).catch(function(e){toast(e.message,true)});
  };
  $('make').onclick=function(){
    var body={name:$('name').value.trim(),instances:Number($('inst').value||1),note:$('note').value};
    if($('days').value)body.days=Number($('days').value);
    $('make').disabled=true;
    api('/admin/create',body).then(function(j){$('made').textContent='Created: '+j.license.key+'  (send it to the buyer privately)';copy(j.license.key);$('name').value='';$('note').value='';return load()})
      .catch(function(e){$('made').textContent='';toast(e.message,true)}).then(function(){$('make').disabled=false});
  };
  $('q').oninput=render;$('flt').onchange=render;$('reload').onclick=load;$('out').onclick=logout;
  load();timer=setInterval(function(){if(!document.hidden&&!$('dlg').open)load()},30000);
})();
</script></main></body></html>`;
