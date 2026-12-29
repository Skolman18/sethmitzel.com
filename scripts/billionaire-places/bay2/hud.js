// Keep the existing action buttons and their keyboard shortcuts intact.
export function setupHud(){
 const bar=document.querySelector('#wbar'), places=document.querySelector('#wspots')
 const tools=document.createElement('div')
 tools.id='tools'
 for(const id of ['wview','wauto','wcar','wboat','wpack','wkeyb','wpace'])tools.append(document.getElementById(id))
 bar.append(tools)
 const buttons=[['tools','Controls','M4 6h16M4 12h16M4 18h16'],['wspots','Places','M12 22S4 14 4 9a8 8 0 1116 0c0 5-8 13-8 13ZM15 9a3 3 0 11-6 0 3 3 0 016 0']]
 const close=()=>{for(const [id] of buttons){if(id==="tools")tools.classList.add("closed");else places.hidden=true;document.querySelector('#toggle-'+id).setAttribute('aria-expanded','false')}}
 for(const [id,label,path] of buttons){
  const b=document.createElement('button'),panel=document.getElementById(id)
  b.id='toggle-'+id;b.className='hud-trigger';b.setAttribute('aria-controls',id)
  b.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'+label
  b.onclick=()=>{const open=panel===tools?tools.classList.contains("closed"):panel.hidden;close();if(open){if(panel===tools)tools.classList.remove("closed");else places.hidden=false;b.setAttribute('aria-expanded','true');if(panel===places)places.scrollTop=0}}
  bar.insertBefore(b,tools)
  panel.addEventListener('click',e=>{if(e.target.closest('button')&&!e.target.closest('#wpace'))close()})
 }
 close()
 document.addEventListener('pointerdown',e=>{if(!bar.contains(e.target)&&!places.contains(e.target))close()},true)
 window.addEventListener('keydown',e=>{if(e.key==='Escape'&&(!places.hidden||!tools.classList.contains("closed"))){e.stopImmediatePropagation();close()}},true)
 document.getElementById('wx').addEventListener('click',close)
}
