// Capture the one-shot browser event before the application bundle mounts.
(() => {
  let event;
  const key='swaan-installed-v1';
  const stored=()=>{try{return window.localStorage?.getItem(key)==='1'}catch{return false}};
  const standalone=()=>!!(navigator.standalone||window.matchMedia?.('(display-mode: standalone)').matches||window.matchMedia?.('(display-mode: fullscreen)').matches);
  function remember(){try{window.localStorage?.setItem(key,'1')}catch{}}
  function forget(){try{window.localStorage?.removeItem(key)}catch{}}
  const state = window.swaanInstall = {
    installed: stored()||standalone(),
    get ready(){return !!event;},
    async prompt(){
      if (!event) return 'unavailable';
      const pending=event;
      event=undefined;
      changed();
      await pending.prompt();
      const choice=await pending.userChoice;
      if(choice.outcome==='accepted'){state.installed=true;remember();changed();}
      return choice.outcome;
    }
  };
  function changed(){window.dispatchEvent(new Event('swaan-install-change'));}
  window.addEventListener('beforeinstallprompt', e=>{
    e.preventDefault();
    if(standalone())return;
    // A fresh install prompt is evidence that installation is available again.
    state.installed=false;forget();event=e;
    changed();
  });
  window.addEventListener('appinstalled', ()=>{
    state.installed=true;remember();
    event=undefined;
    changed();
  });
  if(standalone())remember();
  window.addEventListener('pageshow',()=>{if(standalone()||stored()){state.installed=true;event=undefined;changed();}});
  window.addEventListener('storage',e=>{if(e.key===key){state.installed=standalone()||stored();if(state.installed)event=undefined;changed();}});
  if ('serviceWorker' in navigator && window.isSecureContext) {
    const release=typeof document!=='undefined'&&document.currentScript?new URL(document.currentScript.src).searchParams.get('release'):null;
    const worker=release?'/sw.js?release='+encodeURIComponent(release):'/sw.js';
    window.addEventListener('load',()=>{
      navigator.serviceWorker.register(worker,{scope:'/',updateViaCache:'none'}).catch(()=>{
        console.warn('Swaan Jobs offline screen is not available.');
      });
    },{once:true});
  }
})();
