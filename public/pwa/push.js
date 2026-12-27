// Loaded with the installed PWA. Fetch the Firebase browser SDK only after opt-in.
let messaging;
let foregroundBound=false;
window.swaanMessaging=async(config,enable)=>{
  const [app,fcm]=await Promise.all([
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js'),
    import('https://www.gstatic.com/firebasejs/11.10.0/firebase-messaging.js')
  ]);
  if(!await fcm.isSupported())throw Error('Unsupported browser');
  const {vapidKey,...options}=config;
  messaging??=fcm.getMessaging(app.initializeApp(options,'swaan-push'));
  if(!foregroundBound){
    foregroundBound=true;
    fcm.onMessage(messaging,payload=>{
      const d=payload?.data||{};
      window.dispatchEvent(new CustomEvent('swaan-activity',{detail:{body:d.body||'',action:d.action||'',route:d.route||''}}));
    });
  }
  if(!enable)return fcm.deleteToken(messaging);
  const serviceWorkerRegistration=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('Worker unavailable')),12000))]);
  return fcm.getToken(messaging,{vapidKey,serviceWorkerRegistration});
};
