// Only the comparison page installs this control. The main game needs no UI.
(() => {
  const button = document.createElement('button');
  button.style.cssText = 'position:fixed;top:calc(env(safe-area-inset-top,0px) + 8px);left:50%;transform:translateX(-50%);z-index:9999;border:1px solid #ffffff60;border-radius:18px;background:#14292fee;color:white;font:600 13px system-ui;padding:7px 14px;white-space:nowrap;cursor:pointer';
  button.textContent = 'Loading shoreline…';
  button.disabled = true;
  document.body.append(button);
  window.bayShoreCompare = apply => {
    function show(enabled) {
      apply(enabled);
      button.setAttribute('aria-pressed', String(enabled));
      button.textContent = enabled ? 'Shoreline · Enhanced' : 'Shoreline · Original';
    }
    button.onclick = () => {
      show(button.getAttribute('aria-pressed') !== 'true');
      button.blur();
    };
    button.disabled = false;
    show(true);
  };
})();
