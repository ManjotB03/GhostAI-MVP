// "Save to GhostAI" bookmark button. Runs on the job page in the user's own
// browser (so it works on LinkedIn and Indeed, which block server-side reads),
// collects the job details, opens /save-job in a small window and hands the
// details over with postMessage once that window says it's ready.
// Nothing is saved until the user presses Save in the GhostAI window.

export function bookmarkletCode(site: string): string {
  const S = JSON.stringify(site);
  const src = `(function(){var S=${S};
function q(s){try{var e=document.querySelector(s);return e?(e.innerText||e.textContent||'').trim():''}catch(x){return ''}}
function m(n){var e=document.querySelector('meta[property="'+n+'"],meta[name="'+n+'"]');return e?(e.getAttribute('content')||'').trim():''}
function txt(h){try{return new DOMParser().parseFromString(String(h||''),'text/html').body.textContent||''}catch(x){return ''}}
var t='',c='',d='';
var ls=document.querySelectorAll('script[type="application/ld+json"]');
for(var i=0;i<ls.length&&!t;i++){try{var j=JSON.parse(ls[i].textContent);var a=[].concat(j&&j['@graph']?j['@graph']:j);for(var k=0;k<a.length;k++){var o=a[k];if(o&&[].concat(o['@type']).indexOf('JobPosting')>-1){t=o.title||'';var h=o.hiringOrganization;c=h?(h.name||(typeof h==='string'?h:'')):'';d=txt(o.description);break}}}catch(x){}}
if(!t)t=q('.job-details-jobs-unified-top-card__job-title')||q('h1.jobsearch-JobInfoHeader-title')||q('.top-card-layout__title')||m('og:title')||q('h1')||document.title;
if(!c)c=q('.job-details-jobs-unified-top-card__company-name')||q('[data-testid="inlineHeader-companyName"]')||q('.topcard__org-name-link')||m('og:site_name');
if(!d)d=q('#job-details')||q('.jobs-description__content')||q('#jobDescriptionText')||q('.description__text')||m('og:description');
var sel=String(window.getSelection?window.getSelection():'').trim();if(sel.length>200)d=sel;
var data={type:'ghostai-job',url:location.href,title:String(t).slice(0,200),company:String(c).slice(0,120),description:String(d).replace(/\\n{3,}/g,'\\n\\n').slice(0,12000)};
var w=window.open(S+'/save-job','ghostai_save','width=520,height=760');
if(!w){alert('Please allow pop-ups for this site to save jobs to GhostAI.');return}
function on(e){if(e.origin!==S||!e.data||e.data.type!=='ghostai-ready')return;w.postMessage(data,S);window.removeEventListener('message',on)}
window.addEventListener('message',on);})();`;
  return "javascript:" + encodeURIComponent(src.replace(/\n/g, ""));
}
