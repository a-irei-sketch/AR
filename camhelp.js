/* Camera permission helper shared by map.html and simple.html.
   camCheck(box): shows how to unblock when the site's camera permission is already "denied".
   camRequest(box): asks for the camera once (shows Chrome's prompt) and explains the failure if it does not work. */
(function(){
  const HOW_SITE='<b>このサイトのカメラがブロックされています。</b><ol style="margin:.4em 0;padding-left:1.3em">'+
    '<li>Chromeのアドレスバー左のアイコン（設定のマーク）を押す</li>'+
    '<li>「権限」→「カメラ」を「許可」にする（または「権限をリセット」）</li>'+
    '<li>ページを再読み込みして、もう一度ボタンを押す</li></ol>';
  const HOW_APP='<b>スマホの設定でChromeのカメラが許可されていない可能性があります。</b><ol style="margin:.4em 0;padding-left:1.3em">'+
    '<li>スマホの「設定」→「アプリ」→「Chrome」→「権限」→「カメラ」</li>'+
    '<li>「アプリの使用中のみ許可」にする</li>'+
    '<li>Chromeに戻り、ページを再読み込みしてもう一度ボタンを押す</li></ol>';
  const HOW_BUSY='<b>カメラを他のアプリが使っています。</b>カメラ・ビデオ通話・QR読み取りなどのアプリを閉じてから、もう一度押してください。';
  const HOW_INAPP='<b>この画面ではカメラを使えません。</b>LINEやQR読み取りアプリの中で開いている場合は、右上のメニューから「Chromeで開く」（iPhoneは「Safariで開く」）を選んでください。';
  function put(box,html){if(!box)return;box.innerHTML=html;box.hidden=false}
  window.camCheck=async function(box){
    if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){put(box,HOW_INAPP);return 'unsupported'}
    try{const p=await navigator.permissions.query({name:'camera'});
      if(p.state==='denied')put(box,HOW_SITE);
      p.onchange=()=>{if(p.state!=='denied'&&box)box.hidden=true};return p.state}catch(e){return 'unknown'}
  };
  window.camRequest=async function(box){
    if(!window.isSecureContext||!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){put(box,HOW_INAPP);return false}
    try{const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'}},audio:false});s.getTracks().forEach(t=>t.stop());if(box)box.hidden=true;return true}
    catch(e){
      let st='';try{st=(await navigator.permissions.query({name:'camera'})).state}catch(_){}
      const n=e&&e.name||'';
      if(n==='NotReadableError'||n==='TrackStartError'||n==='AbortError')put(box,HOW_BUSY);
      else if(n==='NotFoundError'||n==='OverconstrainedError')put(box,'<b>カメラが見つかりませんでした。</b>スマホのカメラが使える状態か確認してください。');
      else if(st==='denied')put(box,HOW_SITE+'<p style="margin:.4em 0">それでも直らないときは、次も確認してください。</p>'+HOW_APP);
      else put(box,HOW_APP+'<p style="margin:.4em 0">サイトの設定でブロックしている場合：</p>'+HOW_SITE);
      if(box)box.insertAdjacentHTML('beforeend','<p style="font-size:13px;opacity:.8;margin:.4em 0">エラーの種類：'+(n||'不明')+'</p>');
      return false}
  };
})();
