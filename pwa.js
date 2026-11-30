/* PWA UI only; no access to application databases. */
(() => {
  'use strict';
  const status = document.getElementById('klpPwaStatus');
  const install = document.getElementById('klpPwaInstall');
  const update = document.getElementById('klpPwaUpdate');
  let registration, promptEvent, activatedUpdate = false;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const set = (message, ready=false) => { status.textContent=message; status.classList.toggle('pwa-ready',ready); };
  function refresh() {
    if (activatedUpdate) {set('نسخه جدید فعال شد؛ پس از ذخیره کارها برنامه را دوباره باز کنید.');return;}
    const controller = navigator.serviceWorker?.controller;
    if (controller && registration && controller.scriptURL === new URL('sw.js',registration.scope).href) {
      set((navigator.onLine?'اتصال شبکه برقرار است':'بدون اتصال شبکه')+' | پوسته برنامه آماده اجرای آفلاین است',true);
    } else if (registration) {set('در حال آماده‌سازی اولین اجرای آفلاین…');}
    install.hidden=installed();
    update.disabled=!navigator.onLine;
    if (registration?.waiting) {update.disabled=false; update.textContent='فعال‌سازی نسخه جدید';}
    else update.textContent='بررسی نسخه جدید';
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();promptEvent=e;install.hidden=false;});
  window.addEventListener('appinstalled',()=>{promptEvent=null;install.hidden=true;});
  install.addEventListener('click',async()=>{
    if(promptEvent){const p=promptEvent;promptEvent=null;try{await p.prompt();await p.userChoice;}catch(e){console.warn(e)}return;}
    alert('در Chrome یا Edge از منوی مرورگر، گزینه Install app / نصب برنامه را انتخاب کنید. در Safari آیفون: Share → Add to Home Screen. پس از آماده شدن پوسته، یک بار اجرای آفلاین را امتحان کنید.');
  });
  if (!('serviceWorker' in navigator) || !window.isSecureContext || !/^https?:$/.test(location.protocol)) {
    set('نصب آفلاین نیازمند انتشار روی HTTPS یا localhost است.');install.disabled=true;update.disabled=true;return;
  }
  window.addEventListener('online',refresh);window.addEventListener('offline',refresh);
  navigator.serviceWorker.addEventListener('controllerchange',()=>{refresh();});
  function watch(worker){if(!worker)return;worker.addEventListener('statechange',()=>{if(worker.state==='installed'||worker.state==='activated')refresh();if(worker.state==='redundant'&&!navigator.serviceWorker.controller)set('آماده‌سازی آفلاین ناموفق؛ اتصال را بررسی و صفحه را بازخوانی کنید.');});}
  update.addEventListener('click',async()=>{
    if(!registration)return;
    try {
      if(!registration.waiting){set('در حال بررسی نسخه جدید…');await registration.update();}
      if(registration.waiting){if(confirm('ابتدا کارهای جاری را ذخیره کنید. نسخه جدید فعال شود؟ صفحه خودکار بسته یا بازخوانی نمی‌شود.')){activatedUpdate=true;registration.waiting.postMessage({type:'KLP_ACTIVATE_UPDATE'});refresh();}return;}
      refresh();if(!registration.installing)alert('نسخه جدید آماده‌ای پیدا نشد.');
    }catch(e){refresh();alert('بررسی نسخه جدید ممکن نیست؛ اتصال یا دسترسی به هاست را بررسی کنید.');}
  });
  navigator.serviceWorker.register('./sw.js',{scope:'./',updateViaCache:'none'}).then(r=>{
    registration=r;watch(r.installing);r.addEventListener('updatefound',()=>watch(r.installing));refresh();navigator.serviceWorker.ready.then(refresh);
  }).catch(e=>{console.error(e);set('آماده‌سازی اجرای آفلاین ناموفق؛ تنظیمات HTTPS و فایل‌های انتشار را بررسی کنید.');});
})();
