// Capture the one-shot browser event before the application bundle mounts.
(() => {
  let event;
  const state = window.swaanInstall = {
    installed: false,
    get ready(){return !!event;},
    async prompt(){
      if (!event) return 'unavailable';
      const pending=event;
      event=undefined;
      changed();
      await pending.prompt();
      const choice=await pending.userChoice;
      return choice.outcome;
    }
  };
  function changed(){window.dispatchEvent(new Event('swaan-install-change'));}
  window.addEventListener('beforeinstallprompt', e=>{
    e.preventDefault();
    event=e;
    changed();
  });
  window.addEventListener('appinstalled', ()=>{
    state.installed=true;
    event=undefined;
    changed();
  });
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
